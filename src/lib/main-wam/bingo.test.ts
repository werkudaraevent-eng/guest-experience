import { describe, expect, it } from "vitest";
import { BINGO_FULL_MARK, BINGO_LINES, bingoMarks, bingoNews, bingoTotal, type BingoCellStatus } from "./bingo";

const board = (sah: number[], other: BingoCellStatus = "kosong") =>
  Array.from({ length: 16 }, (_, i) => ({ row: Math.floor(i / 4), col: i % 4, points: 100, status: (sah.includes(i) ? "sah" : other) as BingoCellStatus }));
const all = Array.from({ length: 16 }, (_, i) => i);

describe("Night Bingo lines", () => {
  it("knows the ten lines, each with four squares", () => {
    expect(BINGO_LINES).toHaveLength(10);
    expect(BINGO_LINES.every(line => line.squares.length === 4)).toBe(true);
    expect(new Set(BINGO_LINES.map(line => line.id)).size).toBe(10);
  });

  it("counts squares, 300 a line and 500 for the full board; a photo under review counts nothing", () => {
    expect(bingoTotal(board([0, 1, 2], "ditinjau"))).toBe(300);
    expect(bingoTotal(board([0, 1, 2, 3]))).toBe(400 + 300);
    expect(bingoTotal(board([3, 6, 9, 12]))).toBe(400 + 300);
    expect(bingoTotal(board(all))).toBe(1600 + 10 * 300 + 500);
  });

  it("reports only what the phone has not celebrated", () => {
    expect(bingoNews(board([0, 1, 2]), [])).toBeNull();
    const first = board([0, 1, 2, 3]);
    expect(bingoNews(first, [])).toMatchObject({ lines: [{ id: "baris-1" }], full: false });
    expect(bingoNews(first, bingoMarks(first))).toBeNull();
    expect(bingoNews(board([0, 1, 2, 3, 4, 5, 6, 7, 11, 15]), bingoMarks(first))?.lines.map(line => line.id)).toEqual(["baris-2", "kolom-4"]);
  });

  it("reports the full board once, together with the lines its last square closes", () => {
    const before = bingoMarks(board(all.filter(i => i !== 10)));
    expect(bingoNews(board(all), before)).toMatchObject({ full: true, lines: [{ id: "baris-3" }, { id: "kolom-3" }, { id: "diagonal-1" }] });
    expect(bingoMarks(board(all))).toContain(BINGO_FULL_MARK);
    expect(bingoNews(board(all), bingoMarks(board(all)))).toBeNull();
  });
});
