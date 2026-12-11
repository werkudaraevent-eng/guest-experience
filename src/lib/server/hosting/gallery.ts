import "server-only";
import { versionKeys, versionKindOf, versionMime, type UploadRequest } from "@/lib/gallery";
import { HOSTING_PHOTOS_MIGRATION, makePhotoCode, photoFileName, VISIT_PHOTO_CODE, photoLinkProblem, visitPhotoFolder, VISIT_PHOTOS_MOST, type HostingPhoto, type HostingPhotoLink, type PhotoLinkPatch, type VisitPhotos } from "@/lib/hosting/gallery";
import { kindFromMime, photoExtension, photoMime, type PhotoKind } from "@/lib/image-signature";
import { ServiceError } from "../config";
import { databaseError } from "../http";
import { isR2Configured, presignDownload, presignUpload, removeObjects, verifyUpload } from "../r2";
import { createPrivilegedClient } from "../supabase/admin";
import type { Viewer } from "./access";
import { canSee } from "./map";

/*
 * Photos of a visit (10 Dec 2026), see lib/hosting/gallery.ts. The upload link is the secret: it opens uploading for this one
 * visit only, while the visit is on and the link is switched on. The owner and HR/GA read, download, put on the TV and remove.
 */

const db = () => createPrivilegedClient();
const CLASH = "23505";
const LINK_COLUMNS = "visit_id,token,active,to_tv,last_used_at";
const PHOTO_COLUMNS = "id,visit_id,status,original_key,original_kind,original_bytes,large_key,large_bytes,thumb_key,thumb_bytes,width,height,on_tv,created_at";
type LinkRow = { visit_id: string; token: string; active: boolean; to_tv: boolean; last_used_at: string | null };
type PhotoRow = {
  id: string; visit_id: string; status: "uploading" | "ready"; original_key: string; original_kind: string; original_bytes: number;
  large_key: string; large_bytes: number; thumb_key: string; thumb_bytes: number; width: number | null; height: number | null; on_tv: boolean; created_at: string;
};
type VisitBit = { id: string; owner_id: string; title: string; visit_date: string; status: string };

const notMigrated = (error: { code?: string; message?: string }) => ["42P01", "PGRST205"].includes(error.code ?? "") || /hosting_photo/.test(error.message ?? "");
const waiting = () => new ServiceError(503, `Foto kunjungan menunggu migrasi ${HOSTING_PHOTOS_MIGRATION}.`);
const gone = () => new ServiceError(404, "Tautan tidak berlaku.");
function fail(error: { code?: string; message?: string }): never {
  if (notMigrated(error)) throw waiting();
  databaseError({ message: error.message ?? "", code: error.code });
}
const asLink = (row: LinkRow): HostingPhotoLink => ({ token: row.token, active: row.active, toTv: row.to_tv, lastUsedAt: row.last_used_at });

async function visitOf(id: string): Promise<VisitBit | null> {
  const { data, error } = await db().from("hosting_visits").select("id,owner_id,title,visit_date,status").eq("id", id).maybeSingle();
  if (error) fail(error);
  return data as VisitBit | null;
}
/** The visit, when this person may look after its photos (its owner, HR/GA); else why not. */
async function mine(viewer: Viewer, visitId: string): Promise<VisitBit> {
  const visit = await visitOf(visitId);
  if (!visit || visit.status !== "aktif") throw new ServiceError(404, "Kunjungan tidak ditemukan. Muat ulang halaman.");
  if (!canSee(viewer, visit.owner_id)) throw new ServiceError(403, "Hanya pembuat kunjungan dan HR/GA yang bisa mengatur foto kunjungan.");
  return visit;
}
async function used(visitId: string): Promise<number> {
  const { count, error } = await db().from("hosting_photos").select("id", { head: true, count: "exact" }).eq("visit_id", visitId);
  if (error) fail(error);
  return count ?? 0;
}
async function photoAt(row: PhotoRow): Promise<HostingPhoto> {
  return {
    id: row.id, width: row.width, height: row.height, createdAt: row.created_at, onTv: row.on_tv,
    thumb: await presignDownload(row.thumb_key, { seconds: 6 * 3600 }), large: await presignDownload(row.large_key, { seconds: 6 * 3600 }),
  };
}

/** The visit's link and its finished photos, newest first. Empty (with no link) before the migration, so the app still opens. */
export async function visitPhotos(viewer: Viewer, visitId: string): Promise<VisitPhotos & { ready: boolean }> {
  await mine(viewer, visitId);
  const [link, photos] = await Promise.all([
    db().from("hosting_photo_links").select(LINK_COLUMNS).eq("visit_id", visitId).maybeSingle(),
    db().from("hosting_photos").select(PHOTO_COLUMNS).eq("visit_id", visitId).eq("status", "ready").order("created_at", { ascending: false }).limit(VISIT_PHOTOS_MOST),
  ]);
  if (link.error && notMigrated(link.error)) return { link: null, photos: [], most: VISIT_PHOTOS_MOST, ready: false };
  if (link.error) fail(link.error);
  if (photos.error) fail(photos.error);
  const rows = (photos.data ?? []) as PhotoRow[];
  return { link: link.data ? asLink(link.data as LinkRow) : null, photos: isR2Configured() ? await Promise.all(rows.map(photoAt)) : [], most: VISIT_PHOTOS_MOST, ready: isR2Configured() };
}

/** Makes the visit's link if it has none, or changes it: on/off, straight to the TV, or a new address (the old one stops). */
export async function changePhotoLink(viewer: Viewer, visitId: string, patch: PhotoLinkPatch | { create: true }): Promise<HostingPhotoLink> {
  const visit = await mine(viewer, visitId);
  const now = new Date().toISOString();
  const { data: found, error } = await db().from("hosting_photo_links").select(LINK_COLUMNS).eq("visit_id", visitId).maybeSingle();
  if (error) fail(error);
  if (!found) {
    const extra = "create" in patch ? {} : { ...(patch.active === undefined ? {} : { active: patch.active }), ...(patch.toTv === undefined ? {} : { to_tv: patch.toTv }) };
    let made = await db().from("hosting_photo_links").insert({ visit_id: visitId, token: makePhotoCode(visit.title, visit.visit_date), ...extra }).select(LINK_COLUMNS).single();
    // Two random parts meeting is very rare; the code is drawn again once.
    if (made.error?.code === CLASH) made = await db().from("hosting_photo_links").insert({ visit_id: visitId, token: makePhotoCode(visit.title, visit.visit_date), ...extra }).select(LINK_COLUMNS).single();
    if (made.error) fail(made.error);
    return asLink(made.data as LinkRow);
  }
  if ("create" in patch) return asLink(found as LinkRow);
  const values = {
    updated_at: now,
    ...(patch.active === undefined ? {} : { active: patch.active }),
    ...(patch.toTv === undefined ? {} : { to_tv: patch.toTv }),
    ...(patch.renew ? { token: makePhotoCode(visit.title, visit.visit_date) } : {}),
  };
  const changed = await db().from("hosting_photo_links").update(values).eq("visit_id", visitId).select(LINK_COLUMNS).single();
  if (changed.error) fail(changed.error);
  return asLink(changed.data as LinkRow);
}

/** The link behind an address, with its visit and why it cannot take a photo now (null: it can). Unknown and malformed answer alike. */
export async function usableVisitLink(token: string): Promise<{ link: LinkRow; visit: VisitBit; problem: string | null; used: number }> {
  if (!VISIT_PHOTO_CODE.test(token)) throw gone();
  const { data, error } = await db().from("hosting_photo_links").select(LINK_COLUMNS).eq("token", token).maybeSingle();
  if (error) { if (notMigrated(error)) throw gone(); fail(error); }
  if (!data) throw gone();
  const link = data as LinkRow;
  const visit = await visitOf(link.visit_id);
  if (!visit) throw gone();
  const count = await used(visit.id);
  return { link, visit, problem: photoLinkProblem(link, visit, count), used: count };
}

/** Whether an address belongs to a visit's link (the upload page and its API serve event links and visit links alike). */
export async function isVisitLink(token: string): Promise<boolean> {
  if (!VISIT_PHOTO_CODE.test(token)) return false;
  const { data, error } = await db().from("hosting_photo_links").select("visit_id").eq("token", token).maybeSingle();
  return !error && !!data;
}

/** Step 1 through a link: a row in "uploading" and three signed addresses whose keys, types and sizes the server fixed. */
export async function startVisitUpload(token: string, request: UploadRequest) {
  if (!isR2Configured()) throw new ServiceError(503, "Penyimpanan foto belum disiapkan.");
  const { link, visit, problem } = await usableVisitLink(token);
  if (problem) throw new ServiceError(403, problem);
  const kind = kindFromMime(request.original.type);
  if (!kind) throw new ServiceError(422, "Format foto belum didukung. Gunakan JPEG, PNG, WebP, atau HEIC.");
  const id = crypto.randomUUID();
  const folder = visitPhotoFolder(visit.id, id);
  const row = {
    id, visit_id: visit.id, status: "uploading",
    original_key: `${folder}/original.${photoExtension[kind]}`, original_kind: kind, original_bytes: request.original.size,
    ...versionKeys(folder, request.versions), large_bytes: request.large.size, thumb_bytes: request.thumb.size,
    width: request.width, height: request.height,
  };
  const { error } = await db().from("hosting_photos").insert(row);
  if (error) fail(error);
  await db().from("hosting_photo_links").update({ last_used_at: new Date().toISOString() }).eq("visit_id", link.visit_id);
  return {
    id,
    uploads: {
      original: await presignUpload(row.original_key, photoMime[kind], row.original_bytes),
      large: await presignUpload(row.large_key, versionMime[request.versions], row.large_bytes),
      thumb: await presignUpload(row.thumb_key, versionMime[request.versions], row.thumb_bytes),
    },
  };
}

async function photoOf(visitId: string, photoId: string): Promise<PhotoRow> {
  const { data, error } = await db().from("hosting_photos").select(PHOTO_COLUMNS).eq("visit_id", visitId).eq("id", photoId).maybeSingle();
  if (error) fail(error);
  if (!data) throw new ServiceError(404, "Foto tidak ditemukan.");
  return data as PhotoRow;
}
async function forget(row: PhotoRow) {
  await removeObjects([row.original_key, row.large_key, row.thumb_key]);
  const { error } = await db().from("hosting_photos").delete().eq("id", row.id);
  if (error) fail(error);
}

/** Step 2 through a link: the three files are there with the agreed sizes and are real photos; it then shows, on the TV too when the link says so. */
export async function finishVisitUpload(token: string, photoId: string): Promise<{ id: string; status: "ready" }> {
  const { link, visit } = await usableVisitLink(token);
  const row = await photoOf(visit.id, photoId);
  if (row.status === "ready") return { id: row.id, status: "ready" };
  try {
    await verifyUpload(row.original_key, row.original_bytes, [row.original_kind as PhotoKind]);
    await verifyUpload(row.large_key, row.large_bytes, [versionKindOf(row.large_key)]);
    await verifyUpload(row.thumb_key, row.thumb_bytes, [versionKindOf(row.thumb_key)]);
  } catch (error) {
    await forget(row).catch(() => {});
    throw error;
  }
  const now = new Date().toISOString();
  const { error } = await db().from("hosting_photos").update({ status: "ready", updated_at: now, ...(link.to_tv ? { on_tv: true, tv_at: now } : {}) }).eq("id", row.id);
  if (error) fail(error);
  return { id: row.id, status: "ready" };
}

/** Puts a photo on the lobby TV ("Foto acara") or takes it off. */
export async function setPhotoOnTv(viewer: Viewer, visitId: string, photoId: string, onTv: boolean): Promise<HostingPhoto> {
  await mine(viewer, visitId);
  await photoOf(visitId, photoId);
  const now = new Date().toISOString();
  const { data, error } = await db().from("hosting_photos").update({ on_tv: onTv, tv_at: onTv ? now : null, updated_at: now }).eq("id", photoId).select(PHOTO_COLUMNS).single();
  if (error) fail(error);
  return photoAt(data as PhotoRow);
}

/** Removes a photo and its three files. */
export async function removeVisitPhoto(viewer: Viewer, visitId: string, photoId: string): Promise<void> {
  await mine(viewer, visitId);
  await forget(await photoOf(visitId, photoId));
}

/** A one-hour address that downloads the original under a readable name. */
export async function visitPhotoDownload(viewer: Viewer, visitId: string, photoId: string): Promise<string> {
  const visit = await mine(viewer, visitId);
  const row = await photoOf(visitId, photoId);
  if (row.status !== "ready") throw new ServiceError(404, "Foto tidak ditemukan.");
  return presignDownload(row.original_key, { filename: photoFileName(visit.title, visit.visit_date, row.id, photoExtension[row.original_kind as PhotoKind] ?? "jpg") });
}

/** The visit photos marked for the TV since `since`, newest first, named by their visit. None before the migration or on any error. */
export async function tvVisitPhotos(since: string, most: number): Promise<{ id: string; caption: string; at: string }[]> {
  try {
    const { data, error } = await db().from("hosting_photos").select("id,tv_at,hosting_visits(title,status)")
      .eq("on_tv", true).eq("status", "ready").gte("tv_at", since).order("tv_at", { ascending: false }).limit(most);
    if (error || !data) return [];
    return (data as unknown as { id: string; tv_at: string; hosting_visits: { title: string; status: string } | { title: string; status: string }[] | null }[])
      .map(row => ({ row, visit: Array.isArray(row.hosting_visits) ? row.hosting_visits[0] : row.hosting_visits }))
      .filter(({ visit }) => visit?.status === "aktif")
      .map(({ row, visit }) => ({ id: row.id, caption: visit?.title ?? "Kunjungan", at: row.tv_at }));
  } catch { return []; }
}

/** The display size's place in storage of a visit photo, or null. */
export async function visitPhotoLargeKey(photoId: string): Promise<string | null> {
  try {
    const { data, error } = await db().from("hosting_photos").select("large_key").eq("id", photoId).eq("status", "ready").maybeSingle();
    return error || !data ? null : (data.large_key as string);
  } catch { return null; }
}
