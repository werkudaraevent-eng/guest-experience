/*
 * Zoom and flash of the live viewfinder, the arithmetic (owner, 30 Dec 2026). A zoom is a factor: 1 is the camera as it opens.
 * The camera's own zoom (the lens, sharp) is used as far as it reaches; what is left is cut from the middle of the picture, so
 * a phone whose browser offers no zoom has one too.
 */

/** What the camera itself reaches, as factors, and the browser's number for factor 1 (some phones count 100 to 400). */
export type LensZoom = { least: number; most: number; base: number };

/** Every phone zooms this far, with or without a lens of its own. */
export const ZOOM_AT_LEAST_TO = 3;
/** Past this a photo from a browser is only blur. */
export const ZOOM_MAX = 8;

export function lensZoom(capability: unknown): LensZoom | null {
  const { min, max } = (capability ?? {}) as { min?: unknown; max?: unknown };
  if (typeof min !== "number" || typeof max !== "number" || !Number.isFinite(min) || !Number.isFinite(max) || min <= 0 || max <= min) return null;
  const base = min <= 1 && max >= 1 ? 1 : min;
  return { least: min / base, most: max / base, base };
}

/** `torch` in a track's capabilities: a boolean, or a list of the values it takes. */
export const hasTorch = (capability: unknown): boolean => capability === true || (Array.isArray(capability) && capability.includes(true));

export function zoomLimits(lens: LensZoom | null): { min: number; max: number } {
  return { min: Math.min(1, lens?.least ?? 1), max: Math.min(ZOOM_MAX, Math.max(ZOOM_AT_LEAST_TO, lens?.most ?? 1)) };
}
export function clampZoom(zoom: number, lens: LensZoom | null): number {
  const { min, max } = zoomLimits(lens);
  return Math.min(max, Math.max(min, Number.isFinite(zoom) ? zoom : 1));
}
/** The part of a zoom the lens takes. */
export const lensPart = (zoom: number, lens: LensZoom | null): number => (lens ? Math.min(lens.most, Math.max(lens.least, zoom)) : 1);
/** The part left to cut from the picture, given what the lens shows now (never less than the whole picture). */
export const cutPart = (zoom: number, lensNow: number): number => Math.max(1, zoom / lensNow);

/** The buttons: the wide lens when there is one, 1×, 2×, and 3× or, where the lens reaches it, 5×. */
export function zoomStops(lens: LensZoom | null): number[] {
  const { min } = zoomLimits(lens);
  return [...(min <= 0.9 ? [min] : []), 1, 2, lens && lens.most >= 5 ? 5 : 3];
}
/** The button a zoom belongs to: the last one it has reached. */
export function stopOf(zoom: number, stops: readonly number[]): number {
  return stops.reduce((found, stop, index) => (zoom >= stop - 0.05 ? index : found), 0);
}
/** "1,6×" (id), "1.6×" (en); whole numbers without a decimal. */
export function zoomLabel(zoom: number, lang: "id" | "en"): string {
  return `${zoom.toLocaleString(lang === "en" ? "en-US" : "id-ID", { maximumFractionDigits: 1 })}×`;
}
