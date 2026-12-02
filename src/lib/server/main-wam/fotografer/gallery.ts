import "server-only";
import { PHOTO_PAGE } from "@/lib/main-wam/fotografer/limits";
import { decodePhotoCursor, downloadName, encodePhotoCursor } from "@/lib/main-wam/fotografer/schema";
import type { AlbumSummary, AlbumsAnswer, PhotoPage, PhotoVariant } from "@/lib/main-wam/fotografer/types";
import { ID_PAGE, noIds, type IdPage } from "@/lib/main-wam/unduh/ids";
import { mainWamApi } from "@/lib/routes";
import { ServiceError } from "../../config";
import { redirectSeconds } from "../momen/storage";
import { photoItems } from "./items";
import { fileAddress, storageReady } from "./storage";
import { albumById, albumsOf, albumStats, listPhotographers, listPhotoRows, photoById, photographerById, photosByIds, type AlbumRow, type PhotographerRow } from "./store";

/*
 * The photographers' albums as the app's Galeri shows them (tab "Fotografer"): the same access as Momen (the caller already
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

/** One shown album, or 404. */
async function shownAlbum(id: string): Promise<{ album: AlbumRow; photographer: PhotographerRow }> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw notFound();
  const album = await albumById(id.toLowerCase());
  if (!album || album.hiddenAt || album.deletedAt) throw notFound();
  const photographer = await photographerById(album.photographerId);
  if (!photographer) throw notFound();
  return { album, photographer };
}

/** One page (60) of a shown album, newest capture first; the first page carries the album's total. */
export async function appAlbumPage(id: string, before: string | null, now = Date.now()): Promise<PhotoPage & { album: AlbumSummary | null }> {
  const cursor = decodePhotoCursor(before);
  if (cursor === false) throw new ServiceError(422, "Daftar foto tidak dikenali. Muat ulang halaman.");
  const { album, photographer } = await shownAlbum(id);
  const [page, stats] = await Promise.all([listPhotoRows({ albumId: album.id, cursor, limit: PHOTO_PAGE }), cursor ? Promise.resolve([]) : albumStats()]);
  const rows = page.data.slice(0, PHOTO_PAGE);
  const items = await photoItems(rows, new Map([[album.id, album]]), new Map([[photographer.id, photographer]]), {
    view: photoId => mainWamApi.photographerFile(photoId, "besar"), download: photoId => mainWamApi.photographerDownload(photoId),
  }, now);
  const last = rows.at(-1);
  const total = cursor ? null : stats.find(stat => stat.albumId === album.id)?.photos ?? rows.length;
  return {
    items, next: page.data.length > PHOTO_PAGE && last ? encodePhotoCursor(last) : null, total, migrated: page.migrated,
    album: { id: album.id, key: album.key, kind: album.kind, title: album.title, day: album.day, sortAt: album.sortAt, photos: total ?? 0, photographer: { id: photographer.id, name: photographer.name, label: photographer.studio }, cover: null },
  };
}

/**
 * Every shown photo of one shown album as a light list for "Pilih semua" and "Unduh semua" (keputusan 46): ids, capture times and the
 * 2560 px file's size, 500 a page, newest capture first (the album's own cursor). The same rules as the grid: a hidden or deleted
 * album is 404, a hidden or deleted photo is not in it. No addresses: each file is asked for, with the access check, when it is fetched.
 */
export async function appAlbumIds(id: string, before: string | null): Promise<IdPage> {
  const cursor = decodePhotoCursor(before);
  if (cursor === false) throw new ServiceError(422, "Daftar foto tidak dikenali. Muat ulang halaman.");
  const { album } = await shownAlbum(id);
  const [page, stats] = await Promise.all([listPhotoRows({ albumId: album.id, cursor, limit: ID_PAGE }), cursor ? Promise.resolve([]) : albumStats()]);
  if (!page.migrated) return noIds(false);
  const rows = page.data.slice(0, ID_PAGE);
  const last = rows.at(-1);
  return {
    items: rows.map(row => ({ id: row.id, takenAt: row.takenAt, bytes: row.size > 0 ? row.size : null })),
    next: page.data.length > ID_PAGE && last ? encodePhotoCursor(last) : null,
    total: cursor ? null : stats.find(stat => stat.albumId === album.id)?.photos ?? rows.length,
    migrated: true,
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
