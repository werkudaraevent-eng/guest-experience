/*
 * The photographer gallery (docs/main-wam/KONTRAK.md, keputusan 43): photographers from outside the company upload through
 * a private link (no WAM account), their photos form their own albums, and the albums show in the app's Galeri, tab "Acara".
 * Kept apart from the participants' photos (mw_photos): never in the Momen stack, the Mozaik, the missions or Fotoku/Ditandai.
 * These are the shapes the portal, the admin and the app share. Pure.
 */

/** The three sizes of a photographer's photo (the original is not kept): besar 2560 px (what is downloaded), sedang 1080 px, kecil 560 px (the grid); 640 and 320 before 2 Jan 2027. */
export const PHOTO_VARIANTS = ["besar", "sedang", "kecil"] as const;
export type PhotoVariant = (typeof PHOTO_VARIANTS)[number];

/** A photographer's link state, as Admin shows it (the link itself is never kept, only its hash). */
export type PhotographerStatus = "aktif" | "kedaluwarsa" | "dicabut";

export type AlbumKind = "umum" | "hari" | "sesi";

/** What an album is for: "umum", "hari:2027-01-05" or "sesi:<uuid>". */
export type AlbumKey = string;

/** One choice of the album picker in the portal. */
export type AlbumChoice = {
  key: AlbumKey;
  kind: AlbumKind;
  title: string;
  /** A short line under it: the day and time of a session, the day of a day, "Foto yang tidak terikat sesi" for Umum. */
  subtitle: string;
  /** The WIB day it belongs to (null for Umum). */
  day: string | null;
};

/**
 * One photographer photo as the app, the portal and the admin hold it. Generic on purpose: a later selection and ZIP
 * download only need `urls.download` and `name` per item. `urls.tile` and `urls.medium` are short-lived storage addresses
 * (or sample pictures); `urls.view` and `urls.download` go through the file route, which checks access every time.
 */
export type PhotographerPhotoItem = {
  id: string;
  urls: { tile: string | null; medium: string | null; view: string; download: string };
  /** The name the saved file gets (the download's file name). */
  fileName: string;
  width: number;
  height: number;
  /** When it was taken (EXIF DateTimeOriginal of the original, else the file's time). */
  takenAt: string;
  album: { id: string; title: string; key: AlbumKey; day: string | null };
  photographer: { id: string; name: string; label: string | null };
};

/** One album in the app's list. */
export type AlbumSummary = {
  id: string;
  key: AlbumKey;
  kind: AlbumKind;
  title: string;
  day: string | null;
  /** Session start (or the day's start): the order of albums, newest first. */
  sortAt: string | null;
  photos: number;
  photographer: { id: string; name: string; label: string | null };
  /** Up to one small cover address. */
  cover: string | null;
};

/** What the app's list answers: the albums grouped by day come from `groupAlbums`. */
export type AlbumsAnswer = { albums: AlbumSummary[]; migrated: boolean };

/** One page of an album (the app) or of a photographer's own photos (the portal). */
export type PhotoPage = { items: PhotographerPhotoItem[]; next: string | null; total: number | null; migrated: boolean; /** When the server read the first page (the app). */ readAt?: string };

/** The line on Momen: the photographers' photos that came since this phone last opened their tab. Null: none. */
export type PhotographerNews = { /** Up to 99; `more` when there are others. */ count: number; more: boolean; /** Small pictures of the newest. */ thumbs: string[]; /** When the newest was sent (ISO). */ newest: string };
