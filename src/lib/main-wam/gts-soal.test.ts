import { describe, expect, it } from "vitest";
import { assignQuestions, isHard, seatPlace, type GtsPool } from "./gts-soal";

/*
 * Which question each person gets: everyone the same number of easy and hard ones, the people around a
 * seat other ones at the same level, and never the same question twice for one person.
 */

const LEVELS = [{ level: 1, grid: 2 }, { level: 2, grid: 3 }, { level: 3, grid: 4 }, { level: 4, grid: 5 }, { level: 5, grid: 6 }];
const pool = (easy: number, hard: number): GtsPool => ({
  easy: Array.from({ length: easy }, (_, i) => `mudah-${i}`),
  hard: Array.from({ length: hard }, (_, i) => `sulit-${i}`),
});
/** The executive carriage: A B | C D, 13 rows, no 1D and no 13A. */
const SEATS = Array.from({ length: 13 }, (_, i) => ["A", "B", "C", "D"].map(letter => `${i + 1}${letter}`)).flat().filter(seat => seat !== "1D" && seat !== "13A");
const at = (seat: string, from: GtsPool, taken = new Map<number, string>()) =>
  assignQuestions({ sessionId: "sesi", employeeId: `orang-${seat}`, seat: `Gerbong EKS-4 · Kursi ${seat}`, levels: LEVELS, pool: from, taken });
/** Pairs next to each other, across the aisle, and one behind the other. */
const pairs = SEATS.flatMap(seat => {
  const row = parseInt(seat, 10);
  const letter = seat.at(-1)!;
  const right = `${row}${String.fromCharCode(letter.charCodeAt(0) + 1)}`;
  return [right, `${row + 1}${letter}`].filter(other => SEATS.includes(other)).map(other => [seat, other] as const);
});

describe("seatPlace", () => {
  it("reads row and column from the seat as Admin writes it, and nothing from other text", () => {
    expect(seatPlace("Gerbong EKS-4 · Kursi 12C")).toEqual({ row: 12, col: 2 });
    expect(seatPlace("Kursi 1a")).toEqual({ row: 1, col: 0 });
    expect(seatPlace("Bus 2")).toBeNull();
    expect(seatPlace("")).toBeNull();
  });
});

describe("assignQuestions", () => {
  it("calls a board from 4 × 4 hard", () => expect([2, 3, 4, 6, 8].map(isHard)).toEqual([false, false, true, true, true]));

  it.each([[2, 3], [3, 4], [4, 6], [5, 9], [10, 15]])("with %i easy and %i hard questions: the same mix for everyone, no question twice, and other ones for the people around", (easy, hard) => {
    for (const seat of SEATS) {
      const own = at(seat, pool(easy, hard));
      expect([...own.entries()].map(([level, id]) => [level, id.split("-")[0]])).toEqual([[1, "mudah"], [2, "mudah"], [3, "sulit"], [4, "sulit"], [5, "sulit"]]);
      expect(new Set(own.values()).size).toBe(5);
    }
    for (const [a, b] of pairs) for (const { level } of LEVELS) expect(`${a} ${b} ${at(a, pool(easy, hard)).get(level)}`).not.toBe(`${a} ${b} ${at(b, pool(easy, hard)).get(level)}`);
  });

  it("shares no photo at all between people side by side once there are twice as many questions as levels", () => {
    for (const [a, b] of pairs.filter(([x, y]) => parseInt(x, 10) === parseInt(y, 10))) {
      const theirs = new Set(at(b, pool(4, 6)).values());
      expect([...at(a, pool(4, 6)).values()].filter(id => theirs.has(id))).toEqual([]);
    }
  });

  it("gives the same questions every time, whatever order the bank is read in", () => {
    const bank = pool(5, 7);
    expect(at("7B", { easy: [...bank.easy].reverse(), hard: [...bank.hard].reverse() })).toEqual(at("7B", bank));
  });

  it("spreads people without a seat over the bank by who they are", () => {
    const firsts = new Set(Array.from({ length: 40 }, (_, i) => assignQuestions({ sessionId: "sesi", employeeId: `orang-${i}`, seat: "", levels: LEVELS, pool: pool(5, 5), taken: new Map() }).get(1)));
    expect(firsts.size).toBe(5);
  });

  it("keeps a started level's question, and never gives it again after the bank grew", () => {
    for (const seat of SEATS) {
      const kept = at(seat, pool(2, 3)).get(1)!;
      const now = at(seat, pool(6, 9), new Map([[1, kept]]));
      expect(now.get(1)).toBe(kept);
      expect(new Set(now.values()).size).toBe(5);
    }
  });

  it("leaves a level without a question when the bank is short, instead of repeating one", () => {
    const own = at("4A", pool(1, 3));
    expect([own.has(1), own.has(2)].filter(Boolean)).toHaveLength(1);
    expect(at("4A", pool(0, 0)).size).toBe(0);
  });
});
