import { describe, expect, it } from "vitest";
import { boldCells, cellsInView, fillOrder, lightFor, lightLeft, maxZoom, MOSAIC_GOAL, MOSAIC_STAGES, placeEntries, SHEET_COUNT, SHEET_TILES, sharpnessFor, sheetOf, sheetSpot, stageFor, zoomStep } from "./mosaic-stages";

const letters = (cells: string) => cells.replace(/\./g, "").length;
const entries = (count: number, lum = (seq: number) => (seq * 37) % 256) => Array.from({ length: count }, (_, seq) => ({ seq, lum: lum(seq) }));

describe("the Mozaik's stages", () => {
  it("grow with the photos up to the goal, and stay on the last grid after it", () => {
    expect(MOSAIC_STAGES.map(grid => grid.columns * grid.rows)).toEqual([551, 1080, 2016]);
    expect(MOSAIC_GOAL).toBe(2016);
    expect([0, 551, 552, 1080, 1081, 2016, 5000].map(count => stageFor(count).columns)).toEqual([29, 29, 40, 40, 56, 56, 56]);
  });

  it("write WAM 2026 with a margin all round on every grid", () => {
    for (const grid of MOSAIC_STAGES) {
      const cells = boldCells(grid);
      expect(cells).toHaveLength(grid.columns * grid.rows);
      expect(new Set(cells)).toEqual(new Set([".", "W", "A", "M", "2", "0", "6"]));
      const rows = Array.from({ length: grid.rows }, (_, row) => cells.slice(row * grid.columns, (row + 1) * grid.columns));
      expect(rows[0] + rows.at(-1)).toMatch(/^\.+$/);
      expect(rows.every(row => row[0] === "." && row.at(-1) === ".")).toBe(true);
    }
  });

  it("start each new stage with the letters nearly complete: the photos of the full stage before fill over 90% of them", () => {
    for (let stage = 1; stage < MOSAIC_STAGES.length; stage++) {
      const before = MOSAIC_STAGES[stage - 1], need = letters(boldCells(MOSAIC_STAGES[stage]));
      expect((before.columns * before.rows) / need).toBeGreaterThan(0.9);
    }
  });

  it("write any other event name too", () => {
    expect(new Set(boldCells(MOSAIC_STAGES[2], "WAM 2027").replace(/\./g, ""))).toEqual(new Set(["W", "A", "M", "2", "0", "7"]));
  });
});

describe("where a photo sits", () => {
  const grid = MOSAIC_STAGES[0], cells = boldCells(grid), need = letters(cells);

  it("fills the letters first, then the cells around them", () => {
    const order = fillOrder(grid, cells, "WAM 2026");
    expect(new Set(order).size).toBe(551);
    expect(order.slice(0, need).every(cell => cells[cell] !== ".")).toBe(true);
    expect(order.slice(need).every(cell => cells[cell] === ".")).toBe(true);
  });

  it("keeps a photo in its cell while others come and go", () => {
    const some = entries(100), first = placeEntries(some, grid, cells, "WAM 2026");
    expect(placeEntries(entries(need), grid, cells, "WAM 2026").slice(0, 100)).toEqual(first);
    const without = some.filter(entry => entry.seq !== 40);
    expect(placeEntries(without, grid, cells, "WAM 2026")).toEqual(first.filter((_, index) => index !== 40));
  });

  it("moves only a few photos when one more comes in after the letters are full", () => {
    for (const count of [need, 400, 500]) {
      const before = placeEntries(entries(count), grid, cells, "WAM 2026"), after = placeEntries(entries(count + 1), grid, cells, "WAM 2026");
      expect(before.filter((cell, index) => cell !== after[index]).length).toBeLessThan(12);
    }
  });

  it("makes the letters of the darkest photos as soon as there are more than the letters hold", () => {
    const all = entries(400), placed = placeEntries(all, grid, cells, "WAM 2026");
    expect(new Set(placed).size).toBe(400);
    const lums = (letter: boolean) => all.filter((_, index) => (cells[placed[index]!] !== ".") === letter).map(entry => entry.lum);
    expect(lums(true)).toHaveLength(need);
    expect(Math.max(...lums(true))).toBeLessThanOrEqual(Math.min(...lums(false)));
  });

  it("gives a photo whose number is past the grid a free cell, never one twice", () => {
    const some = [...entries(20), { seq: 900, lum: 10 }, { seq: 1500, lum: 10 }];
    const placed = placeEntries(some, grid, cells, "WAM 2026");
    expect(new Set(placed).size).toBe(22);
    expect(placed).not.toContain(null);
  });

  it("arranges a full grid by lightness: every photo in the letters is darker than those around them", () => {
    const all = entries(551), placed = placeEntries(all, grid, cells, "WAM 2026");
    expect(new Set(placed).size).toBe(551);
    const inside = all.filter((_, index) => cells[placed[index]!] !== ".").map(entry => entry.lum);
    const outside = all.filter((_, index) => cells[placed[index]!] === ".").map(entry => entry.lum);
    expect(inside).toHaveLength(need);
    expect(Math.max(...inside)).toBeLessThanOrEqual(Math.min(...outside));
  });

  it("helps the text with a little light only: none for a photo that fits, never more than the cap, gone once zoomed in", () => {
    expect([lightFor(true, 30), lightFor(false, 230)]).toEqual([0, 0]);
    expect([lightFor(true, 200), lightFor(false, 20)]).toEqual([0.25, 0.4]);
    expect(lightFor(true, 60)).toBeCloseTo(1 - 55 / 60);
    expect([lightLeft(6), lightLeft(32), lightLeft(60)]).toEqual([1, 0.5, 0]);
  });

  it("zooms by halves and doubles between the whole and about one photo", () => {
    expect(maxZoom(56)).toBe(35);
    expect([1, 2, 16, 32].map(zoom => zoomStep(zoom, 1, 35))).toEqual([2, 4, 35, 35]);
    expect([35, 4, 2].map(zoom => zoomStep(zoom, -1, 35))).toEqual([17.5, 2, 1]);
  });

  it("asks for a sharp copy only when few enough photos are on the screen", () => {
    expect(sharpnessFor(6, 3, 2016)).toBe("lembar");
    expect(sharpnessFor(40, 3, 60)).toBe("kecil");
    expect(sharpnessFor(90, 1, 250)).toBe("lembar");
    expect(sharpnessFor(210, 3, 4)).toBe("besar");
    expect(cellsInView({ left: 100, top: 0, width: 50, height: 30 }, { left: 0, top: 0, pitch: 10 }, 56, 36)).toEqual({ fromColumn: 10, toColumn: 15, fromRow: 0, toRow: 3 });
    expect(cellsInView({ left: 0, top: 0, width: 9999, height: 9999 }, { left: 2, top: 2, pitch: 10 }, 56, 36)).toEqual({ fromColumn: 0, toColumn: 55, fromRow: 0, toRow: 35 });
  });

  it("finds its picture on the sheets", () => {
    expect(SHEET_COUNT * SHEET_TILES).toBeGreaterThanOrEqual(MOSAIC_GOAL);
    expect([sheetOf(0), sheetOf(99), sheetOf(100), sheetOf(2015)]).toEqual([0, 0, 1, 20]);
    expect(sheetSpot(123)).toEqual({ x: 192, y: 128 });
  });
});
