/*
 * A TV standing upright whose picture still comes landscape (11 Dec 2026): /portrait shows one of our own screens (the
 * Wishing Wall, the TV board) turned a quarter, so it reads upright. Pure, so the rules are tested.
 */

/** Only our own screens may be shown turned: a path on this site under /up/ or /tv/, never another site. */
export function portraitSource(src: string | null | undefined): string | null {
  if (!src || !src.startsWith("/") || src.startsWith("//") || src.includes("\\")) return null;
  const path = src.split(/[?#]/)[0];
  if (!/^\/(up|tv|screen)\/[A-Za-z0-9/_-]+$/.test(path) || path.includes("..")) return null;
  return src;
}

/** Which way to turn: 90 (clockwise, the default) or 270 (counter-clockwise). */
export function portraitTurn(value: string | null | undefined): 90 | 270 {
  return value === "270" ? 270 : 90;
}

/** The address of a screen shown upright. */
export const portraitPath = (src: string, turn: 90 | 270 = 90) => `/portrait?src=${encodeURIComponent(src)}${turn === 270 ? "&rotate=270" : ""}`;
