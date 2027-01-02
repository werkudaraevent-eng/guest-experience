import "server-only";
import { randomUUID } from "node:crypto";
import { TEAM_ID } from "@/lib/main-wam/fotografer/album";
import { PHOTO_PAGE } from "@/lib/main-wam/fotografer/limits";
import { decodePhotoCursor, encodePhotoCursor, photographerStatus, type PhotographerInput } from "@/lib/main-wam/fotografer/schema";
import type { AlbumKind, PhotographerPhotoItem, PhotographerStatus } from "@/lib/main-wam/fotografer/types";
import { mainWamAdminApi, photographerPortalPath } from "@/lib/routes";
import { ServiceError } from "../../config";
import { photoItems } from "./items";
import { fileAddress, removePhotoFiles, storageReady } from "./storage";
import {
  albumById, albumsOf, albumStats, countPhotos, deleteAlbum, deletePhotographer, insertPhotographer, isCurrentLink, listPhotographers, listPhotoRows, photoById, photographerById, replaceLink, revokeLink,
  setAlbumHidden, setPhotoHidden, softDeletePhoto, updatePhotographer, type AlbumRow, type PhotographerRow, type PhotoRow,
} from "./store";
import { linkFor, newLink } from "./token";

/*
 * Admin WAM 2026 → Fotografer: make a photographer and their upload link, see counts per album, hide, show or delete single
 * photos and whole albums. The caller (a route handler) already passed requireApiAdmin(). Deleting a photo or an album is
 * soft (the row stays so a repeated upload does not bring it back) and its files are removed from storage. A link can
 * be copied again at any time (currentLink): it is worked out anew from the server's secret, never stored (token.ts).
 */

export type AdminAlbum = { id: string; key: string; kind: AlbumKind; title: string; day: string | null; photos: number; hidden: number; hiddenAt: string | null };
export type AdminPhotographer = {
  id: string; name: string; studio: string | null; status: PhotographerStatus; expiresAt: string | null; revokedAt: string | null;
  tokenHint: string; tokenMadeAt: string; createdAt: string; createdBy: string; lastUploadAt: string | null;
  photos: number; hiddenPhotos: number; albums: AdminAlbum[];
};
export type AdminFotografer = { migrated: boolean; storageReady: boolean; photographers: AdminPhotographer[] };
export type AdminPhotoItem = PhotographerPhotoItem & { hidden: boolean };
export type AdminPhotoPage = { items: AdminPhotoItem[]; next: string | null; total: number | null; migrated: boolean };

const notFound = (what = "Fotografer") => new ServiceError(404, `${what} tidak ditemukan.`);

function adminPhotographer(row: PhotographerRow, albums: AlbumRow[], stats: Map<string, { photos: number; hidden: number }>, now: Date): AdminPhotographer {
  const own = albums.filter(album => album.photographerId === row.id).map(album => ({
    id: album.id, key: album.key, kind: album.kind, title: album.title, day: album.day, photos: stats.get(album.id)?.photos ?? 0, hidden: stats.get(album.id)?.hidden ?? 0, hiddenAt: album.hiddenAt,
  } satisfies AdminAlbum)).sort((a, b) => (b.day ?? "").localeCompare(a.day ?? "") || a.title.localeCompare(b.title));
  return {
    id: row.id, name: row.name, studio: row.studio, status: photographerStatus(row, now), expiresAt: row.expiresAt, revokedAt: row.revokedAt, tokenHint: row.tokenHint, tokenMadeAt: row.tokenMadeAt,
    createdAt: row.createdAt, createdBy: row.createdBy, lastUploadAt: row.lastUploadAt, photos: own.reduce((sum, album) => sum + album.photos + album.hidden, 0), hiddenPhotos: own.reduce((sum, album) => sum + album.hidden, 0), albums: own,
  };
}

export async function adminFotografer(now = new Date()): Promise<AdminFotografer> {
  const [photographers, albums, stats] = await Promise.all([listPhotographers(), albumsOf(null), albumStats()]);
  if (!photographers.migrated) return { migrated: false, storageReady: storageReady(), photographers: [] };
  const byAlbum = new Map(stats.map(stat => [stat.albumId, { photos: stat.photos, hidden: stat.hidden }]));
  return { migrated: true, storageReady: storageReady(), photographers: photographers.data.map(row => adminPhotographer(row, albums.data, byAlbum, now)) };
}

/** The address a photographer opens, as the admin copies it (origin of the request + /wam2026/fotografer/<link>). */
export const linkAddress = (origin: string, link: string) => `${origin}${photographerPortalPath(link)}`;

function madeLink(id: string, madeAt: string): string {
  const link = linkFor(id, madeAt);
  if (!link) throw new ServiceError(503, "Tautan belum bisa dibuat. Hubungi tim CoE.");
  return link;
}

/** A new photographer with a new link. */
export async function createPhotographer(input: PhotographerInput, actor: string, origin: string): Promise<{ id: string; link: string; address: string }> {
  const id = randomUUID(), madeAt = new Date().toISOString();
  const link = madeLink(id, madeAt);
  const row = await insertPhotographer({ id, name: input.name, studio: input.studio, expiresAt: input.expiresAt, link, madeAt, createdBy: actor });
  return { id: row.id, link, address: linkAddress(origin, link) };
}

export async function changePhotographer(id: string, input: PhotographerInput): Promise<void> {
  if (!(await updatePhotographer(id, { name: input.name, studio: input.studio, expiresAt: input.expiresAt }))) throw notFound();
}

/** The link a photographer has now, to copy again. One that is revoked or expired is not handed out, nor one made before links could be worked out again. */
export async function currentLink(id: string, origin: string, now = new Date()): Promise<{ link: string; address: string }> {
  const photographer = id === TEAM_ID ? null : await photographerById(id);
  if (!photographer) throw notFound();
  if (photographerStatus(photographer, now) !== "aktif") throw new ServiceError(409, "Tautan ini sudah tidak berlaku. Buat tautan baru.");
  const link = linkFor(id, photographer.tokenMadeAt);
  if (!link || !(await isCurrentLink(id, link))) throw new ServiceError(409, "Tautan lama ini tidak bisa disalin lagi, tetapi masih berlaku. Buat tautan baru supaya bisa disalin kapan saja.");
  return { link, address: linkAddress(origin, link) };
}

/** The team's uploads on again after "Hentikan unggahan". Its entry keeps a link nobody has: the team comes in by signing in. */
export async function reopenTeam(): Promise<void> {
  if (!(await replaceLink(TEAM_ID, newLink(), new Date().toISOString()))) throw notFound("Tim WAM");
}

/** A new link: the old one stops at once, and a revoked or expired photographer works again (the expiry is kept unless a new one is given). */
export async function newLinkFor(id: string, origin: string, expiresAt?: string | null, now = new Date()): Promise<{ link: string; address: string }> {
  const photographer = id === TEAM_ID ? null : await photographerById(id);
  if (!photographer) throw notFound();
  // A new link for an expired photographer would be dead on arrival: with no new expiry given, the passed one is cleared.
  const expiry = expiresAt !== undefined ? expiresAt : photographer.expiresAt && Date.parse(photographer.expiresAt) <= now.getTime() ? null : undefined;
  const madeAt = now.toISOString();
  const link = madeLink(id, madeAt);
  if (!(await replaceLink(id, link, madeAt, expiry))) throw notFound();
  return { link, address: linkAddress(origin, link) };
}

export async function revoke(id: string): Promise<void> {
  if (!(await revokeLink(id))) throw notFound();
}

/** Only a photographer with no photo left can be removed (otherwise revoke the link, or delete the albums first). */
export async function removePhotographer(id: string): Promise<void> {
  if (!(await photographerById(id))) throw notFound();
  if ((await countPhotos(id)) > 0) throw new ServiceError(409, "Fotografer ini masih punya foto. Hapus album atau fotonya dulu, atau cabut tautannya saja.");
  await deletePhotographer(id);
}

/** A page of one photographer's photos (hidden ones too, marked), newest capture first; `album` narrows it to one album's key. */
export async function adminPhotos(photographerId: string, query: { albumId?: string | null; before?: string | null }, now = Date.now()): Promise<AdminPhotoPage> {
  const cursor = decodePhotoCursor(query.before);
  if (cursor === false) throw new ServiceError(422, "Daftar foto tidak dikenali. Muat ulang halaman.");
  const photographer = await photographerById(photographerId);
  if (!photographer) throw notFound();
  const albums = await albumsOf(photographerId);
  const byId = new Map(albums.data.map(album => [album.id, album]));
  if (query.albumId && !byId.has(query.albumId)) return { items: [], next: null, total: 0, migrated: albums.migrated };
  const page = await listPhotoRows({ photographerId, albumId: query.albumId ?? undefined, includeHidden: true, cursor, limit: PHOTO_PAGE });
  const rows = page.data.slice(0, PHOTO_PAGE);
  const items = await photoItems(rows, byId, new Map([[photographer.id, photographer]]), {
    view: id => mainWamAdminApi.photographerPhotoFile(id, "besar"), download: id => mainWamAdminApi.photographerPhotoFile(id, "besar"),
  }, now);
  const hidden = new Map(rows.map(row => [row.id, !!row.hiddenAt]));
  const last = rows.at(-1);
  const stats = cursor ? [] : await albumStats();
  const wanted = query.albumId ? [query.albumId] : albums.data.map(album => album.id);
  const total = cursor ? null : stats.filter(stat => wanted.includes(stat.albumId)).reduce((sum, stat) => sum + stat.photos + stat.hidden, 0);
  return { items: items.map(item => ({ ...item, hidden: hidden.get(item.id) ?? false })), next: page.data.length > PHOTO_PAGE && last ? encodePhotoCursor(last) : null, total, migrated: page.migrated };
}

/** A file of any photo, for the admin (a redirect target; hidden ones too, not deleted ones). */
export async function adminPhotoAddress(id: string, variant: "besar" | "sedang" | "kecil"): Promise<string> {
  const photo = await photoById(id);
  if (!photo || photo.deletedAt || !storageReady()) throw notFound("Foto");
  const key = variant === "besar" ? photo.bigKey : variant === "sedang" ? photo.mediumKey : photo.thumbKey;
  const address = await fileAddress(key, variant);
  if (!address) throw notFound("Foto");
  return address;
}

export async function hidePhoto(id: string, hidden: boolean, actor: string): Promise<void> {
  if (!(await setPhotoHidden(id, hidden, actor))) throw notFound("Foto");
}

const filesOf = (photo: PhotoRow) => [photo.bigKey, photo.mediumKey, photo.thumbKey];

export async function removePhoto(id: string, actor: string): Promise<void> {
  const photo = await softDeletePhoto(id, actor);
  if (!photo) throw notFound("Foto");
  await removePhotoFiles(photo.id, filesOf(photo));
}

export async function hideAlbum(id: string, hidden: boolean, actor: string): Promise<void> {
  if (!(await setAlbumHidden(id, hidden, actor))) throw notFound("Album");
}

/** The album and all its photos: gone from the app and the portal, their files removed from storage. */
export async function removeAlbum(id: string, actor: string): Promise<{ photos: number }> {
  if (!(await albumById(id))) throw notFound("Album");
  const { found, photos } = await deleteAlbum(id, actor);
  if (!found) throw notFound("Album");
  await Promise.all(photos.map(photo => removePhotoFiles(photo.id, filesOf(photo))));
  return { photos: photos.length };
}
