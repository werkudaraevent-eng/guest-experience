import { describe, expect, it } from "vitest";
import { EMPTY_SCORES, noScoresYet, sortStandings, standingTotal } from "./klasemen";

const group = (number: number, scores: Partial<typeof EMPTY_SCORES> = {}) => ({ number, scores: { ...EMPTY_SCORES, ...scores } });

describe("Klasemen kelompok", () => {
  it("starts empty: every kelompok at 0 keeps the kelompok order", () => {
    const groups = [group(3), group(1), group(2)];
    expect(noScoresYet(groups)).toBe(true);
    expect(sortStandings(groups).map(g => g.number)).toEqual([1, 2, 3]);
  });

  it("adds every game and the panitia's adjustment, highest first", () => {
    const a = group(1, { gts: 100, misi: 50 });
    const b = group(2, { bingo: 120, adjustment: 40 });
    expect(standingTotal(b)).toBe(160);
    expect(sortStandings([a, b]).map(g => g.number)).toEqual([2, 1]);
    expect(noScoresYet([a, b])).toBe(false);
  });
});
