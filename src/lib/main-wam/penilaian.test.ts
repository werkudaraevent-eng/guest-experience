import { describe, expect, it } from "vitest";
import { KARAOKE_CRITERIA, karaokeBodWeight, karaokeCriteriaSchema, karaokeMarksOf, karaokePoints, karaokeVoteSchema, karaokeVoteScores, parseKaraokeCriteria, type KaraokeMarks, type KaraokeVoteRow } from "./karaoke";
import { criteriaProblem, evenWeights, mixCriteria, mixSides, sidesText } from "./penilaian";
import { parseVoteSettings, PLAIN_VOTE, STAGE_VOTE, topThree, voteSettingsSchema } from "./vote";

/* The shares of a vote and of Karaoke (penilaian.ts): percentages, criteria, and results from before they existed. */

describe("the percentages", () => {
  it("starts even and always at 100", () => {
    expect(evenWeights(3)).toEqual([34, 33, 33]);
    for (let n = 1; n <= 5; n++) expect(evenWeights(n).reduce((a, b) => a + b, 0)).toBe(100);
  });

  it("mixes criteria by their share, evenly when no percentage is set, and only the ones that were marked", () => {
    const list = [{ id: "a", label: "A", weight: 75 }, { id: "b", label: "B", weight: 25 }];
    expect(mixCriteria({ a: 4, b: 2 }, { list, even: false })).toBe(3.5);
    expect(mixCriteria({ a: 4, b: 2 }, { list, even: true })).toBe(3);
    expect(mixCriteria({ b: 2 }, { list, even: false })).toBe(2);
    expect(mixCriteria({}, { list, even: true })).toBeNull();
  });

  it("mixes the jury and the participants; one side alone counts fully; no share means every vote the same", () => {
    expect(mixSides([4, 2], [5], 60)).toBeCloseTo(4.2);
    expect(mixSides([4, 2], [], 60)).toBe(3);
    expect(mixSides([], [5], 60)).toBe(5);
    expect(mixSides([4, 2], [6], null)).toBe(4);
    expect(mixSides([], [], null)).toBeNull();
    expect([null, 0, 60, 100].map(sidesText)).toEqual(["Semua suara setara", "Hanya peserta", "Juri BOD 60%, peserta 40%", "Hanya juri BOD"]);
  });

  it("refuses percentages that are not 100, empty names and repeated names", () => {
    const item = (id: string, label: string, weight: number) => ({ id, label, weight });
    expect(criteriaProblem({ even: false, list: [item("a", "A", 50), item("b", "B", 40)] })).toContain("Sekarang 90");
    expect(criteriaProblem({ even: true, list: [item("a", "A", 50), item("b", "B", 40)] })).toBeNull();
    expect(criteriaProblem({ even: true, list: [item("a", " ", 100)] })).toBe("Isi nama setiap kriteria.");
    expect(criteriaProblem({ even: true, list: [item("a", "A", 50), item("b", "a", 50)] })).toBe("Nama kriteria tidak boleh sama.");
    expect(voteSettingsSchema.safeParse(STAGE_VOTE).success).toBe(true);
    expect(voteSettingsSchema.safeParse({ ...STAGE_VOTE, bodWeight: 101 }).success).toBe(false);
  });
});

describe("a vote's saved settings", () => {
  it("reads a session from before they existed as it always was", () => {
    expect(parseVoteSettings({})).toEqual(PLAIN_VOTE);
    expect(parseVoteSettings(null)).toEqual(PLAIN_VOTE);
    expect(parseVoteSettings({ turns: "ya", bodWeight: 400, criteria: { list: [{ id: "a" }] } })).toEqual(PLAIN_VOTE);
    expect(parseVoteSettings(JSON.parse(JSON.stringify(STAGE_VOTE)))).toEqual(STAGE_VOTE);
  });

  it("changes the winner with the share of a criterion", () => {
    const options = [{ id: "x", label: "X", sort: 0 }, { id: "y", label: "Y", sort: 1 }];
    const ballots = [{ optionId: "x", score: 3, marks: { a: 5, b: 1 } }, { optionId: "y", score: 3, marks: { a: 1, b: 5 } }];
    const settings = (a: number) => ({ ...PLAIN_VOTE, criteria: { even: false, list: [{ id: "a", label: "A", weight: a }, { id: "b", label: "B", weight: 100 - a }] } });
    expect(topThree(options, ballots, settings(80))).toEqual(["X", "Y"]);
    expect(topThree(options, ballots, settings(20))).toEqual(["Y", "X"]);
  });
});

describe("Karaoke", () => {
  const vote = (vocal: number, stage: number, teamwork: number, is_bod: boolean): KaraokeVoteRow => ({ battle_id: "b1", team_group_id: "g1", is_bod, vocal, stage, teamwork });
  const votes = [vote(90, 80, 70, false), vote(100, 85, 100, true)];

  it("counts 60% BOD and 40% participants, the BOD by the owner's four criteria", () => {
    const criteria = parseKaraokeCriteria(null);
    const cast = (marks: KaraokeMarks, is_bod: boolean): KaraokeVoteRow => ({ battle_id: "b1", team_group_id: "g1", is_bod, ...karaokeVoteScores(marks, is_bod, criteria.list)! });
    // BOD 9 x 40% + 8 x 25% + 7 x 20% + 10 x 15% = 8.5 of 10; participants 4 and 5 of 5 = 90. 85 x 60% + 90 x 40% = 87.
    const all = [cast({ vocal: 9, stage: 8, creativity: 7, teamwork: 10 }, true), cast({ score: 4 }, false), cast({ score: 5 }, false)];
    expect(karaokePoints(all, { includeStandings: true, bodWeight: karaokeBodWeight(undefined), criteria }).get("g1")).toBe(870);
  });

  it("gives everyone their own score back, on their own scale", () => {
    const list = KARAOKE_CRITERIA.list;
    const back = (marks: KaraokeMarks, isBod: boolean) => karaokeMarksOf({ ...karaokeVoteScores(marks, isBod, list), is_bod: isBod }, isBod, list);
    for (let score = 1; score <= 5; score++) expect(back({ score }, false)).toEqual({ score });
    for (let n = 1; n <= 10; n++) expect(back({ vocal: n, stage: n, creativity: n, teamwork: n }, true)).toEqual({ vocal: n, stage: n, creativity: n, teamwork: n });
    expect(karaokeMarksOf({ ...karaokeVoteScores({ score: 3 }, false, list), is_bod: false }, true, list)).toBeNull();
    expect(karaokeVoteScores({ vocal: 8 }, true, list)).toBeNull();
    for (const body of [{ score: 0 }, { score: 6 }, { score: 2.5 }, { vocal: 11 }]) expect(karaokeVoteSchema.safeParse({ turnId: "t", ...body }).success).toBe(false);
  });

  it("counts every vote the same without a BOD weight, however many BOD judged", () => {
    const equal = (list: KaraokeVoteRow[]) => karaokePoints(list, { includeStandings: true, bodWeight: karaokeBodWeight(null) }).get("g1");
    const crowd = Array.from({ length: 48 }, () => vote(85, 85, 85, false));
    // 48 x 85 and one BOD of 60 or 95: one judge moves the result by 7 points, not by 210 as with 60%.
    expect(equal([...crowd, vote(60, 60, 60, true)])).toBe(845);
    expect(equal([...crowd, vote(95, 95, 95, true)])).toBe(852);
    expect(equal([vote(70, 70, 70, true)])).toBe(700);
    expect([null, undefined, "60", 60, 0].map(karaokeBodWeight)).toEqual([null, 60, null, 60, 0]);
  });

  it("follows the percentages, and leaves out a criterion that is not used", () => {
    const list = KARAOKE_CRITERIA.list.filter(item => item.id !== "creativity");
    const only = (weights: number[]) => ({ even: false, list: weights.map((weight, i) => ({ ...list[i], weight })) });
    // 50/30/20: audience 83, BOD 95.5.
    expect(karaokePoints(votes, { includeStandings: true, bodWeight: 60, criteria: only([50, 30, 20]) }).get("g1")).toBe(905);
    expect(karaokePoints(votes, { includeStandings: true, bodWeight: 0, criteria: only([50, 50]) }).get("g1")).toBe(850);
  });

  it("needs one to four known criteria", () => {
    expect(karaokeCriteriaSchema.safeParse(KARAOKE_CRITERIA).success).toBe(true);
    expect(karaokeCriteriaSchema.safeParse({ even: true, list: [] }).success).toBe(false);
    expect(karaokeCriteriaSchema.safeParse({ even: true, list: [{ id: "lain", label: "Lain", weight: 100 }] }).success).toBe(false);
  });
});
