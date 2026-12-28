import "server-only";
import { ALBUM_UMUM, albumChoices, albumKindOf, albumTitleFor, AUTO_ALBUM, autoAlbumKey, daySortAt, parseAlbumKey, sessionKey, sessionSortAt } from "@/lib/main-wam/fotografer/album";
import { MISSES_PER_10_MINUTES, PHOTO_PAGE, PHOTOS_PER_LINK, REQUEST_WINDOW_SECONDS, REQUESTS_PER_WINDOW, STARTS_PER_10_MINUTES } from "@/lib/main-wam/fotografer/limits";
import { decodePhotoCursor, encodePhotoCursor, keptCaptureTime, photographerStatus, type UploadConfirm, type UploadStart } from "@/lib/main-wam/fotografer/schema";
import type { AlbumChoice, AlbumKind, PhotographerPhotoItem, PhotoPage } from "@/lib/main-wam/fotografer/types";
import { autoTag, wibDate } from "@/lib/main-wam/rundown";
import { ServiceError } from "../../config";
import { enforceRateLimit } from "../../http";
import { allSessionsReal } from "../read";
import { readMainWamSettings } from "../settings";
import { photoItems } from "./items";
import { linkLimit } from "./limit";
import { checkUploaded, keepUploaded, photoIdFor, removePhotoFiles, removeUploads, storageReady, tokenMatches, uploadAddresses, uploadToken } from "./storage";
import { albumsOf, albumStats, countPhotos, ensureAlbum, hardDeletePhoto, insertPhoto, listPhotoRows, photoById, photographerByLink, touchUpload, type AlbumRow, type PhotographerRow } from "./store";
import { looksLikeLink } from "./token";
import type { Lang } from "@/lib/main-wam/i18n";

/*
 * What the outside photographer's portal does (docs/main-wam/KONTRAK.md, keputusan 43). Everything starts from the link in
 * the address: a wrong, unknown, revoked or expired link is the same calm answer ("Tautan tidak berlaku", 404) so nothing is
 * learnt from it, and a network that tries wrong links too often is slowed (429). A good link may list its photographer's own
 * photos, upload (in two steps, like Momen: sign three addresses, then keep what arrived) and delete its own photos.
 */

export const invalidLink = () => new ServiceError(404, "Tautan tidak berlaku.");

/** The photographer a link opens, or null: the same for every reason it may not (unknown, revoked, expired, no migration yet). */
async function usableLink(link: string, now: Date): Promise<PhotographerRow | null> {
  if (!looksLikeLink(link)) return null;
  const photographer = await photographerByLink(link).catch(() => null);
  return photographer && photographerStatus(photographer, now) === "aktif" ? photographer : null;
}

/** For the APIs: the photographer, or 404 (and a count against the network when the link is wrong). */
export async function authorizeLink(request: Request, link: string, now = new Date()): Promise<PhotographerRow> {
  await enforceRateLimit(request, "fotografer", REQUESTS_PER_WINDOW, REQUEST_WINDOW_SECONDS);
  const photographer = await usableLink(link, now);
  if (!photographer) { await enforceRateLimit(request, "fotografer-salah", MISSES_PER_10_MINUTES); throw invalidLink(); }
  return photographer;
}

/**
 * For the page: the photographer, or null for any reason (the page then says "Tautan tidak berlaku"). The network's wrong
 * tries are counted here too; once too many, even a good link waits (null again, calm).
 */
export async function authorizeLinkForPage(link: string, headers: Headers, now = new Date()): Promise<PhotographerRow | null> {
  try {
    const request = new Request("https://wam.invalid/", { headers });
    await enforceRateLimit(request, "fotografer", REQUESTS_PER_WINDOW, REQUEST_WINDOW_SECONDS);
    const photographer = await usableLink(link, now);
    if (!photographer) await enforceRateLimit(request, "fotografer-salah", MISSES_PER_10_MINUTES);
    return photographer;
  } catch { return null; }
}

/* ── What the portal shows ────────────────────────────────────────────────────────────────────── */

export type PortalAlbumCount = { key: string; kind: AlbumKind; title: string; photos: number };
export type PortalState = {
  photographer: { name: string; label: string | null };
  expiresAt: string | null;
  /** The album picker: Umum, each event day, each published session. */
  choices: AlbumChoice[];
  /** The album the picker opens on: the session running now, else Umum. */
  suggested: string;
  /** How many photos the photographer has per album now, and in all (deleted ones are not counted). */
  counts: PortalAlbumCount[];
  total: number;
  limit: number;
  storageReady: boolean;
};

export async function portalState(photographer: PhotographerRow, lang: Lang, now = new Date()): Promise<PortalState> {
  const [settings, sessions, albums, stats, total] = await Promise.all([
    readMainWamSettings(), allSessionsReal().catch(() => ({ data: [], migrated: false })), albumsOf(photographer.id), albumStats(), countPhotos(photographer.id).catch(() => 0),
  ]);
  const byAlbum = new Map(stats.map(stat => [stat.albumId, stat.photos + stat.hidden]));
  return {
    photographer: { name: photographer.name, label: photographer.studio }, expiresAt: photographer.expiresAt,
    choices: albumChoices(sessions.data, settings.event, lang),
    suggested: ((running) => (running ? sessionKey(running.id) : ALBUM_UMUM))(autoTag(sessions.data.filter(session => session.status === "terbit"), now)),
    counts: albums.data.map(album => ({ key: album.key, kind: album.kind, title: album.title, photos: byAlbum.get(album.id) ?? 0 })).filter(album => album.photos > 0),
    total, limit: PHOTOS_PER_LINK, storageReady: storageReady(),
  };
}

/** The photographer's own photos (all of theirs, hidden ones included: it is their work), newest capture first. */
export type OwnPage = PhotoPage & { /** On the first page: how many photos per album, for the album chips. */ counts: PortalAlbumCount[] | null };
export async function ownPhotos(photographer: PhotographerRow, query: { album?: string | null; before?: string | null; /** Only one sender's photos (team.ts): no counts per album then. */ sender?: string }, now = Date.now()): Promise<OwnPage> {
  const cursor = decodePhotoCursor(query.before);
  if (cursor === false) throw new ServiceError(422, "Daftar foto tidak dikenali. Muat ulang halaman.");
  const albums = await albumsOf(photographer.id);
  const byId = new Map<string, AlbumRow>(albums.data.map(album => [album.id, album]));
  let albumId: string | undefined;
  if (query.album) {
    const found = albums.data.find(album => album.key === query.album);
    // An album that does not exist yet has no photos.
    if (!found) return { items: [], next: null, total: cursor ? null : 0, migrated: albums.migrated, counts: cursor ? null : [] };
    albumId = found.id;
  }
  const page = await listPhotoRows({ photographerId: photographer.id, albumId, sender: query.sender, includeHidden: true, cursor, limit: PHOTO_PAGE });
  const rows = page.data.slice(0, PHOTO_PAGE);
  const more = page.data.length > PHOTO_PAGE;
  const own = { id: photographer.id, name: photographer.name, studio: photographer.studio } as PhotographerRow;
  const items = await photoItems(rows.filter(row => !byId.get(row.albumId)?.deletedAt), byId, new Map([[photographer.id, own]]), {
    view: () => "", download: () => "",
  }, now);
  // The portal's grid shows the medium copy as the "view" (a larger look at it); no download here.
  const shown = items.map(item => ({ ...item, urls: { ...item.urls, view: item.urls.medium ?? item.urls.tile ?? "", download: item.urls.medium ?? "" } } satisfies PhotographerPhotoItem));
  const last = rows.at(-1);
  let counts: PortalAlbumCount[] | null = null;
  if (query.sender) return { items: shown, next: more && last ? encodePhotoCursor(last) : null, total: cursor ? null : await countPhotos(photographer.id, query.sender), migrated: page.migrated, counts };
  if (!cursor) {
    const stats = new Map((await albumStats()).map(stat => [stat.albumId, stat.photos + stat.hidden]));
    counts = albums.data.map(album => ({ key: album.key, kind: album.kind, title: album.title, photos: stats.get(album.id) ?? 0 })).filter(album => album.photos > 0);
  }
  return { items: shown, next: more && last ? encodePhotoCursor(last) : null, total: counts ? counts.reduce((sum, album) => sum + album.photos, 0) : null, migrated: page.migrated, counts };
}

/* ── Uploading ────────────────────────────────────────────────────────────────────────────────── */

export type PortalUploadStart =
  | { kind: "unggah"; id: string; token: string; uploads: { besar: string; sedang: string; kecil: string } }
  | { kind: "selesai"; id: string };
export type PortalUploadDone = { id: string };

/** The album a key means: its kept title, day and sort time. A session must be a published one (else 422); AUTO_ALBUM is the day of `takenAt`. */
async function albumDraft(photographerId: string, given: string, takenAt: string) {
  const key = given === AUTO_ALBUM ? autoAlbumKey(takenAt, (await readMainWamSettings()).event) : given;
  const parsed = parseAlbumKey(key);
  const unknown = () => new ServiceError(422, "Album tidak dikenali. Pilih albumnya lagi.");
  if (!parsed) throw unknown();
  if (parsed.kind === "umum") return { photographerId, key, kind: "umum" as const, title: albumTitleFor(key, [])!, day: null, sortAt: null, sessionId: null };
  if (parsed.kind === "hari") {
    const settings = await readMainWamSettings();
    if (parsed.day < settings.event.startDate || parsed.day > settings.event.endDate) throw unknown();
    return { photographerId, key, kind: "hari" as const, title: albumTitleFor(key, [])!, day: parsed.day, sortAt: daySortAt(parsed.day), sessionId: null };
  }
  const sessions = await allSessionsReal().catch(() => ({ data: [], migrated: false }));
  const session = sessions.data.find(item => item.id === parsed.sessionId && item.status === "terbit");
  if (!session) throw unknown();
  return { photographerId, key, kind: "sesi" as const, title: session.title, day: wibDate(session.startsAt), sortAt: sessionSortAt(session), sessionId: session.id };
}

const agreedOf = (id: string, input: Pick<UploadStart, "size" | "midSize" | "thumbSize" | "width" | "height">) => ({ id, size: input.size, midSize: input.midSize, thumbSize: input.thumbSize, width: input.width, height: input.height });

/** Step one: the photo already kept, or three upload addresses and a token. `limitBy`: whose pace is counted (the link's, or one sender's of the team). */
export async function startPortalUpload(photographer: PhotographerRow, input: UploadStart, now = new Date(), limitBy = photographer.id): Promise<PortalUploadStart> {
  if (!storageReady()) throw new ServiceError(503, "Penyimpanan foto belum disiapkan. Hubungi admin WAM.");
  const id = photoIdFor(photographer.id, input.clientId);
  // Sent before (also one an admin deleted: it stays deleted, and the sender sees it as done).
  if (await photoById(id)) return { kind: "selesai", id };
  await albumDraft(photographer.id, input.albumKey, keptCaptureTime(input.takenAt, now));
  await linkLimit("fotografer-mulai", limitBy, STARTS_PER_10_MINUTES);
  if ((await countPhotos(photographer.id)) >= PHOTOS_PER_LINK) throw new ServiceError(409, "Batas jumlah foto untuk tautan ini sudah tercapai. Hubungi admin WAM.");
  const uploads = await uploadAddresses(id, input);
  return { kind: "unggah", id, token: uploadToken(agreedOf(id, input), now.getTime()), uploads };
}

/** Step two: check what arrived (the sizes, the first bytes), keep the three files, make the album when it is new, keep the photo. */
export async function confirmPortalUpload(photographer: PhotographerRow, input: UploadConfirm, now = new Date()): Promise<PortalUploadDone> {
  if (!storageReady()) throw new ServiceError(503, "Penyimpanan foto belum disiapkan. Hubungi admin WAM.");
  const id = photoIdFor(photographer.id, input.clientId);
  if (!tokenMatches(input.token, agreedOf(id, input), now.getTime())) throw new ServiceError(403, "Unggahan tidak dikenali. Ulangi dari awal.");
  const kept = async () => (await photoById(id)) ? { id } : null;
  const already = await kept();
  if (already) return already;
  const takenAt = keptCaptureTime(input.takenAt, now);
  const draft = await albumDraft(photographer.id, input.albumKey, takenAt);
  // A repeat that lost the race found its uploads gone: its answer is the photo the first one kept.
  try { await checkUploaded(id, input); } catch (error) { const again = await kept(); if (again) return again; throw error; }
  let keys;
  try { keys = await keepUploaded(photographer.id, id); } catch (error) { const again = await kept(); if (again) return again; throw error; }
  try {
    const album = await ensureAlbum({ ...draft, kind: albumKindOf(draft.key) });
    await insertPhoto({
      id, photographerId: photographer.id, albumId: album.id, clientId: input.clientId.toLowerCase(), bigKey: keys.besar, mediumKey: keys.sedang, thumbKey: keys.kecil,
      size: input.size, width: input.width, height: input.height, takenAt,
    });
  } catch (error) {
    await removePhotoFiles(id, Object.values(keys));
    throw error;
  }
  await removeUploads(id);
  await touchUpload(photographer.id).catch(() => undefined);
  return { id };
}

/** A photographer deleting one of their own photos (not an admin's decision: the row goes, so the file can be sent again). */
export async function deleteOwnPhoto(photographer: PhotographerRow, id: string): Promise<void> {
  const photo = await photoById(id);
  // Someone else's photo is a 404 like any unknown one (nothing about it is told).
  if (!photo || photo.photographerId !== photographer.id) throw new ServiceError(404, "Foto tidak ditemukan.");
  await hardDeletePhoto(photo.id);
  await removePhotoFiles(photo.id, [photo.bigKey, photo.mediumKey, photo.thumbKey]);
}
