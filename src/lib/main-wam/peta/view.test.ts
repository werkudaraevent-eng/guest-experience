import { describe, expect, it } from "vitest";
import { RADIUS_M } from "./geo";
import { clampView, detailed, focusOn, limitAt, MAX_ZOOM, MIN_ZOOM, rubberBand, ruler, scaleAt, smallDots, stepZoom, toScreen, toWorld, zoomAround } from "./view";

const size = { w: 390, h: 600 };

describe("the map never leaves the 3 km circle", () => {
  it("cannot be dragged at all when it shows the whole circle, and less so as it zooms in", () => {
    expect(limitAt(size, 1)).toBe(0);
    expect(limitAt(size, 2.5)).toBeCloseTo(1752, 0);
    expect(limitAt(size, 5)).toBeCloseTo(2376, 0);
  });
  it("leaves a view inside the circle as it is", () => {
    expect(clampView(size, { cx: 500, cy: -400, z: 5 })).toEqual({ cx: 500, cy: -400, z: 5, over: 0 });
  });
  it("pulls a view back to the edge, in the same direction", () => {
    const clamped = clampView(size, { cx: 5000, cy: 0, z: 5 });
    expect(clamped.cx).toBeCloseTo(2376, 0);
    expect(clamped.cy).toBe(0);
    expect(clamped.over).toBeCloseTo(2624, 0);
    const diagonal = clampView(size, { cx: 4000, cy: 4000, z: 5 });
    expect(Math.hypot(diagonal.cx, diagonal.cy)).toBeCloseTo(2376, 0);
    expect(diagonal.cx).toBeCloseTo(diagonal.cy, 6);
  });
  it("keeps the zoom between 1 and 5", () => {
    expect(clampView(size, { cx: 0, cy: 0, z: 9 }).z).toBe(MAX_ZOOM);
    expect(clampView(size, { cx: 0, cy: 0, z: 0.2 }).z).toBe(MIN_ZOOM);
  });
  it("stretches a little past the edge while dragging, never more than 60 px", () => {
    const k = scaleAt(size, 5);
    const stretched = rubberBand(size, { cx: 5000, cy: 0, z: 5 });
    expect(stretched.cx).toBeGreaterThan(2376);
    expect(stretched.cx).toBeLessThanOrEqual(2376 + 60 / k + 0.001);
    expect(rubberBand(size, { cx: 100, cy: 0, z: 5 })).toEqual({ cx: 100, cy: 0, z: 5 });
  });
});

describe("zoom", () => {
  it("steps through 1, 2.5 and 5 and stays at the ends", () => {
    expect(stepZoom(1, 1)).toBe(2.5);
    expect(stepZoom(2.5, 1)).toBe(5);
    expect(stepZoom(5, 1)).toBe(5);
    expect(stepZoom(5, -1)).toBe(2.5);
    expect(stepZoom(2.5, -1)).toBe(1);
    expect(stepZoom(1, -1)).toBe(1);
    expect(stepZoom(1.8, 1)).toBe(2.5);
  });
  it("keeps the point under the finger where it is", () => {
    const view = { cx: 200, cy: -300, z: 2.5 };
    const anchor = { x: 100, y: 450 };
    const before = toWorld(size, view, anchor);
    const zoomed = zoomAround(size, view, anchor, 5);
    const after = toWorld(size, zoomed, anchor);
    expect(after.x).toBeCloseTo(before.x, 6);
    expect(after.y).toBeCloseTo(before.y, 6);
  });
  it("converts between the screen and metres both ways", () => {
    const view = { cx: 120, cy: 80, z: 2.5 };
    const point = { x: -300, y: 410 };
    const back = toWorld(size, view, toScreen(size, view, point));
    expect(back.x).toBeCloseTo(point.x, 6);
    expect(back.y).toBeCloseTo(point.y, 6);
  });
  it("shows icons from 1.7 and small dots only zoomed out with many places", () => {
    expect(smallDots(1, 78)).toBe(true);
    expect(smallDots(2.5, 78)).toBe(false);
    expect(smallDots(1, 10)).toBe(false);
    expect(detailed(1)).toBe(false);
    expect(detailed(2.5)).toBe(true);
  });
});

describe("looking at a place and the scale bar", () => {
  it("puts the place above the middle, where the sheet does not cover it", () => {
    const view = focusOn(size, { x: 100, y: 100 }, 2.5);
    const screen = toScreen(size, view, { x: 100, y: 100 });
    expect(screen.y).toBeCloseTo(size.h * 0.3, 0);
    expect(screen.x).toBeCloseTo(size.w / 2, 0);
  });
  it("holds a place at the edge of the circle inside the circle", () => {
    const view = focusOn(size, { x: RADIUS_M - 10, y: 0 }, 5);
    expect(Math.hypot(view.cx, view.cy)).toBeLessThanOrEqual(limitAt(size, 5) + 0.001);
  });
  it("draws a round length of about 64 px", () => {
    expect(ruler(size, 1).meters).toBe(1000);
    expect(ruler(size, 5).meters).toBe(200);
    expect(ruler(size, 5).px).toBeCloseTo(62.5, 1);
  });
});
