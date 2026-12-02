import type { FeedPhoto } from "@/lib/main-wam/momen/types";
import { isDemoFile } from "@/lib/main-wam/momen/viewer";
import type { DownloadItem } from "@/lib/main-wam/unduh/parts";
import type { PhotographerPhotoItem } from "@/lib/main-wam/fotografer/types";
import { mainWamApi } from "@/lib/routes";
import type { IdSource } from "./idList";
import type { DownloadDemo } from "./types";


/** A Momen photo (Fotoku, Ditandai) as something to download: its large copy through the file route (a sample photo is its own local file). */
export const momenItem = (photo: Pick<FeedPhoto, "id" | "takenAt" | "src">): DownloadItem => ({
  id: photo.id, takenAt: photo.takenAt, url: isDemoFile(photo.src.besar) ? photo.src.besar : mainWamApi.photoDownload(photo.id), bytes: null, kind: "momen",
});

/** A photographer's photo as something to download: the 2560 px copy. */
export const photographerItem = (photo: Pick<PhotographerPhotoItem, "id" | "takenAt" | "urls">): DownloadItem => ({
  id: photo.id, takenAt: photo.takenAt, url: photo.urls.download, bytes: null, kind: "fotografer",
});

/** A preview's "select all" list: the sample one (or what is on screen), after the delay the preview asks for. */
export function demoList(download: DownloadDemo | undefined, scope: "fotoku" | "ditandai" | "album", fallback: DownloadItem[], id?: string): Promise<{ items: DownloadItem[]; truncated?: boolean }> {
  const items = download?.all?.(scope, id) ?? fallback;
  return download?.delay ? new Promise(resolve => setTimeout(() => resolve({ items }), download.delay)) : Promise.resolve({ items });
}

/** The id lists of the three scopes ("Pilih semua", "Unduh semua"). */
export const ownIds: IdSource = { page: cursor => mainWamApi.ownPhotoIds(cursor), fileUrl: id => mainWamApi.photoDownload(id), kind: "momen" };
export const taggedIds: IdSource = { page: cursor => mainWamApi.taggedPhotoIds(cursor), fileUrl: id => mainWamApi.photoDownload(id), kind: "momen" };
export const albumIds = (albumId: string): IdSource => ({ page: cursor => mainWamApi.photographerAlbumIds(albumId, cursor), fileUrl: id => mainWamApi.photographerDownload(id), kind: "fotografer" });
