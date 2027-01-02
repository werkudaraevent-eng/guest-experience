/*
 * When this phone last opened Galeri, tab Fotografer: a first-party cookie, so the server counts what is new and Momen's line is
 * there (or not) from the first byte. Per phone, no table. Pure.
 */

export const PHOTOGRAPHER_SEEN_COOKIE = "mw_foto_fotografer";
const MAX_AGE = 90 * 24 * 60 * 60;

/** The mark in ms; 0 (never looked) for anything that is not one. */
export function parsePhotographerSeen(raw: string | null | undefined): number {
  const at = /^\d{13}$/.test(raw ?? "") ? Number(raw) : 0;
  return Number.isSafeInteger(at) ? at : 0;
}

export const photographerSeenCookie = (at: number, secure: boolean) => `${PHOTOGRAPHER_SEEN_COOKIE}=${Math.floor(at)}; Path=/; Max-Age=${MAX_AGE}; SameSite=Lax${secure ? "; Secure" : ""}`;
