import { describe, expect, it } from "vitest";
import { SHIRT_CHART, isMeasure, nearestShirtSize, shirtShape, shirtSizeOf } from "./shirt-size";

describe("SHIRT_CHART", () => {
  it("lists seven sizes and every measure only grows", () => {
    expect(SHIRT_CHART.map(row => row.size)).toEqual(["XS", "S", "M", "L", "XL", "XXL", "XXXL"]);
    for (let i = 1; i < SHIRT_CHART.length; i += 1) {
      expect(SHIRT_CHART[i].panjang).toBeGreaterThan(SHIRT_CHART[i - 1].panjang);
      expect(SHIRT_CHART[i].lebar).toBeGreaterThan(SHIRT_CHART[i - 1].lebar);
      expect(SHIRT_CHART[i].lengan).toBeGreaterThan(SHIRT_CHART[i - 1].lengan);
    }
  });

  it("finds a size by name and nothing for an unknown one", () => {
    expect(shirtSizeOf("M")).toEqual({ size: "M", panjang: 72, lebar: 51, lengan: 21 });
    expect(shirtSizeOf("XXXS")).toBeNull();
    expect(shirtSizeOf(null)).toBeNull();
  });
});

describe("nearestShirtSize", () => {
  it("picks by width, and says how far off it is", () => {
    expect(nearestShirtSize({ lebar: 51 })).toMatchObject({ size: { size: "M" }, gapLebar: 0, gapPanjang: null });
    expect(nearestShirtSize({ lebar: 55 })).toMatchObject({ size: { size: "XL" }, gapLebar: 1 });
    expect(nearestShirtSize({ lebar: 40 })?.size.size).toBe("XS");
    expect(nearestShirtSize({ lebar: 70 })?.size.size).toBe("XXXL");
  });

  it("lets the length break a close call", () => {
    // 52.5 is as far from M (51) as from L (54); a long shirt leans to L, a short one to M.
    expect(nearestShirtSize({ lebar: 52.5, panjang: 74 })?.size.size).toBe("L");
    expect(nearestShirtSize({ lebar: 52.5, panjang: 72 })?.size.size).toBe("M");
  });

  it("gives a tie to the larger size", () => {
    expect(nearestShirtSize({ lebar: 52.5 })?.size.size).toBe("L");
  });

  it("answers nothing for a width nobody has", () => {
    expect(nearestShirtSize({ lebar: Number.NaN })).toBeNull();
    expect(nearestShirtSize({ lebar: 12 })).toBeNull();
    expect(nearestShirtSize({ lebar: 140 })).toBeNull();
    expect(isMeasure(30)).toBe(true);
    expect(isMeasure(91)).toBe(false);
  });
});

describe("shirtShape", () => {
  it("draws a bigger size as a bigger shirt, with its numbers", () => {
    const small = shirtShape(shirtSizeOf("XS"));
    const large = shirtShape(shirtSizeOf("XXXL"));
    expect(small.outline).not.toBe(large.outline);
    expect(small.dimensions.map(dim => dim.label)).toEqual(["Panjang 67", "Lebar 47", "Lengan 19"]);
    expect(large.dimensions.map(dim => dim.label)).toEqual(["Panjang 80", "Lebar 60", "Lengan 29"]);
  });

  it("keeps every size inside the picture", () => {
    for (const row of SHIRT_CHART) {
      const shape = shirtShape(row);
      const numbers = shape.outline.match(/-?\d+(\.\d+)?/g)?.map(Number) ?? [];
      for (let i = 0; i < numbers.length; i += 2) {
        expect(numbers[i]).toBeGreaterThanOrEqual(0);
        expect(numbers[i]).toBeLessThanOrEqual(shape.width);
        expect(numbers[i + 1]).toBeGreaterThanOrEqual(0);
        expect(numbers[i + 1]).toBeLessThanOrEqual(shape.height);
      }
    }
  });

  it("with no size names the measures and shows no numbers", () => {
    expect(shirtShape(null).dimensions.map(dim => dim.label)).toEqual(["Panjang", "Lebar", "Lengan"]);
  });
});
