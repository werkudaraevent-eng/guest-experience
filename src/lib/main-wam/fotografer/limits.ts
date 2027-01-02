/*
 * The limits of the photographer portal. One place, shared by the portal's browser code, the APIs and the tests.
 * (Hundreds of photos per photographer are normal; the numbers below protect the storage and the link, not the work.)
 */

/** The longest side of each variant, and the JPEG quality tries (best first). */
export const VARIANT_RULES = {
  besar: { side: 2560, qualities: [0.86, 0.8, 0.72, 0.64], /** Aim for at most this many bytes (about 1–2 MB for a real photo). */ aim: 3 * 1024 * 1024 },
  /** A photo opened in the portal, as wide as a phone: 640 looked blurry there. */
  sedang: { side: 1080, quality: 0.78 },
  /** A tile is a square cut from it, up to 130 px wide on a phone that draws three dots per pixel: 320 (213 on the short side) looked blurry there. */
  kecil: { side: 560, quality: 0.72 },
} as const;

/** What the server accepts per file (the browser stays far below these). */
export const MAX_BESAR_BYTES = 6 * 1024 * 1024;
export const MAX_SEDANG_BYTES = 1024 * 1024;
export const MAX_KECIL_BYTES = 400 * 1024;
/** The longest side the server accepts for the large copy (2560 and a little room). */
export const MAX_BESAR_SIDE = 2600;

/** The original a photographer picks: larger than a participant's (a camera's file), still bounded. */
export const MAX_SOURCE_BYTES = 60 * 1024 * 1024;

/**
 * Photos one upload may hold (owner, 2 Jan 2027: "kasih maksimal agar tidak terlalu lama"; the number is ours). A photo leaves the
 * browser as about 1.5 MB, so 200 are about 300 MB: some 4 minutes at 10 Mbps, 8 at 5 Mbps. What is over it waits for the next pick.
 */
export const PHOTOS_PER_UPLOAD = 200;

/** Photos one link may keep, and how many may start per 10 minutes (a bulk upload of hundreds fits). */
export const PHOTOS_PER_LINK = 5000;
export const STARTS_PER_10_MINUTES = 600;
/** Wrong or unusable links one network may try per 10 minutes before everything answers "too often". */
export const MISSES_PER_10_MINUTES = 30;
/**
 * Any request of one network (the grid, uploads and deletes included): 3,000 per 10 minutes, counted as 1,000 per
 * 200 seconds because consume_rate_limit takes at most 1,000 per window (a bigger number was cut to 1,000).
 */
export const REQUESTS_PER_WINDOW = 1000;
export const REQUEST_WINDOW_SECONDS = 200;

/** How many uploads run at once in the portal. */
export const PORTAL_PARALLEL = 3;
/** How many photos a page lists (portal grid, app album, admin grid). */
export const PHOTO_PAGE = 60;

/** The names the link may have: a long random secret after this prefix (kept only as a hash). */
export const TOKEN_PREFIX = "fg_";
export const TOKEN_PATTERN = /^fg_[A-Za-z0-9_-]{43}$/;

/** The migration this feature waits for (the server log and Admin name it; people read "menunggu pembaruan sistem"). */
export const FOTOGRAFER_MIGRATION = "202612060001_main_wam_fotografer.sql";
