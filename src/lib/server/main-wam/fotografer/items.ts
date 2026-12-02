import "server-only";
import { downloadName } from "@/lib/main-wam/fotografer/schema";
import type { PhotographerPhotoItem } from "@/lib/main-wam/fotografer/types";
import { fileAddress } from "./storage";
import type { AlbumRow, PhotographerRow, PhotoRow } from "./store";

/**
 * Photos as the app, the portal and the admin hold them (PhotographerPhotoItem): the small copies as short-lived storage
 * addresses (the grid keeps them for the hour), the view and download addresses from `routes` (a file route that checks access
 * every time). Photos whose album or photographer is not in the maps are left out (a row that lost its parent).
 */
export async function photoItems(
  photos: readonly PhotoRow[],
  albums: ReadonlyMap<string, AlbumRow>,
  photographers: ReadonlyMap<string, PhotographerRow>,
  routes: { view: (id: string) => string; download: (id: string) => string },
  now = Date.now(),
): Promise<PhotographerPhotoItem[]> {
  const items = await Promise.all(photos.map(async photo => {
    const album = albums.get(photo.albumId);
    const photographer = photographers.get(photo.photographerId);
    if (!album || !photographer) return null;
    const [tile, medium] = await Promise.all([fileAddress(photo.thumbKey, "kecil", undefined, now), fileAddress(photo.mediumKey, "sedang", undefined, now)]);
    return {
      id: photo.id, urls: { tile, medium, view: routes.view(photo.id), download: routes.download(photo.id) },
      fileName: downloadName(photo.takenAt, photo.id), width: photo.width, height: photo.height, takenAt: photo.takenAt,
      album: { id: album.id, title: album.title, key: album.key, day: album.day },
      photographer: { id: photographer.id, name: photographer.name, label: photographer.studio },
    } satisfies PhotographerPhotoItem;
  }));
  return items.filter((item): item is PhotographerPhotoItem => item !== null);
}
