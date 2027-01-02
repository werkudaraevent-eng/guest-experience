import "server-only";
import type { AlbumKind } from "@/lib/main-wam/fotografer/types";
import type { PhotoCursor } from "@/lib/main-wam/fotografer/schema";
import { FOTOGRAFER_MIGRATION } from "@/lib/main-wam/fotografer/limits";
import { createPrivilegedClient } from "../../supabase/admin";
import { mwFail, mwMissing, type DbError } from "../errors";
import { hashLink, linkHint, newLink, sameHash } from "./token";

/*
 * The photographers' tables (migration 202612060001): everything that reads or writes a row is here, so the rest of the code
 * (portal, app, admin) never writes a query and the tests can stand in for this one file. A reader answers `migrated: false`
 * (and no rows) while the tables are not there yet; a writer says "menunggu pembaruan sistem" (503).
 */

const db = () => createPrivilegedClient();
const fail = (error: DbError): never => mwFail(error, FOTOGRAFER_MIGRATION);

export type PhotographerRow = {
  id: string; name: string; studio: string | null; tokenHint: string; tokenMadeAt: string;
  expiresAt: string | null; revokedAt: string | null; createdBy: string; lastUploadAt: string | null; createdAt: string;
};
export type AlbumRow = {
  id: string; photographerId: string; key: string; kind: AlbumKind; title: string; day: string | null; sortAt: string | null;
  sessionId: string | null; hiddenAt: string | null; deletedAt: string | null;
};
export type PhotoRow = {
  id: string; photographerId: string; albumId: string; clientId: string; bigKey: string; mediumKey: string; thumbKey: string; size: number;
  width: number; height: number; takenAt: string; createdAt: string; hiddenAt: string | null; deletedAt: string | null;
};
export type AlbumStat = { albumId: string; photos: number; hidden: number; coverId: string | null };

const PHOTOGRAPHER_COLUMNS = "id,name,studio,token_hint,token_made_at,expires_at,revoked_at,created_by,last_upload_at,created_at";
const ALBUM_COLUMNS = "id,photographer_id,key,kind,title,day,sort_at,session_id,hidden_at,deleted_at";
const PHOTO_COLUMNS = "id,photographer_id,album_id,client_id,big_key,medium_key,thumb_key,size,width,height,taken_at,created_at,hidden_at,deleted_at";

type Raw = Record<string, unknown>;
const text = (value: unknown) => (typeof value === "string" ? value : null);
export const photographerOf = (row: Raw): PhotographerRow => ({
  id: String(row.id), name: String(row.name), studio: text(row.studio), tokenHint: String(row.token_hint ?? ""), tokenMadeAt: String(row.token_made_at),
  expiresAt: text(row.expires_at), revokedAt: text(row.revoked_at), createdBy: String(row.created_by ?? ""), lastUploadAt: text(row.last_upload_at), createdAt: String(row.created_at),
});
export const albumOf = (row: Raw): AlbumRow => ({
  id: String(row.id), photographerId: String(row.photographer_id), key: String(row.key), kind: (row.kind === "hari" || row.kind === "sesi" ? row.kind : "umum"),
  title: String(row.title), day: text(row.day), sortAt: text(row.sort_at), sessionId: text(row.session_id), hiddenAt: text(row.hidden_at), deletedAt: text(row.deleted_at),
});
export const photoOf = (row: Raw): PhotoRow => ({
  id: String(row.id), photographerId: String(row.photographer_id), albumId: String(row.album_id), clientId: String(row.client_id),
  bigKey: String(row.big_key), mediumKey: String(row.medium_key), thumbKey: String(row.thumb_key), size: Number(row.size), width: Number(row.width), height: Number(row.height),
  takenAt: String(row.taken_at), createdAt: String(row.created_at), hiddenAt: text(row.hidden_at), deletedAt: text(row.deleted_at),
});

/* ── Photographers ────────────────────────────────────────────────────────────────────────────── */

/** The photographer a link belongs to (any state: the caller says whether it may be used), or null for an unknown link or before the migration. */
export async function photographerByLink(link: string): Promise<PhotographerRow | null> {
  const hash = hashLink(link);
  const { data, error } = await db().from("mw_photographers").select(`${PHOTOGRAPHER_COLUMNS},token_hash`).eq("token_hash", hash).maybeSingle();
  if (error) { if (mwMissing(error)) return null; fail(error); }
  if (!data || !sameHash(String((data as Raw).token_hash), hash)) return null;
  return photographerOf(data as Raw);
}

export async function photographerById(id: string): Promise<PhotographerRow | null> {
  const { data, error } = await db().from("mw_photographers").select(PHOTOGRAPHER_COLUMNS).eq("id", id).maybeSingle();
  if (error) { if (mwMissing(error)) return null; fail(error); }
  return data ? photographerOf(data as Raw) : null;
}

/** Whether this is the photographer's link now (by its hash, which never leaves this file). */
export async function isCurrentLink(id: string, link: string): Promise<boolean> {
  const { data, error } = await db().from("mw_photographers").select("token_hash").eq("id", id).maybeSingle();
  if (error) return fail(error);
  return !!data && sameHash(String((data as Raw).token_hash), hashLink(link));
}

export async function listPhotographers(): Promise<{ data: PhotographerRow[]; migrated: boolean }> {
  const { data, error } = await db().from("mw_photographers").select(PHOTOGRAPHER_COLUMNS).order("created_at", { ascending: false }).limit(500);
  if (error) { if (mwMissing(error)) return { data: [], migrated: false }; fail(error); }
  return { data: ((data ?? []) as Raw[]).map(photographerOf), migrated: true };
}

export async function insertPhotographer(input: { id: string; name: string; studio: string | null; expiresAt: string | null; link: string; madeAt: string; createdBy: string }): Promise<PhotographerRow> {
  const { data, error } = await db().from("mw_photographers").insert({
    id: input.id, name: input.name, studio: input.studio, expires_at: input.expiresAt, token_hash: hashLink(input.link), token_hint: linkHint(input.link), token_made_at: input.madeAt, created_by: input.createdBy.slice(0, 120),
  }).select(PHOTOGRAPHER_COLUMNS).single();
  if (error) return fail(error);
  return photographerOf(data as Raw);
}

export async function updatePhotographer(id: string, patch: { name?: string; studio?: string | null; expiresAt?: string | null }): Promise<boolean> {
  const row: Raw = { updated_at: new Date().toISOString() };
  if (patch.name !== undefined) row.name = patch.name;
  if (patch.studio !== undefined) row.studio = patch.studio;
  if (patch.expiresAt !== undefined) row.expires_at = patch.expiresAt;
  const { data, error } = await db().from("mw_photographers").update(row).eq("id", id).select("id");
  if (error) return fail(error);
  return (data ?? []).length > 0;
}

/** The team's own entry (team.ts), made the first time someone sends a photo. Its link is a random one nobody has. */
export async function ensureTeamEntry(id: string, name: string): Promise<PhotographerRow> {
  const found = await photographerById(id);
  if (found) return found;
  const link = newLink();
  const { data, error } = await db().from("mw_photographers").insert({ id, name, token_hash: hashLink(link), token_hint: linkHint(link), created_by: "Lapangan (otomatis)" }).select(PHOTOGRAPHER_COLUMNS).single();
  if (error) {
    // Two first photos at once: the other one made it.
    if (error.code === "23505") { const again = await photographerById(id); if (again) return again; }
    return fail(error);
  }
  return photographerOf(data as Raw);
}

/** A new link for a photographer: the old one stops at once, and a revoked or expired state is cleared. */
export async function replaceLink(id: string, link: string, madeAt: string, expiresAt?: string | null): Promise<boolean> {
  const row: Raw = { token_hash: hashLink(link), token_hint: linkHint(link), token_made_at: madeAt, revoked_at: null, updated_at: new Date().toISOString() };
  if (expiresAt !== undefined) row.expires_at = expiresAt;
  const { data, error } = await db().from("mw_photographers").update(row).eq("id", id).select("id");
  if (error) return fail(error);
  return (data ?? []).length > 0;
}

export async function revokeLink(id: string): Promise<boolean> {
  const now = new Date().toISOString();
  const { data, error } = await db().from("mw_photographers").update({ revoked_at: now, updated_at: now }).eq("id", id).select("id");
  if (error) return fail(error);
  return (data ?? []).length > 0;
}

export async function deletePhotographer(id: string): Promise<void> {
  const { error } = await db().from("mw_photographers").delete().eq("id", id);
  if (error) fail(error);
}

export async function touchUpload(id: string): Promise<void> {
  await db().from("mw_photographers").update({ last_upload_at: new Date().toISOString() }).eq("id", id);
}

/* ── Albums ───────────────────────────────────────────────────────────────────────────────────── */

export async function albumsOf(photographerId: string | null): Promise<{ data: AlbumRow[]; migrated: boolean }> {
  let query = db().from("mw_photographer_albums").select(ALBUM_COLUMNS).is("deleted_at", null);
  if (photographerId) query = query.eq("photographer_id", photographerId);
  const { data, error } = await query.order("day", { ascending: false, nullsFirst: false }).limit(2000);
  if (error) { if (mwMissing(error)) return { data: [], migrated: false }; fail(error); }
  return { data: ((data ?? []) as Raw[]).map(albumOf), migrated: true };
}

export async function albumById(id: string): Promise<AlbumRow | null> {
  const { data, error } = await db().from("mw_photographer_albums").select(ALBUM_COLUMNS).eq("id", id).maybeSingle();
  if (error) { if (mwMissing(error)) return null; fail(error); }
  return data ? albumOf(data as Raw) : null;
}

export type AlbumDraft = { photographerId: string; key: string; kind: AlbumKind; title: string; day: string | null; sortAt: string | null; sessionId: string | null };

/** The album for a key, made the first time and brought back when it was deleted; hidden stays hidden. */
export async function ensureAlbum(draft: AlbumDraft): Promise<AlbumRow> {
  const read = async () => {
    const { data, error } = await db().from("mw_photographer_albums").select(ALBUM_COLUMNS).eq("photographer_id", draft.photographerId).eq("key", draft.key).maybeSingle();
    if (error) return fail(error);
    return data ? albumOf(data as Raw) : null;
  };
  const found = await read();
  if (found) {
    if (!found.deletedAt) return found;
    const { error } = await db().from("mw_photographer_albums").update({ deleted_at: null }).eq("id", found.id);
    if (error) fail(error);
    return { ...found, deletedAt: null };
  }
  const { data, error } = await db().from("mw_photographer_albums").insert({
    photographer_id: draft.photographerId, key: draft.key, kind: draft.kind, title: draft.title, day: draft.day, sort_at: draft.sortAt, session_id: draft.sessionId,
  }).select(ALBUM_COLUMNS).single();
  if (error) {
    // Two photos of a new album at once: the other one made it.
    if (error.code === "23505") { const again = await read(); if (again) return again; }
    return fail(error);
  }
  return albumOf(data as Raw);
}

export async function setAlbumHidden(id: string, hidden: boolean, by: string): Promise<boolean> {
  const { data, error } = await db().from("mw_photographer_albums").update({ hidden_at: hidden ? new Date().toISOString() : null, hidden_by: hidden ? by.slice(0, 120) : null }).eq("id", id).is("deleted_at", null).select("id");
  if (error) return fail(error);
  return (data ?? []).length > 0;
}

/** Soft: the album and every photo in it are marked deleted; the caller removes their files. Returns the photos' files. */
export async function deleteAlbum(id: string, by: string): Promise<{ found: boolean; photos: PhotoRow[] }> {
  const now = new Date().toISOString();
  const photos = await db().from("mw_photographer_photos").update({ deleted_at: now, deleted_by: by.slice(0, 120) }).eq("album_id", id).is("deleted_at", null).select(PHOTO_COLUMNS);
  if (photos.error) return fail(photos.error);
  const album = await db().from("mw_photographer_albums").update({ deleted_at: now }).eq("id", id).is("deleted_at", null).select("id");
  if (album.error) return fail(album.error);
  return { found: (album.data ?? []).length > 0, photos: ((photos.data ?? []) as Raw[]).map(photoOf) };
}

/** Photos, hidden photos and the cover of every album (one query); empty before the migration. */
export async function albumStats(): Promise<AlbumStat[]> {
  const { data, error } = await db().rpc("mw_photographer_album_stats");
  if (error) { if (mwMissing(error)) return []; fail(error); }
  return ((data ?? []) as { album_id: string; photos: number | string; hidden: number | string; cover_id: string | null }[])
    .map(row => ({ albumId: row.album_id, photos: Number(row.photos) || 0, hidden: Number(row.hidden) || 0, coverId: row.cover_id }));
}

/* ── Photos ───────────────────────────────────────────────────────────────────────────────────── */

/** One photo, any state (deleted ones included: a repeated upload of a deleted photo stays deleted); null when there is none. */
export async function photoById(id: string): Promise<PhotoRow | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data, error } = await db().from("mw_photographer_photos").select(PHOTO_COLUMNS).eq("id", id).maybeSingle();
  if (error) { if (mwMissing(error)) return null; fail(error); }
  return data ? photoOf(data as Raw) : null;
}

export async function photosByIds(ids: string[]): Promise<PhotoRow[]> {
  if (!ids.length) return [];
  const { data, error } = await db().from("mw_photographer_photos").select(PHOTO_COLUMNS).in("id", ids).is("deleted_at", null);
  if (error) { if (mwMissing(error)) return []; fail(error); }
  return ((data ?? []) as Raw[]).map(photoOf);
}

/** How many photos a photographer's link holds now (deleted ones are not counted); `sender`: only those of one sender (team.ts). */
export async function countPhotos(photographerId: string, sender?: string): Promise<number> {
  let query = db().from("mw_photographer_photos").select("id", { count: "exact", head: true }).eq("photographer_id", photographerId).is("deleted_at", null);
  if (sender) query = query.like("client_id", `${sender}%`);
  const { count, error } = await query;
  if (error) { if (mwMissing(error)) return 0; fail(error); }
  return count ?? 0;
}

export type NewPhoto = {
  id: string; photographerId: string; albumId: string; clientId: string; bigKey: string; mediumKey: string; thumbKey: string; size: number; width: number; height: number; takenAt: string;
};

/** Keeps a photo; a row already there (the same file sent twice at once) is returned instead. */
export async function insertPhoto(photo: NewPhoto): Promise<PhotoRow> {
  const { data, error } = await db().from("mw_photographer_photos").insert({
    id: photo.id, photographer_id: photo.photographerId, album_id: photo.albumId, client_id: photo.clientId, big_key: photo.bigKey, medium_key: photo.mediumKey, thumb_key: photo.thumbKey,
    size: photo.size, width: photo.width, height: photo.height, taken_at: photo.takenAt,
  }).select(PHOTO_COLUMNS).single();
  if (error) {
    if (error.code === "23505") { const again = await photoById(photo.id); if (again) return again; }
    return fail(error);
  }
  return photoOf(data as Raw);
}

export type PhotoQuery = {
  /** Only this photographer's, or only this album's (or both). */
  photographerId?: string; albumId?: string;
  /** Only these albums' (one session's albums of several photographers), or every album's but these (all of them, without the hidden ones). */
  albumIds?: string[]; notAlbumIds?: string[];
  /** Only the photos whose client id starts with this sender's mark (hex, team.ts). */
  sender?: string;
  /** Hidden photos too (the admin); never deleted ones. */
  includeHidden?: boolean;
  cursor?: PhotoCursor | null; limit: number;
};

/** A page of photos, newest capture first. Returns one more row than `limit` was asked for when there is more (the caller trims). */
export async function listPhotoRows(query: PhotoQuery): Promise<{ data: PhotoRow[]; migrated: boolean }> {
  let request = db().from("mw_photographer_photos").select(PHOTO_COLUMNS).is("deleted_at", null);
  if (query.photographerId) request = request.eq("photographer_id", query.photographerId);
  if (query.albumId) request = request.eq("album_id", query.albumId);
  if (query.albumIds) request = request.in("album_id", query.albumIds);
  if (query.notAlbumIds?.length) request = request.not("album_id", "in", `(${query.notAlbumIds.join(",")})`);
  if (query.sender) request = request.like("client_id", `${query.sender}%`);
  if (!query.includeHidden) request = request.is("hidden_at", null);
  if (query.cursor) request = request.or(`taken_at.lt.${query.cursor.at},and(taken_at.eq.${query.cursor.at},id.lt.${query.cursor.id})`);
  const { data, error } = await request.order("taken_at", { ascending: false }).order("id", { ascending: false }).limit(query.limit + 1);
  if (error) { if (mwMissing(error)) return { data: [], migrated: false }; fail(error); }
  return { data: ((data ?? []) as Raw[]).map(photoOf), migrated: true };
}

/** The photos sent last (by when they arrived, not when they were taken), without these albums'. Throws before the migration too: a shared read keeps no failure. */
export async function latestPhotoRows(notAlbumIds: string[], limit: number): Promise<PhotoRow[]> {
  let request = db().from("mw_photographer_photos").select(PHOTO_COLUMNS).is("deleted_at", null).is("hidden_at", null);
  if (notAlbumIds.length) request = request.not("album_id", "in", `(${notAlbumIds.join(",")})`);
  const { data, error } = await request.order("created_at", { ascending: false }).limit(limit);
  if (error) fail(error);
  return ((data ?? []) as Raw[]).map(photoOf);
}

export async function setPhotoHidden(id: string, hidden: boolean, by: string): Promise<boolean> {
  const { data, error } = await db().from("mw_photographer_photos").update({ hidden_at: hidden ? new Date().toISOString() : null, hidden_by: hidden ? by.slice(0, 120) : null }).eq("id", id).is("deleted_at", null).select("id");
  if (error) return fail(error);
  return (data ?? []).length > 0;
}

/** Soft: the row stays (so a repeated upload of the same file does not bring it back); the caller removes the files. */
export async function softDeletePhoto(id: string, by: string): Promise<PhotoRow | null> {
  const { data, error } = await db().from("mw_photographer_photos").update({ deleted_at: new Date().toISOString(), deleted_by: by.slice(0, 120) }).eq("id", id).is("deleted_at", null).select(PHOTO_COLUMNS);
  if (error) return fail(error);
  return data?.[0] ? photoOf(data[0] as Raw) : null;
}

/** A photographer deleting their own photo: the row goes, so the same file can be sent again. */
export async function hardDeletePhoto(id: string): Promise<void> {
  const { error } = await db().from("mw_photographer_photos").delete().eq("id", id);
  if (error) fail(error);
}
