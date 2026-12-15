import { RADIUS_M, type LocalPoint } from "./geo";

/*
 * The map's viewport (KONTRAK 47): which part of the 3 km circle is on screen. Pure, so dragging, pinching and the
 * limits can be tested without a browser. The view is the local point at the middle of the map (metres east and south
 * of the centre) and a zoom: 1 shows the whole circle, 5 shows a fifth of it. The map can never leave the circle.
 */

/** Zoom steps of the + and - buttons and of a double tap; a pinch and the wheel go in between. */
export const ZOOM_LEVELS = [1, 2.5, 5] as const;
export const MIN_ZOOM = 1;
export const MAX_ZOOM = 5;
/** The circle fills the smaller side with a 4 % margin at zoom 1. */
const MARGIN = 1.04;
/** How far a drag may stretch past the edge, in px, before it holds (the rubber band). */
const STRETCH_PX = 60;

export type MapView = { cx: number; cy: number; z: number };
export type MapSize = { w: number; h: number };
export type ScreenPoint = { x: number; y: number };

export const clampNumber = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
export const clampZoom = (z: number) => clampNumber(z, MIN_ZOOM, MAX_ZOOM);

/** Pixels per metre at zoom 1. */
export const baseScale = (size: MapSize) => Math.min(size.w, size.h) / (2 * RADIUS_M * MARGIN);
/** Pixels per metre at zoom `z`. */
export const scaleAt = (size: MapSize, z: number) => baseScale(size) * z;

/** How far from the centre the view's middle may be at zoom `z`: what keeps the screen's short side inside the circle. */
export function limitAt(size: MapSize, z: number): number {
  const half = Math.min(size.w, size.h) / (2 * scaleAt(size, z));
  return Math.max(0, RADIUS_M - half);
}

/** The view pulled back inside the circle; `over` is how far (metres) it was outside. */
export function clampView(size: MapSize, view: MapView): MapView & { over: number } {
  const z = clampZoom(view.z), limit = limitAt(size, z), distance = Math.hypot(view.cx, view.cy);
  if (distance <= limit) return { cx: view.cx, cy: view.cy, z, over: 0 };
  const factor = limit / distance;
  return { cx: view.cx * factor, cy: view.cy * factor, z, over: distance - limit };
}

/** While dragging: past the edge the map follows with less and less of the finger's movement, up to STRETCH_PX. */
export function rubberBand(size: MapSize, want: MapView): MapView {
  const clamped = clampView(size, want);
  if (!clamped.over) return { cx: clamped.cx, cy: clamped.cy, z: clamped.z };
  const k = scaleAt(size, clamped.z), px = clamped.over * k;
  const extra = (STRETCH_PX * (1 - Math.exp(-px / STRETCH_PX))) / k;
  const dx = want.cx - clamped.cx, dy = want.cy - clamped.cy, length = Math.hypot(dx, dy) || 1;
  return { cx: clamped.cx + (dx / length) * extra, cy: clamped.cy + (dy / length) * extra, z: clamped.z };
}

/** A local point on the screen (px from the map's top left). */
export function toScreen(size: MapSize, view: MapView, point: LocalPoint): ScreenPoint {
  const k = scaleAt(size, view.z);
  return { x: size.w / 2 + (point.x - view.cx) * k, y: size.h / 2 + (point.y - view.cy) * k };
}

/** A screen point as a local point. */
export function toWorld(size: MapSize, view: MapView, screen: ScreenPoint): LocalPoint {
  const k = scaleAt(size, view.z);
  return { x: view.cx + (screen.x - size.w / 2) / k, y: view.cy + (screen.y - size.h / 2) / k };
}

/** Zoom to `z` so that the point under `anchor` (px) stays under it: a pinch, the wheel, a double tap. Not clamped to the circle. */
export function zoomAround(size: MapSize, view: MapView, anchor: ScreenPoint, z: number): MapView {
  const next = clampZoom(z), world = toWorld(size, view, anchor), k = scaleAt(size, next);
  return { cx: world.x - (anchor.x - size.w / 2) / k, cy: world.y - (anchor.y - size.h / 2) / k, z: next };
}

/** The next zoom level up (+1) or down (-1) from `z`, from ZOOM_LEVELS: it stays where it is at the end. */
export function stepZoom(z: number, direction: 1 | -1): number {
  if (direction > 0) return ZOOM_LEVELS.find(level => level > z * 1.05) ?? MAX_ZOOM;
  return [...ZOOM_LEVELS].reverse().find(level => level < z / 1.05) ?? MIN_ZOOM;
}

/**
 * A view looking at `point` with the point above the middle: a place sheet covers the lower part of the map, so the
 * point sits `lift` of the height above the middle (default a fifth), then the view is held inside the circle.
 */
export function focusOn(size: MapSize, point: LocalPoint, z: number, lift = 0.2): MapView {
  const next = clampZoom(z), k = scaleAt(size, next);
  return clampView(size, { cx: point.x, cy: point.y + (size.h * lift) / k, z: next });
}

/** The ruler at the map's corner: a round length (10 m to 2 km) and how wide it draws. */
const RULER = [10, 20, 50, 100, 200, 500, 1000, 2000] as const;
export function ruler(size: MapSize, z: number, targetPx = 64): { meters: number; px: number } {
  const k = scaleAt(size, z), want = targetPx / k;
  const meters = RULER.reduce((best, value) => (Math.abs(value - want) < Math.abs(best - want) ? value : best));
  return { meters, px: meters * k };
}

/** Road lines grow a little as the map zooms in: the factor of their width. */
export const strokeFactor = (z: number) => 0.7 + 0.25 * Math.log2(Math.max(1, z));
/** Zoomed out with many places, they are small dots; zoomed in they are icons. */
export const smallDots = (z: number, pins: number) => z < 1.7 && pins > 24;
/** From this zoom the buildings and the smaller road names appear. */
export const detailed = (z: number) => z >= 1.7;
