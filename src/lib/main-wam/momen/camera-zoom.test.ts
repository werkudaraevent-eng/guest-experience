import { describe, expect, it } from "vitest";
import { clampZoom, cutPart, hasTorch, lensPart, lensZoom, stopOf, zoomLabel, zoomLimits, zoomStops } from "./camera-zoom";

describe("the camera's zoom", () => {
  it("a phone without one zooms to 3×, all of it cut from the picture", () => {
    for (const none of [undefined, {}, { min: 1, max: 1 }, { min: 0, max: 4 }]) expect(lensZoom(none)).toBeNull();
    expect(zoomLimits(null)).toEqual({ min: 1, max: 3 });
    expect([lensPart(2, null), cutPart(2, 1)]).toEqual([1, 2]);
    expect(zoomStops(null)).toEqual([1, 2, 3]);
  });
  it("the lens goes first and the cut takes the rest", () => {
    const lens = lensZoom({ min: 1, max: 2 });
    expect([lensPart(3, lens), cutPart(3, 2)]).toEqual([2, 1.5]);
    // The lens has not moved yet: the cut covers it meanwhile; still further in than asked: the whole picture.
    expect([cutPart(2, 1), cutPart(1, 2)]).toEqual([2, 1]);
  });
  it("a wide lens, a long one, and a phone that counts from 100", () => {
    expect(zoomStops(lensZoom({ min: 0.5, max: 10 }))).toEqual([0.5, 1, 2, 5]);
    expect(zoomLimits(lensZoom({ min: 0.5, max: 10 }))).toEqual({ min: 0.5, max: 8 });
    expect(lensZoom({ min: 100, max: 400 })).toEqual({ least: 1, most: 4, base: 100 });
  });
  it("stays within the limits and names the button it belongs to", () => {
    expect([clampZoom(9, null), clampZoom(0.2, null), clampZoom(NaN, null)]).toEqual([3, 1, 1]);
    expect([1, 1.6, 1.97, 2.8, 3].map(zoom => stopOf(zoom, [1, 2, 3]))).toEqual([0, 0, 1, 1, 2]);
    expect([zoomLabel(1.62, "id"), zoomLabel(1.62, "en"), zoomLabel(2, "id")]).toEqual(["1,6×", "1.6×", "2×"]);
  });
  it("the torch, as a boolean or a list", () => {
    expect([true, [false, true], false, [false], undefined].map(hasTorch)).toEqual([true, true, false, false, false]);
  });
});
