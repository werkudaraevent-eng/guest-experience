import { describe, expect, it } from "vitest";
import { boutsOf, countedWinners, expectedTeams, finishProblem, leftText, parseTime, poolOf, rulesOf, timeText, type Bout, type Slot, type SportPlay } from "./lomba";
import { boutKey, DEFAULT_SETUP, olympicsResults, parseOlympics, poolsKey, resultKey } from "./nilai";

/* The matches of Gelanggang Nusantara: from the pools to juara 1, 2 and 3. */

const pools: SportPlay["pools"] = [["a", "b", "c"], ["d", "e", "f"]];
const bout = (teams: string[], marks: (number | null)[], done = true): Bout => ({ rev: 1, teams, marks, elapsed: 0, at: null, done });
const all = ["a", "b", "c", "d", "e", "f"], groups = all.map(id => ({ id }));
const play = (bouts: Partial<Record<Slot, Bout>>): SportPlay => ({ pools, bouts });
const POOL_A = { a1: bout(["a", "b"], [15, 9]), a2: bout(["b", "c"], [15, 4]), a3: bout(["a", "c"], [15, 13]) };
const POOL_B = { b1: bout(["d", "e"], [3, 15]), b2: bout(["e", "f"], [15, 1]), b3: bout(["d", "f"], [15, 2]) };
const skor = rulesOf({ id: "badminton", name: "Badminton" })!, waktu = rulesOf({ id: "renang", name: "Estafet renang" })!;

describe("pools, semifinals and finals", () => {
  it("knows the three sports of the Agenda, also after one was added again", () => {
    expect(DEFAULT_SETUP.sports.map(sport => rulesOf(sport)?.kind)).toEqual(["skor", "skor", "waktu"]);
    expect(rulesOf({ id: "c1x", name: "Bulu tangkis" })?.kind).toBe("skor");
    expect(rulesOf({ id: "c1x", name: "Tarik tambang" })).toBeNull();
  });

  it("ranks a pool by wins, then points for and against; only finished matches count", () => {
    const { rows, complete, level } = poolOf(play({ ...POOL_A, a3: bout(["a", "c"], [15, 13], false) }), 0);
    expect(rows.map(row => [row.id, row.place, row.played, row.won, row.diff])).toEqual([["a", 1, 1, 1, 6], ["b", 2, 2, 1, 5], ["c", 3, 1, 0, -11]]);
    expect([complete, level]).toEqual([false, false]);
  });

  it("crosses the semifinals, and sends winners and losers on", () => {
    expect(expectedTeams(play({}), "a2", groups)).toEqual(["b", "c"]);
    expect(expectedTeams({ pools: null, bouts: {} }, "a1", groups)).toBeNull();
    expect(expectedTeams(play(POOL_A), "s1", groups)).toBeNull();
    const semis = play({ ...POOL_A, ...POOL_B });
    expect([expectedTeams(semis, "s1", groups), expectedTeams(semis, "s2", groups), expectedTeams(semis, "f", groups)]).toEqual([["a", "d"], ["e", "b"], null]);
    const finals = play({ ...POOL_A, ...POOL_B, s1: bout(["a", "d"], [15, 8]), s2: bout(["e", "b"], [14, 15]) });
    expect([expectedTeams(finals, "f", groups), expectedTeams(finals, "p3", groups)]).toEqual([["a", "b"], ["d", "e"]]);
    expect(countedWinners(skor, finals)).toEqual([null, null, null]);
    expect(countedWinners(skor, play({ f: bout(["a", "b"], [10, 15]) }))).toEqual(["b", "a", null]);
    expect(countedWinners(skor, play({ f: bout(["a", "b"], [10, 15]), p3: bout(["d", "e"], [15, 3]) }))).toEqual(["b", "a", "d"]);
  });

  it("leaves a pool that is level to a draw", () => {
    const level = play({ a1: bout(["a", "b"], [15, 10]), a2: bout(["b", "c"], [15, 10]), a3: bout(["a", "c"], [10, 15]), ...POOL_B });
    expect(poolOf(level, 0).level).toBe(true);
    expect(expectedTeams(level, "s1", groups)).toBeNull();
  });

  it("lets everyone swim once, and the three fastest are juara; equal times are for the panitia", () => {
    const race = (marks: (number | null)[], done = true) => countedWinners(waktu, { pools: null, bouts: { r: bout(all, marks, done) } });
    expect(expectedTeams({ pools: null, bouts: {} }, "r", groups)).toEqual(all);
    expect(race([41_000, 39_500, null, 40_000, 45_000, 38_000])).toEqual(["f", "b", "d"]);
    expect(race([41_000, 39_500, null, 40_000, 45_000, 38_000], false)).toEqual([null, null, null]);
    expect(race([null, 38_000, null, null, null, 40_000])).toEqual(["b", "f", null]);
    expect(race([38_000, 38_000, 41_000, null, null, null])).toEqual([null, null, "c"]);
    expect(race([38_000, 39_000, 41_000, 41_000, null, null])).toEqual(["a", "b", null]);
  });

  it("goes on with only who won: wins alone rank a pool, and juara follow the order", () => {
    const only = (order: string[], teams = order) => ({ ...bout(teams, teams.map(() => null)), order });
    const a = { a1: only(["b", "a"], ["a", "b"]), a2: only(["b", "c"]), a3: bout(["a", "c"], [15, 2]) };
    const table = poolOf(play(a), 0);
    expect(table.rows.map(row => [row.id, row.won, row.diff])).toEqual([["b", 2, 0], ["a", 1, 0], ["c", 0, 0]]);
    expect([table.scored, table.level]).toEqual([false, false]);
    expect(expectedTeams(play({ ...a, ...POOL_B }), "s1", groups)).toEqual(["b", "d"]);
    // One win each: the points of one match cannot decide it.
    expect(poolOf(play({ ...a, a2: only(["c", "b"], ["b", "c"]), a1: only(["b", "a"], ["a", "b"]) }), 0).level).toBe(true);
    expect(countedWinners(skor, play({ f: only(["e", "b"], ["b", "e"]), p3: only(["d", "a"]) }))).toEqual(["e", "b", "d"]);
    expect(countedWinners(waktu, play({ r: only(["f", "c"], all) }))).toEqual(["f", "c", null]);
  });

  it("lists what one kelompok played, with who won or its place", () => {
    const mine = boutsOf(skor, play({ ...POOL_A, a3: bout(["a", "c"], [3, 2], false) }), "a");
    expect(mine.map(({ slot, rivals, won }) => [slot, rivals, won])).toEqual([["a1", ["b"], true], ["a3", ["c"], null]]);
    expect(boutsOf(waktu, play({ r: bout(all, [41_000, 39_500, null, null, null, null]) }), "a").map(({ won, place }) => [won, place])).toEqual([[null, 2]]);
  });

  it("does not end a match on a draw, nor a race without a time", () => {
    expect(finishProblem(skor, [7, 7])).toMatch(/seri/);
    expect(finishProblem(skor, [7, 8])).toBeNull();
    expect(finishProblem(waktu, [null, null, null])).toMatch(/satu waktu/);
    expect(finishProblem(waktu, [null, 41_000, null])).toBeNull();
  });
});

describe("time in words", () => {
  it("reads and writes a swimmer's time", () => {
    expect([timeText(41_320), timeText(62_500)]).toEqual(["0:41,32", "1:02,50"]);
    expect(["0:41,32", "41.32", "1:02,5", "62"].map(parseTime)).toEqual([41_320, 41_320, 62_500, 62_000]);
    expect(["", "abc", "1:75", "0", "99:99"].map(parseTime)).toEqual([null, null, null, null, null]);
  });
  it("counts down to 0:00 only when the time is up", () => {
    if (skor.kind !== "skor") throw new Error();
    expect([0, 1, 479_999, 480_000, 999_999].map(ms => leftText(skor, ms))).toEqual(["8:00", "8:00", "0:01", "0:00", "0:00"]);
  });
});

describe("saved rows", () => {
  const ids = Array.from({ length: 6 }, (_, at) => `00000000-0000-4000-8000-00000000000${at + 1}`);
  const saved = (teams: string[], marks: number[]) => ({ ...bout(teams, marks), device: "rahasia-hp", by: "orang" });
  const rows = [
    { key: poolsKey("badminton"), value: { pools: [ids.slice(0, 3), ids.slice(3)], by: "orang" } },
    { key: boutKey("badminton", "f"), value: saved([ids[1], ids[4]], [15, 11]) },
    { key: boutKey("badminton", "p3"), value: saved([ids[0], ids[5]], [2, 15]) },
    { key: boutKey("badminton", "s1"), value: { rusak: true } },
  ];
  it("give the juara, until they are filled in by hand", () => {
    const [badminton] = parseOlympics(rows).sports;
    expect([badminton.winners, badminton.typed]).toEqual([[ids[1], ids[4], ids[5]], false]);
    const byHand = [ids[2], ids[1], ids[0]];
    const [typed] = parseOlympics([...rows, { key: resultKey("badminton"), value: { winners: byHand } }]).sports;
    expect([typed.winners, typed.typed]).toEqual([byHand, true]);
    expect(parseOlympics([...rows, { key: resultKey("badminton"), value: { winners: [null, null, null] } }]).sports[0].winners).toEqual(badminton.winners);
  });
  it("tell nobody who saved them", () => {
    const groups = ids.map((id, at) => ({ id, number: at + 1, name: `Tim ${at + 1}` }));
    const text = JSON.stringify(olympicsResults(groups, parseOlympics(rows).sports));
    expect(text).toContain('"pools"');
    expect(text).not.toMatch(/rahasia-hp|orang/);
  });
});
