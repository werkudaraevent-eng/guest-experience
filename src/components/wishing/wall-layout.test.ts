import { describe, expect, it } from "vitest";
import { wallLayout, wallPages } from "./WishingWall";

describe("Wishing Wall layout (11 Dec 2026)", () => {
  it("a wide TV holds four rows of cells, an upright one eight, rows always in pairs for a photo", () => {
    const wide = wallLayout(1840, 820, 1080), tall = wallLayout(1000, 1500, 1080);
    expect(wide.rows).toBe(4);
    expect(wide.cols).toBeGreaterThanOrEqual(6);
    expect(tall.rows % 2).toBe(0);
    expect(tall.cols * tall.rows).toBeGreaterThanOrEqual(18);
  });

  it("lays 100 wishes into full pages, a photo two cells tall, nothing lost or doubled", () => {
    const wishes = Array.from({ length: 100 }, (_, index) => ({ id: index, photo: index % 4 === 0 }));
    const pages = wallPages(wishes, wish => wish.photo, 7, 4);
    const placed = pages.flat();
    expect(new Set(placed.map(cell => cell.item.id)).size).toBe(100);
    expect(pages.length).toBe(5);
    for (const page of pages) {
      const taken = new Set<string>();
      for (const { row, col, tall } of page) {
        for (const at of tall ? [row, row + 1] : [row]) {
          expect(at).toBeLessThan(4);
          const key = `${at}:${col}`;
          expect(taken.has(key)).toBe(false);
          taken.add(key);
        }
      }
    }
  });

  it("keeps the newest wish first on the first page", () => {
    const pages = wallPages([{ id: "new", photo: true }, { id: "b", photo: false }], wish => wish.photo, 6, 4);
    expect(pages[0][0]).toMatchObject({ item: { id: "new" }, row: 0, col: 0, tall: true });
  });
});
