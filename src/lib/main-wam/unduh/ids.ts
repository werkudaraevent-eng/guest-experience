/*
 * "Pilih semua" and "Unduh semua" (docs/main-wam/KONTRAK.md, keputusan 46) must work on hundreds of photos without loading every page of the
 * grid first. These light lists carry only what a ZIP needs per photo: its id, the time it was taken (the file's name and time) and,
 * when the server knows it, its size. Never an address: those are asked per photo, with the access check, when the photo is fetched.
 * Pure shapes shared by the three list routes and the app.
 */

/** Rows per page of an id list (one query on the server, one request in the app). */
export const ID_PAGE = 500;

export type IdRow = { id: string; takenAt: string; /** The large file's size in bytes when known (a photographer's photo), else null. */ bytes: number | null };

/** One page: `next` is a cursor (null at the end), `total` how many there are (first page only), `migrated` false before the tables exist. */
export type IdPage = { items: IdRow[]; next: string | null; total: number | null; migrated: boolean };

/** The ids of an empty or not-yet-possible list. */
export const noIds = (migrated = true): IdPage => ({ items: [], next: null, total: migrated ? 0 : null, migrated });
