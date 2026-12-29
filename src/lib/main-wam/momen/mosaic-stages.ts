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

const sharedFactor = (a: number, b: number): number => (b ? sharedFactor(b, a % b) : a);

/**
 * The cell of each photo, in the order given (null: no room). As a photo mosaic is made: the darkest photos make the letters,
 * the lighter ones the ground around them, so the text comes out of the photos' own colours (owner, 29 Dec 2026). The letters
 * fill first; while they are not full every photo is in them. Within the letters and within the ground a photo keeps the
 * place its number gives it, so a new photo moves only a few others (those whose side changes, and who takes their place).
 */
export function placeEntries(entries: readonly MosaicEntry[], grid: MosaicGrid, cells: string, seed: string): (number | null)[] {
  const order = fillOrder(grid, cells, seed);
  const letters = order.filter(cell => cells[cell] !== "."), ground = order.filter(cell => cells[cell] === ".");
  const out: (number | null)[] = entries.map(() => null);
  const darkFirst = entries.map((entry, index) => ({ ...entry, index })).sort((a, b) => a.lum - b.lum || a.seq - b.seq);
  const seat = (group: typeof darkFirst, places: number[]) => {
    const taken = new Set<number>();
    for (const { seq, index } of group.sort((a, b) => a.seq - b.seq)) {
      if (taken.size >= places.length) return;
      let place = seq % places.length;
      // Taken by an earlier photo: on in strides of its own (not one by one, or a photo that leaves pulls a long row along).
      if (taken.has(place)) {
        let stride = 1 + ((Math.imul(seq + 1, 2654435761) >>> 0) % places.length);
        while (sharedFactor(stride, places.length) !== 1) stride++;
        while (taken.has(place)) place = (place + stride) % places.length;
      }
      taken.add(place);
      out[index] = places[place];
    }
  };
  seat(darkFirst.slice(0, letters.length), letters);
  seat(darkFirst.slice(letters.length), ground);
  return out;
}

/** The little light that helps the text along: at most this much shade on a photo in the letters, and this much light on one around them. */
export const LIGHT = { shade: 0.25, glow: 0.4 } as const;
/** Lightness (0 to 255) a photo in the letters should be under, and one around them over; a photo that is gets no help at all. */
const DARK_ENOUGH = 55, LIGHT_ENOUGH = 205;
/** How much shade (in the letters) or light (around them) a photo gets, 0 to 1. */
export function lightFor(letter: boolean, lum: number): number {
  if (letter) return lum <= DARK_ENOUGH ? 0 : Math.min(LIGHT.shade, 1 - DARK_ENOUGH / lum);
  return lum >= LIGHT_ENOUGH ? 0 : Math.min(LIGHT.glow, (LIGHT_ENOUGH - lum) / (255 - lum));
}

/** One sheet: 10 × 10 small pictures of 64 px, in the order of the photos' numbers. */
export const SHEET_SIDE = 10, SHEET_TILES = SHEET_SIDE * SHEET_SIDE, SHEET_TILE_PX = 64;
export const SHEET_COUNT = Math.ceil(MOSAIC_GOAL / SHEET_TILES);
export const sheetOf = (seq: number) => Math.floor(seq / SHEET_TILES);
/** Where a photo's picture starts on its sheet, in px. */
export const sheetSpot = (seq: number) => ({ x: (seq % SHEET_SIDE) * SHEET_TILE_PX, y: Math.floor((seq % SHEET_TILES) / SHEET_SIDE) * SHEET_TILE_PX });

/* ── Zoom ─────────────────────────────────────────────────────────────────────────────────────── */

/** The farthest zoom: about one and a half photos across, so one nearly fills the canvas. */
export const maxZoom = (columns: number) => Math.max(3, columns / 1.6);
/** The next step of the zoom buttons: twice as near or as far, never past the ends (a step that lands close to an end goes to it). */
export function zoomStep(zoom: number, direction: 1 | -1, most: number): number {
  const next = direction > 0 ? zoom * 2 : zoom / 2;
  return next < 1.4 ? 1 : next > most / 1.4 ? most : next;
}

/** Which picture a cell of `side` css px needs: its place on the sheet, a small copy, or a large one. */
export type Sharpness = "lembar" | "kecil" | "besar";
/** Photos on the screen at once for which small and large copies are fetched: more would be a heavy download for cells still small. */
export const SHARP_LIMIT = { kecil: 70, besar: 12 } as const;
export function sharpnessFor(side: number, ratio: number, visible: number): Sharpness {
  if (side * ratio > 560 && visible <= SHARP_LIMIT.besar) return "besar";
  return side * ratio > SHEET_TILE_PX * 1.25 && visible <= SHARP_LIMIT.kecil ? "kecil" : "lembar";
}
/** How much of that light is used: all of it (1) while the text must read, none (0) once the photos themselves are looked at. */
export const lightLeft = (side: number) => Math.min(1, Math.max(0, (44 - side) / 24));

/** The cells in view: first and last column and row (inclusive). */
export function cellsInView(view: { left: number; top: number; width: number; height: number }, grid: { left: number; top: number; pitch: number }, columns: number, rows: number) {
  const within = (value: number, count: number) => Math.min(count - 1, Math.max(0, Math.floor(value)));
  return {
    fromColumn: within((view.left - grid.left) / grid.pitch, columns), toColumn: within((view.left + view.width - grid.left) / grid.pitch, columns),
    fromRow: within((view.top - grid.top) / grid.pitch, rows), toRow: within((view.top + view.height - grid.top) / grid.pitch, rows),
  };
}
