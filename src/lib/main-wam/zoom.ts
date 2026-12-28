/* Enlarging a picture on the screen (ZoomView): how far in (z, 1 = the whole picture fits) and how far it is moved from the middle. Pure. */

export type View = { z: number; x: number; y: number };
/** The stage (w, h) and the picture as it fits in it (iw, ih). */
export type Box = { w: number; h: number; iw: number; ih: number };
export const ZOOM_MAX = 5;

/** Zoom to `z` while the point (from the middle of the stage) stays under the finger. */
export function zoomAt(view: View, z: number, point: { x: number; y: number }): View {
  const next = Math.min(ZOOM_MAX, Math.max(1, z)), ratio = next / view.z;
  return { z: next, x: point.x - (point.x - view.x) * ratio, y: point.y - (point.y - view.y) * ratio };
}

/** The picture never leaves the stage: a side larger than the stage stops at its edge, a smaller one stays in the middle. */
export function clampPan(box: Box, view: View): View {
  const hold = (moved: number, picture: number, stage: number) => { const room = Math.max(0, (picture * view.z - stage) / 2); return Math.min(room, Math.max(-room, moved)); };
  return { z: view.z, x: hold(view.x, box.iw, box.w), y: hold(view.y, box.ih, box.h) };
}
