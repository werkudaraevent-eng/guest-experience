import { describe, expect, it } from "vitest";
import { BINGO_FULL_MARK, BINGO_LINES, bingoMarks, bingoNews, bingoSize, bingoTotal, type BingoCellStatus } from "./bingo";

const board = (sah: number[], other: BingoCellStatus = "kosong") =>
  Array.from({ length: 16 }, (_, i) => ({ row: Math.floor(i / 4), col: i % 4, points: 100, status: (sah.includes(i) ? "sah" : other) as BingoCellStatus }));
const all = Array.from({ length: 16 }, (_, i) => i);

describe("the 3x3 board", () => {
  const small = (sah: number[]) => Array.from({ length: 9 }, (_, i) => ({ row: Math.floor(i / 3), col: i % 3, points: 100, status: (sah.includes(i) ? "sah" : "kosong") as BingoCellStatus }));
  it("follows the squares saved: nine in three rows and columns, or the 4x4", () => {
    expect([bingoSize(small([])), bingoSize(board([])), bingoSize([])]).toEqual([3, 4, 4]);
  });
  it("has eight lines of three squares, each with its bonus, and the full board", () => {
    expect(BINGO_LINES[3]).toHaveLength(8);
    expect(bingoTotal(small([0, 1, 2]))).toBe(300 + 100);
    expect(bingoTotal(small([2, 4, 6]))).toBe(300 + 100);
    expect(bingoTotal(small([0, 1, 2, 3, 4, 5, 6, 7, 8]))).toBe(900 + 8 * 100 + 500);
    expect(bingoNews(small([0, 1, 2, 3, 4, 5, 6, 7, 8]), [])?.full).toBe(true);
  });
});

describe("Night Bingo lines", () => {
  it("knows the ten lines, each with four squares", () => {
    expect(BINGO_LINES[4]).toHaveLength(10);
    expect(BINGO_LINES[4].every(line => line.squares.length === 4)).toBe(true);
    expect(new Set(BINGO_LINES[4].map(line => line.id)).size).toBe(10);
  });

  it("counts squares, 100 a line and 500 for the full board; a photo under review counts nothing", () => {
    expect(bingoTotal(board([0, 1, 2], "ditinjau"))).toBe(300);
    expect(bingoTotal(board([0, 1, 2, 3]))).toBe(400 + 100);
    expect(bingoTotal(board([3, 6, 9, 12]))).toBe(400 + 100);
    expect(bingoTotal(board(all))).toBe(1600 + 10 * 100 + 500);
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
