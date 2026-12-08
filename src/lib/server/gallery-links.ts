import "server-only";
import { randomBytes } from "node:crypto";
import { LINK_PATTERN, linkProblem, type UploadLink, type UploadLinkInput } from "@/lib/gallery-links";
import type { GalleryPhoto, UploadRequest } from "@/lib/gallery";
import { ServiceError } from "./config";
import { databaseError } from "./http";
import { finishUpload, startUpload, updatePhoto } from "./gallery";
import { createPrivilegedClient } from "./supabase/admin";

const columns = "id,event_id,label,token,active,starts_at,expires_at,max_photos,auto_publish,to_tv,last_used_at,created_at";
type Row = Omit<UploadLink, "photos"> & { event_id: string };
const notMigrated = (error: { code?: string; message?: string }) => ["42P01", "PGRST205", "42703"].includes(error.code ?? "") || /gallery_upload_links|gallery_settings|upload_link_id/.test(error.message ?? "");
export const MIGRATION = "202612080002_gallery_upload_links.sql, 202612080004_gallery_tv.sql dan 202612080005_gallery_event_switches.sql";
const bare = ({ event_id: _e, ...rest }: Row): Omit<UploadLink, "photos"> => rest; // eslint-disable-line @typescript-eslint/no-unused-vars
const gone = () => new ServiceError(404, "Tautan tidak berlaku.");

async function countFor(linkId: string): Promise<number> {
  const { count, error } = await createPrivilegedClient().from("gallery_photos").select("id", { head: true, count: "exact" }).eq("upload_link_id", linkId).neq("status", "uploading");
  if (error) databaseError(error);
  return count ?? 0;
}

/** The links of one event, newest first, each with its photo count. `migrated` is false before the migration. */
export async function listLinks(eventId: string): Promise<{ links: UploadLink[]; migrated: boolean }> {
  const client = createPrivilegedClient();
  const { data, error } = await client.from("gallery_upload_links").select(columns).eq("event_id", eventId).order("created_at", { ascending: false });
  if (error) { if (notMigrated(error)) return { links: [], migrated: false }; databaseError(error); }
  const rows = (data ?? []) as Row[];
  const links = await Promise.all(rows.map(async row => ({ ...bare(row), photos: await countFor(row.id) })));
  return { links, migrated: true };
}

export async function createLink(eventId: string, input: UploadLinkInput): Promise<UploadLink> {
  const token = randomBytes(32).toString("base64url");
  const { data, error } = await createPrivilegedClient().from("gallery_upload_links").insert({ event_id: eventId, token, ...input }).select(columns).single();
  if (error) { if (notMigrated(error)) throw new ServiceError(503, `Tautan unggah menunggu migrasi ${MIGRATION}.`); databaseError(error); }
  return { ...bare(data as Row), photos: 0 };
}

export async function patchLink(eventId: string, linkId: string, patch: Partial<Pick<UploadLink, "label" | "active" | "starts_at" | "expires_at" | "max_photos" | "auto_publish" | "to_tv">>): Promise<UploadLink> {
  const { data, error } = await createPrivilegedClient().from("gallery_upload_links").update({ ...patch, updated_at: new Date().toISOString() }).eq("event_id", eventId).eq("id", linkId).select(columns).maybeSingle();
  if (error) databaseError(error);
  if (!data) throw new ServiceError(404, "Tautan tidak ditemukan.");
  const row = bare(data as Row);
  return { ...row, photos: await countFor(row.id) };
}

/** Removes the link; photos it brought stay in the gallery. */
export async function deleteLink(eventId: string, linkId: string): Promise<void> {
  const { error } = await createPrivilegedClient().from("gallery_upload_links").delete().eq("event_id", eventId).eq("id", linkId);
  if (error) databaseError(error);
}

/** Saves the event's gallery switches: whether guests see it (shared after the event) and whether its photos may play on the TV. */
export async function setGallerySettings(eventId: string, patch: { guests_see_gallery?: boolean; tv_enabled?: boolean }): Promise<void> {
  const { error } = await createPrivilegedClient().from("gallery_settings").upsert({ event_id: eventId, ...patch, updated_at: new Date().toISOString() });
  if (error) { if (notMigrated(error)) throw new ServiceError(503, `Pengaturan galeri menunggu migrasi ${MIGRATION}.`); databaseError(error); }
}

/** The link behind an address, with its event and why it may not be used (null: usable). Unknown and malformed are the same answer. */
export async function usableLink(token: string): Promise<{ link: Omit<UploadLink, "photos">; eventId: string; eventTitle: string; problem: string | null; used: number }> {
  if (!LINK_PATTERN.test(token)) throw gone();
  const { data, error } = await createPrivilegedClient().from("gallery_upload_links").select(`${columns}, events(title)`).eq("token", token).maybeSingle();
  if (error) { if (notMigrated(error)) throw gone(); databaseError(error); }
  if (!data) throw gone();
  const { events, event_id, ...link } = data as unknown as Row & { events: { title: string } | { title: string }[] | null };
  const used = await countFor(link.id);
  const title = Array.isArray(events) ? events[0]?.title : events?.title;
  return { link, eventId: event_id, eventTitle: title ?? "", problem: linkProblem(link, used), used };
}

/** Step 1 through a link: refuses a link that cannot be used, then starts the upload for its event. */
export async function startLinkUpload(token: string, request: UploadRequest) {
  const { link, eventId, problem } = await usableLink(token);
  if (problem) throw new ServiceError(403, problem);
  await createPrivilegedClient().from("gallery_upload_links").update({ last_used_at: new Date().toISOString() }).eq("id", link.id);
  return startUpload(eventId, request, link.id);
}

/** Step 2 through a link: only a photo this link started can be finished by it. */
export async function finishLinkUpload(token: string, photoId: string): Promise<GalleryPhoto> {
  const { link, eventId } = await usableLink(token);
  const { data, error } = await createPrivilegedClient().from("gallery_photos").select("id").eq("id", photoId).eq("upload_link_id", link.id).maybeSingle();
  if (error) databaseError(error);
  if (!data) throw new ServiceError(404, "Foto tidak ditemukan.");
  const photo = await finishUpload(eventId, photoId, link.auto_publish ? "ready" : "pending");
  // A TV link puts the photo on the TV as it arrives, with no review.
  return link.to_tv ? updatePhoto(eventId, photoId, { on_tv: true }) : photo;
}
