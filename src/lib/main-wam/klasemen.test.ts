import { describe, expect, it } from "vitest";
import { EMPTY_SCORES, noScoresYet, sortStandings, standingsFor, standingTotal, type DetailedStanding } from "./klasemen";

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

describe("whose points a viewer sees", () => {
  const detailed = (id: string): DetailedStanding => ({
    id, number: 1, name: id, members: [{ id: `${id}-1`, name: "Rani", department: "" }], scores: { ...EMPTY_SCORES, momen: 20 },
    detail: { members: 1, misiTogether: 0, sums: { gts: 0, misi: 0, momen: 20, karbon: 0 }, people: { [`${id}-1`]: { momen: 20 } } },
  });
  const groups = [detailed("a"), detailed("b")];
  const seen = (viewer: Parameters<typeof standingsFor>[1]) => standingsFor(groups, viewer).map(item => !!item.detail?.people);

  it("is their own kelompok; BOD and Panitia see every one, and someone without a kelompok none", () => {
    expect(seen({ all: false, groupId: "b" })).toEqual([false, true]);
    expect(seen({ all: true, groupId: null })).toEqual([true, true]);
    expect(seen({ all: false, groupId: null })).toEqual([false, false]);
  });

  it("leaves the sums of another kelompok, so its total is still explained", () => {
    expect(standingsFor(groups, { all: false, groupId: "b" })[0].detail).toEqual({ members: 1, misiTogether: 0, sums: groups[0].detail!.sums });
    expect(groups[0].detail?.people).toBeDefined();
  });
});
