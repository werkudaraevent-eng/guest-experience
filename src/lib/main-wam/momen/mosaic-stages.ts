/*
 * The Mozaik in stages (owner, 29 Dec 2026: photos clear, about 2,000 of them as the goal). Pure and tested:
 *   - the three grids it grows through, so it never looks empty while the photos are still coming in;
 *   - the letters in bold (the old ones were one cell thick and vanished between real photos);
 *   - which photo sits in which cell: the letters fill first, in colour, then the background, in grey; once a grid is
 *     full the dark photos go to the letters and the light ones around them, as in any photo mosaic;
 *   - the sheets the small pictures travel in (100 to a sheet, one request each instead of one per photo).
 */

import { cellOrder, letterCells } from "./mosaic";

export type MosaicGrid = { columns: number; rows: number };

/** Each grid's letters take about as many photos as the grid before it holds, so a new stage starts with the text nearly complete. */
export const MOSAIC_STAGES: readonly MosaicGrid[] = [{ columns: 29, rows: 19 }, { columns: 40, rows: 27 }, { columns: 56, rows: 36 }];
const sizeOf = (grid: MosaicGrid) => grid.columns * grid.rows;
/** The goal: the last grid's cells. */
export const MOSAIC_GOAL = sizeOf(MOSAIC_STAGES[MOSAIC_STAGES.length - 1]);

/** The smallest grid that holds this many photos (the last one when there are more). */
export const stageFor = (photos: number): MosaicGrid => MOSAIC_STAGES.find(grid => sizeOf(grid) >= photos) ?? MOSAIC_STAGES[MOSAIC_STAGES.length - 1];

/** "WAM 2026" in the display font's heaviest weight, sampled on the cells of the two larger grids (a margin of one cell is added around). */
const DRAWN: Record<string, { letters: readonly [number, number]; rows: readonly string[] }> = {
  "40x27": { letters: [15, 26], rows: [
    "###...###...###....###.....###.....###",
    "####..####..###....####....###.....###",
    ".###..####..###...#####....####...####",
    ".###..####..###...#####....####...####",
    ".###.#####.###....######...#####.#####",
    ".###.#########...###.###...#####.#####",
    "..############...###.###...###########",
    "..#####.######...########..###########",
    "..#####.#####...#########..###.###.###",
    "..#####..####...#########..###.###.###",
    "...####..####...###....###.###..#..###",
    "...###...####..###.....###.###.....###",
    "......................................",
    "..####......####......####......#####.",
    ".#######...######...#######....#######",
    "########...#######..########..#######.",
    ".##..###..####.####..#..####..###.....",
    ".....###..###..####.....####.#######..",
    "....####..###..####.....###..########.",
    "...####...###..####....####..#########",
    "..####....###..####...####...####..###",
    ".#####....####.####..####....####..###",
    ".########.########..########..########",
    ".########..######...########..#######.",
    ".#######....####....########....####..",
  ] },
  "56x36": { letters: [22, 37], rows: [
    "#####....####.....####.....#####......####........####",
    "#####....####....#####.....#####......#####.......####",
    ".####...######...####.....######......#####......#####",
    ".####...######...####.....#######.....######.....#####",
    ".#####..######...####.....#######.....######....######",
    ".#####..######..#####....########.....#######...######",
    "..####.########.####.....####.####....#######..#######",
    "..####.########.####.....####.####....########.#######",
    "..##################....####..####....################",
    "..##################....####..#####...################",
    "...#######..#######.....###########...####.######.####",
    "...#######..#######....############...####.######.####",
    "...#######..#######....#############..####..####..####",
    "...#######..#######....#############..####..####..####",
    "....#####....#####....#####.....####..####...##...####",
    "....#####....#####....####......#####.####........####",
    ".....###......###.....####.......###...###........###.",
    "......................................................",
    "...#######.......#######......#######........########.",
    ".##########.....#########....#########......#########.",
    "############...###########..###########....##########.",
    ".###########...###########..###########...##########..",
    "..##...#####..#####..#####....##...####...#####.......",
    ".......#####..#####...#####........####...#####.##....",
    ".......#####..#####...#####.......#####..###########..",
    "......#####...#####...#####......######..############.",
    ".....#####....#####...#####.....######...#############",
    "....#####.....#####...#####....######....######..#####",
    "...#####......#####...#####...######......####...#####",
    "..##########..######.#####...##########...#####..#####",
    ".###########...###########..############..############",
    ".###########...##########...############...##########.",
    ".###########....########....############....########..",
    ".###########......#####......##########.......#####...",
  ] },
};
const DRAWN_TEXT = "WAM 2026";

/** The bold letters on a grid, one character per cell ("." outside). The event's usual text has a drawing of its own on the larger grids. */
export function boldCells(grid: MosaicGrid, text = DRAWN_TEXT): string {
  const drawn = text === DRAWN_TEXT ? DRAWN[`${grid.columns}x${grid.rows}`] : undefined;
  if (!drawn) return letterCells(grid.columns, grid.rows, text, true);
  const width = drawn.rows[0].length, half = Math.floor(drawn.rows.length / 2);
  const cells: string[] = [];
  for (let row = 0; row < grid.rows; row++) {
    for (let column = 0; column < grid.columns; column++) {
      const x = column - 1, y = row - 1;
      if (drawn.rows[y]?.[x] !== "#") cells.push(".");
      else if (y < half) cells.push(x < drawn.letters[0] ? "W" : x < drawn.letters[1] ? "A" : "M");
      else cells.push("2026"[Math.floor(x / (width / 4))]);
    }
  }
  return cells.join("");
}

/** The order the cells fill in: the letters first, then around them, each a shuffle fixed by the seed. */
export function fillOrder(grid: MosaicGrid, cells: string, seed: string): number[] {
  const order = cellOrder(grid.columns, grid.rows, seed);
  return [...order.filter(cell => cells[cell] !== "."), ...order.filter(cell => cells[cell] === ".")];
}

/** A photo of the Mozaik: its number (kept for as long as it is in) and how light it is, 0 to 255. */
export type MosaicEntry = { seq: number; lum: number };

/**
 * The cell of each photo, in the order given. While the grid is filling, a photo's number is its place in the fill order, so
 * it stays put; a number past the grid's end (numbers freed by deleted photos) takes a cell still free. A full grid is
 * arranged once by lightness: the darkest photos in the letters, the lightest around them.
 */
export function placeEntries(entries: readonly MosaicEntry[], grid: MosaicGrid, cells: string, seed: string): (number | null)[] {
  const order = fillOrder(grid, cells, seed);
  if (entries.length >= order.length) {
    const byLight = entries.map((entry, index) => ({ entry, index })).sort((a, b) => a.entry.seq - b.entry.seq).slice(0, order.length)
      .sort((a, b) => a.entry.lum - b.entry.lum || a.entry.seq - b.entry.seq);
    const out: (number | null)[] = entries.map(() => null);
    byLight.forEach(({ index }, place) => { out[index] = order[place]; });
    return out;
  }
  const taken = new Set(entries.filter(entry => entry.seq < order.length).map(entry => entry.seq));
  const free = order.map((_, place) => place).filter(place => !taken.has(place));
  let next = 0;
  return entries.map(entry => order[entry.seq < order.length ? entry.seq : free[next++]] ?? null);
}

/** One sheet: 10 × 10 small pictures of 64 px, in the order of the photos' numbers. */
export const SHEET_SIDE = 10, SHEET_TILES = SHEET_SIDE * SHEET_SIDE, SHEET_TILE_PX = 64;
export const SHEET_COUNT = Math.ceil(MOSAIC_GOAL / SHEET_TILES);
export const sheetOf = (seq: number) => Math.floor(seq / SHEET_TILES);
/** Where a photo's picture starts on its sheet, in px. */
export const sheetSpot = (seq: number) => ({ x: (seq % SHEET_SIDE) * SHEET_TILE_PX, y: Math.floor((seq % SHEET_TILES) / SHEET_SIDE) * SHEET_TILE_PX });
