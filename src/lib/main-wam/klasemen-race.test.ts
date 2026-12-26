import { describe, expect, it } from "vitest";
import { EMPTY_SCORES, type GroupStanding } from "./klasemen";
import { raceOf } from "./klasemen-race";

const groups = (points: number[]): GroupStanding[] => points.map((misi, index) => ({ id: `g${index + 1}`, number: index + 1, name: `T${index + 1}`, members: [], scores: { ...EMPTY_SCORES, misi } }));

describe("raceOf", () => {
  it("orders by points, shares the place on a tie and skips the next, and measures columns from zero", () => {
    const { rows } = raceOf(groups([30, 50, 10, 50]), "g3");
    expect(rows.map(row => [row.name, row.rank, row.share, row.mine])).toEqual([["T2", 1, 1, false], ["T4", 1, 1, false], ["T1", 3, 0.6, false], ["T3", 4, 0.2, true]]);
  });

  it("tells the one line for where mine stands", () => {
    expect(raceOf(groups([0, 0]), "g1").story).toEqual({ kind: "none" });
    expect(raceOf(groups([0, 0]), "g1").rows.map(row => row.rank)).toEqual([null, null]);
    expect(raceOf(groups([50, 20]), "g1").story).toEqual({ kind: "lead", name: "T1", mine: true, gap: 30, next: "T2" });
    expect(raceOf(groups([50, 20]), null).story).toEqual({ kind: "lead", name: "T1", mine: false, gap: 30, next: "T2" });
    expect(raceOf(groups([50]), null).story).toEqual({ kind: "lead", name: "T1", mine: false, gap: 0, next: null });
    expect(raceOf(groups([50, 50, 20]), "g1").story).toEqual({ kind: "tied", names: ["T1", "T2"], points: 50 });
    // Behind a tie: the gap is to the nearest kelompok with more points, never to one level with mine.
    expect(raceOf(groups([50, 30, 20, 20]), "g4").story).toMatchObject({ kind: "chase", my: { name: "T4", rank: 3, gap: 10, above: "T2" } });
  });

  it("keeps a total pushed under zero by an adjustment at the foot", () => {
    const { rows } = raceOf(groups([10, -5]), null);
    expect(rows.map(row => row.share)).toEqual([1, 0]);
    expect(raceOf(groups([-5, 0]), null).rows.every(row => row.share === 0)).toBe(true);
  });
});
