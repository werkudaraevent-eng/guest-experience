import "server-only";
import { PHOTO_PAGE } from "@/lib/main-wam/fotografer/limits";
import { decodePhotoCursor, downloadName, encodePhotoCursor } from "@/lib/main-wam/fotografer/schema";
import { ALL_ALBUMS, sourceOf } from "@/lib/main-wam/fotografer/album";
import type { AlbumsAnswer, AlbumSummary, PhotoPage, PhotoVariant } from "@/lib/main-wam/fotografer/types";
import { ID_PAGE, noIds, type IdPage } from "@/lib/main-wam/unduh/ids";
import { mainWamApi } from "@/lib/routes";
import { ServiceError } from "../../config";
import { redirectSeconds } from "../momen/storage";
import { photoItems } from "./items";
import { fileAddress, storageReady } from "./storage";
import { albumById, albumsOf, albumStats, listPhotographers, listPhotoRows, photoById, photosByIds, type AlbumRow, type PhotoQuery } from "./store";

/*
 * The photographers' albums as the app's Galeri shows them (tabs "Fotografer" and "Tim WAM"): the same access as Momen (the caller already
 * passed requireMainWamApi). Only what is shown reaches a participant: an album that is hidden or deleted, a photo that is
 * hidden or deleted, and an album left with no shown photo are not here, for anyone. Photos of a photographer whose link was
 * revoked or has expired stay (the link only stops uploads).
 */

const notFound = () => new ServiceError(404, "Foto tidak ditemukan.");

/** The albums with at least one shown photo, each with its photographer and a small cover; empty (migrated false) before the migration. */
export async function appAlbums(now = Date.now()): Promise<AlbumsAnswer> {
  const [albums, stats, photographers] = await Promise.all([albumsOf(null), albumStats(), listPhotographers()]);
  if (!albums.migrated || !photographers.migrated) return { albums: [], migrated: false };
  const bySource = new Map(stats.map(stat => [stat.albumId, stat]));
  const who = new Map(photographers.data.map(photographer => [photographer.id, photographer]));
  const shown = albums.data.filter(album => !album.hiddenAt && (bySource.get(album.id)?.photos ?? 0) > 0 && who.has(album.photographerId));
  const covers = await photosByIds(shown.map(album => bySource.get(album.id)?.coverId).filter((id): id is string => !!id));
  const coverOf = new Map(covers.map(photo => [photo.id, photo]));
  const summaries = await Promise.all(shown.map(async album => {
    const stat = bySource.get(album.id)!;
    const photographer = who.get(album.photographerId)!;
    const cover = stat.coverId ? coverOf.get(stat.coverId) : undefined;
    return {
      id: album.id, key: album.key, kind: album.kind, title: album.title, day: album.day, sortAt: album.sortAt, photos: stat.photos,
      photographer: { id: photographer.id, name: photographer.name, label: photographer.studio },
      cover: cover && storageReady() ? await fileAddress(cover.thumbKey, "kecil", undefined, now) : null,
    } satisfies AlbumSummary;
  }));
  return { albums: summaries, migrated: true };
}

type Scope = { shown: AlbumRow[]; /** Which photos to read. */ of: Pick<PhotoQuery, "albumIds" | "notAlbumIds">; migrated: boolean };

/**
 * What an address asks for: "fotografer" or "tim" (every shown album of the photographers, or of the team), "semua" (both: pages opened
 * before they were apart), or one album's id, which stands for its whole place: the shown albums of the same source for the same session,
 * day or Umum (owner, 2 Jan 2027). A hidden, deleted or unknown album is 404.
 */
async function scopeOf(id: string): Promise<Scope> {
  const source = id === "fotografer" || id === "tim" ? id : null;
  if (id !== ALL_ALBUMS && !source && !/^[0-9a-f-]{36}$/i.test(id)) throw notFound();
  const { data, migrated } = await albumsOf(null);
  const shown = data.filter(album => !album.hiddenAt && !album.deletedAt && (!source || sourceOf(album.photographerId) === source));
  if (id === ALL_ALBUMS || source) { const inside = new Set(shown); return { shown, of: { notAlbumIds: data.filter(album => !inside.has(album)).map(album => album.id) }, migrated }; }
  const asked = shown.find(album => album.id === id.toLowerCase());
  if (!asked) throw notFound();
  const place = shown.filter(album => album.key === asked.key && sourceOf(album.photographerId) === sourceOf(asked.photographerId));
  return { shown: place, of: { albumIds: place.map(album => album.id) }, migrated };
}

/** How many shown photos these albums have. */
async function totalOf(albums: AlbumRow[]): Promise<number> {
  const ids = new Set(albums.map(album => album.id));
  return (await albumStats()).reduce((sum, stat) => sum + (ids.has(stat.albumId) ? stat.photos : 0), 0);
}

/** One page (60) of a scope (see scopeOf), newest capture first; the first page carries the total. */
export async function appAlbumPage(id: string, before: string | null, now = Date.now()): Promise<PhotoPage> {
  const cursor = decodePhotoCursor(before);
  if (cursor === false) throw new ServiceError(422, "Daftar foto tidak dikenali. Muat ulang halaman.");
  const scope = await scopeOf(id);
  const [page, photographers, total] = await Promise.all([listPhotoRows({ ...scope.of, cursor, limit: PHOTO_PAGE }), listPhotographers(), cursor ? null : totalOf(scope.shown)]);
  const rows = page.data.slice(0, PHOTO_PAGE);
  const items = await photoItems(rows, new Map(scope.shown.map(album => [album.id, album])), new Map(photographers.data.map(photographer => [photographer.id, photographer])), {
    view: photoId => mainWamApi.photographerFile(photoId, "besar"), download: photoId => mainWamApi.photographerDownload(photoId),
  }, now);
  const last = rows.at(-1);
  return { items, next: page.data.length > PHOTO_PAGE && last ? encodePhotoCursor(last) : null, total, migrated: scope.migrated && page.migrated, ...(cursor ? {} : { readAt: new Date(now).toISOString() }) };
}

/**
 * Every shown photo of a scope (see scopeOf) as a light list for "Pilih semua" and "Unduh semua" (keputusan 46): ids, capture times and
 * the 2560 px file's size, 500 a page, newest capture first (the grid's own cursor). The same rules as the grid: a hidden or deleted
 * album is 404, a hidden or deleted photo is not in it. No addresses: each file is asked for, with the access check, when it is fetched.
 */
export async function appAlbumIds(id: string, before: string | null): Promise<IdPage> {
  const cursor = decodePhotoCursor(before);
  if (cursor === false) throw new ServiceError(422, "Daftar foto tidak dikenali. Muat ulang halaman.");
  const scope = await scopeOf(id);
  const [page, total] = await Promise.all([listPhotoRows({ ...scope.of, cursor, limit: ID_PAGE }), cursor ? null : totalOf(scope.shown)]);
  if (!scope.migrated || !page.migrated) return noIds(false);
  const rows = page.data.slice(0, ID_PAGE);
  const last = rows.at(-1);
  return {
    items: rows.map(row => ({ id: row.id, takenAt: row.takenAt, bytes: row.size > 0 ? row.size : null })),
    next: page.data.length > ID_PAGE && last ? encodePhotoCursor(last) : null, total, migrated: true,
  };
}

/**
 * A short-lived storage address of one shown photo's file: a redirect target of mainWamApi.photographerFile. The photo
 * and its album must both be shown, else 404. A download is always the 2560 copy under a plain name.
 */
export async function appPhotoAddress(id: string, variant: PhotoVariant, options: { download?: boolean } = {}, now = Date.now()): Promise<{ address: string; cacheSeconds: number }> {
  const photo = await photoById(id);
  if (!photo || photo.hiddenAt || photo.deletedAt || !storageReady()) throw notFound();
  const album = await albumById(photo.albumId);
  if (!album || album.hiddenAt || album.deletedAt) throw notFound();
  const served: PhotoVariant = options.download ? "besar" : variant;
  const key = served === "besar" ? photo.bigKey : served === "sedang" ? photo.mediumKey : photo.thumbKey;
  const address = await fileAddress(key, served, options.download ? downloadName(photo.takenAt, photo.id) : undefined, now);
  if (!address) throw notFound();
  return { address, cacheSeconds: redirectSeconds(served === "besar" ? "besar" : "kecil") };
}

export const parseVariant = (raw: string | null): PhotoVariant => (raw === "sedang" || raw === "kecil" ? raw : "besar");
