import { describe, expect, it } from "vitest";
import { shuffleBoard } from "./board";
import { peeksFor } from "./peeks";

const GRIDS = [2, 3, 4, 5, 6, 7, 8];

describe("shuffleBoard", () => {
  it.each(GRIDS)("%i × %i holds every piece once, and none starts in its own place", grid => {
    const board = shuffleBoard(grid);
    expect([...board].sort((a, b) => a - b)).toEqual(Array.from({ length: grid * grid }, (_, i) => i));
    expect(board.filter((piece, place) => piece === place)).toEqual([]);
  });

  it.each(GRIDS)("%i × %i never shows a whole row of the photo intact", grid => {
    const board = shuffleBoard(grid);
    const intact = Array.from({ length: grid }, (_, row) => board.slice(row * grid, row * grid + grid))
      .filter(row => row[0] % grid === 0 && row.every((piece, i) => piece === row[0] + i));
    expect(intact).toEqual([]);
  });
});

describe("peeksFor", () => {
  it("gives one look on 2 × 2 and 3 × 3, and two from 4 × 4", () => expect([2, 3, 4, 5, 6].map(peeksFor)).toEqual([1, 1, 2, 2, 2]));
});
