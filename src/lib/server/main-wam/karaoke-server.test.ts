import { beforeEach, describe, expect, it, vi } from "vitest";
import { applyKaraokeStep, justShuffled, karaokePoints, karaokeVoteRefusal, placeText, turnsOf, WHEEL_MS, wheelAt, wheelMs, wheelTurn, withRounds, type KaraokeLive, type KaraokeTurn } from "@/lib/main-wam/karaoke";
import type { MainWamContext } from "./gate";
import { callsOf, fake, newRequest, type Query } from "./fake-db.test-helper";

/*
 * Karaoke Battle on the server: everyone gives every criterion 1 to 100; who may score the kelompok on stage (never its own, outside a kelompok
 * only BOD, only while that vote is open), one row per person per performance (sending again replaces
 * it), a BOD's row marked as the jury, the panitia's steps, and the Karaoke points of the Klasemen.
 * Made-up kelompok and people only.
 */

vi.mock("server-only", () => ({}));
vi.mock("react", async original => (await import("./fake-db.test-helper")).reactMock(original as () => Promise<typeof import("react")>));
vi.mock("../supabase/admin", async () => (await import("./fake-db.test-helper")).supabaseMock());
vi.mock("./demo", () => ({ demoOn: async () => false }));
const G_MERAH = "00000000-0000-4000-a000-0000000000a1";
const G_BIRU = "00000000-0000-4000-a000-0000000000a2";
const G_HIJAU = "00000000-0000-4000-a000-0000000000a3";
const GROUPS = [
  { id: G_MERAH, number: 1, name: "MERAH", sort: 1, members: [{ employeeId: "e-merah-1", coordinator: true }, { employeeId: "e-merah-2", coordinator: false }] },
  { id: G_BIRU, number: 2, name: "BIRU", sort: 2, members: [{ employeeId: "e-biru-1", coordinator: true }] },
  { id: G_HIJAU, number: 3, name: "HIJAU", sort: 3, members: [{ employeeId: "e-hijau-1", coordinator: true }] },
];
vi.mock("./read", () => ({ listGroupsReal: async () => ({ data: GROUPS, migrated: true }) }));
vi.mock("./misi/read", () => ({ allMissions: async () => ({ data: [] }) }));
vi.mock("./people", () => ({ mainWamPeople: async () => new Map() }));

const server = await import("./karaoke");
const { groupStandings } = await import("./klasemen");

const BATTLE = "00000000-0000-4000-a000-0000000000b1";
const SECOND = "00000000-0000-4000-a000-0000000000b2";
let pairedWith: string | null = null;
let state: { screen_mode: string; active_battle_id: string | null; voting_team: string | null; bod_weight_pct: number | null; include_standings?: boolean; shuffled_at?: string; criteria?: unknown; second_scored?: boolean } | null;
let battleStatus = "berlangsung";
let votes: { battle_id: string; team_group_id: string; voter_id: string; is_bod: boolean; vocal: number; stage: number; creativity?: number; teamwork: number }[] = [];
let added: Record<string, unknown>[] = [];
let jury = ["e-bod-1", "e-bod-2"];
const has = (q: Query, name: string) => q.calls.some(call => call[0] === name);

function answer(q: Query) {
  switch (q.table) {
    case "mw_karaoke_battles":
      if (has(q, "insert")) {
        added.push({ id: SECOND, ...(callsOf(q, "insert")[0][0] as object) });
        return { data: [{ id: SECOND }] };
      }
      if (has(q, "update")) {
        if (!callsOf(q, "eq").some(([column]) => column === "group_b_id")) return { data: [] };
        const claimed = pairedWith ? [{ id: BATTLE }] : [];
        pairedWith = null;
        return { data: claimed };
      }
      if (has(q, "delete")) return { data: [] };
      return { data: [{ id: BATTLE, sort: 1, group_a_id: G_MERAH, group_b_id: pairedWith, scheduled_time: "20.40", status: battleStatus }, ...added] };
    case "mw_karaoke_state": return { data: state ? [state] : [] };
    case "mw_karaoke_votes": {
      if (has(q, "upsert")) {
        const row = callsOf(q, "upsert")[0][0] as (typeof votes)[number];
        votes = [...votes.filter(v => !(v.battle_id === row.battle_id && v.team_group_id === row.team_group_id && v.voter_id === row.voter_id)), row];
        return { data: [] };
      }
      const eqs = callsOf(q, "eq") as [string, string][];
      return { data: votes.filter(v => eqs.every(([column, value]) => (v as Record<string, unknown>)[column] === value)) };
    }
    case "pw_roles": return { data: jury.map(employee_id => ({ employee_id })) };
    default: return { data: [] };
  }
}

const as = (id: string, roles: string[] = []) => ({ viewer: { id, name: "Contoh", roles, group: null }, settings: {} }) as unknown as MainWamContext;
const jurorScores = { vocal: 80, stage: 70, creativity: 60, teamwork: 90 };
const four = { vocal: 80, stage: 80, creativity: 80, teamwork: 80 };
const lower = { vocal: 40, stage: 30, creativity: 20, teamwork: 10 };

beforeEach(() => {
  newRequest(false);
  fake.answer = answer;
  state = { screen_mode: "vote", active_battle_id: BATTLE, voting_team: "a", bod_weight_pct: 60 };
  battleStatus = "berlangsung";
  votes = [];
  added = [];
  pairedWith = null;
  jury = ["e-bod-1", "e-bod-2"];
});

describe("Karaoke vote rules", () => {
  it("refuses a vote for the voter's own kelompok on stage, a BOD's too", async () => {
    for (const roles of [[], ["bod"]]) {
      await expect(server.voteKaraoke(as("e-merah-1", roles), { turnId: BATTLE, ...four })).rejects.toMatchObject({ status: 409, message: "Kelompokmu tidak menilai dirinya sendiri." });
    }
    expect(votes).toEqual([]);
  });

  it("keeps one row per person per performance: sending again replaces it", async () => {
    await server.voteKaraoke(as("e-biru-1"), { turnId: BATTLE, ...four });
    const view = await server.voteKaraoke(as("e-biru-1"), { turnId: BATTLE, ...lower });
    expect(votes).toHaveLength(1);
    expect(votes[0]).toMatchObject({ battle_id: BATTLE, team_group_id: G_MERAH, voter_id: "e-biru-1", is_bod: false, ...lower });
    expect(view.me?.mine).toEqual(lower);
    expect(view.counts).toEqual({ audience: 1, audienceTotal: 2, bod: 0, bodTotal: 2 });
  });

  it("counts only who may still vote: a BOD is jury, not audience, and is not waited for while their own kelompok performs", async () => {
    jury = ["e-merah-2", "e-hijau-1"];
    await server.voteKaraoke(as("e-biru-1"), { turnId: BATTLE, ...four });
    const view = await server.voteKaraoke(as("e-hijau-1", ["bod"]), { turnId: BATTLE, ...jurorScores });
    expect(view.counts).toEqual({ audience: 1, audienceTotal: 1, bod: 1, bodTotal: 1 });
  });

  it("stores a BOD's vote as the jury score; outside a kelompok only BOD may score", async () => {
    await server.voteKaraoke(as("e-bod-1", ["bod"]), { turnId: BATTLE, ...jurorScores });
    expect(votes[0]).toMatchObject({ voter_id: "e-bod-1", is_bod: true, team_group_id: G_MERAH, vocal: 80, stage: 70, creativity: 60, teamwork: 90 });
    await expect(server.voteKaraoke(as("e-tamu-1"), { turnId: BATTLE, ...four })).rejects.toMatchObject({ status: 409, message: "Penilaian hanya untuk peserta kelompok dan BOD." });
  });

  it("asks a participant for the same criteria as a BOD, every one of them", async () => {
    await expect(server.voteKaraoke(as("e-bod-1", ["bod"]), { turnId: BATTLE, vocal: 80, stage: 70, teamwork: 90 })).rejects.toMatchObject({ status: 422 });
    await expect(server.voteKaraoke(as("e-biru-1"), { turnId: BATTLE, vocal: 80 })).rejects.toMatchObject({ status: 422 });
    expect(votes).toEqual([]);
    const view = await server.voteKaraoke(as("e-bod-1", ["bod"]), { turnId: BATTLE, ...jurorScores });
    expect(view.me?.mine).toEqual(jurorScores);
    expect((await server.voteKaraoke(as("e-biru-1"), { turnId: BATTLE, ...jurorScores })).me?.mine).toEqual(jurorScores);
    expect(view.criteria.map(item => item.weight)).toEqual([40, 25, 20, 15]);
  });

  it("waits for its migration instead of losing the fourth score", async () => {
    const base = answer;
    const missing = { data: null, error: { code: "42703", message: "column does not exist" } };
    fake.answer = q => (q.table === "mw_karaoke_votes" && (has(q, "upsert") || callsOf(q, "select").some(([columns]) => String(columns).includes("creativity"))) ? missing : base(q));
    await expect(server.voteKaraoke(as("e-biru-1"), { turnId: BATTLE, ...four })).rejects.toMatchObject({ status: 503 });
    votes = [{ battle_id: BATTLE, team_group_id: G_MERAH, voter_id: "e-biru-1", is_bod: false, vocal: 80, stage: 80, teamwork: 80 }];
    state = { ...state!, include_standings: true };
    expect((await groupStandings()).find(g => g.id === G_MERAH)?.scores.karaoke).toBe(800);
  });

  it("refuses a vote for a kelompok that is not being scored, or once the vote is closed", async () => {
    await expect(server.voteKaraoke(as("e-hijau-1"), { turnId: SECOND, ...four })).rejects.toMatchObject({ status: 409 });
    state = { screen_mode: "jeda", active_battle_id: BATTLE, voting_team: null, bod_weight_pct: 60 };
    await expect(server.voteKaraoke(as("e-hijau-1"), { turnId: BATTLE, ...four })).rejects.toMatchObject({ status: 409 });
    expect(votes).toEqual([]);
  });
});

describe("Karaoke panitia steps", () => {
  const groups = [{ id: "g1", name: "MERAH" }, { id: "g2", name: "BIRU" }, { id: "g3", name: "HIJAU" }];
  const turn = (id: string, groupId: string, time: string, status: KaraokeTurn["status"] = "menunggu"): KaraokeTurn => ({ id, order: Number(id.slice(1)), time, status, groupId, group: groups.find(g => g.id === groupId)!.name });
  const idle: KaraokeLive = { screenMode: "tim", activeId: null, voting: false };

  it("scores one kelompok at a time: open, close, then ready the next", () => {
    let s = { turns: [turn("k1", "g1", "20.40"), turn("k2", "g2", "20.48")], live: idle };
    s = applyKaraokeStep(s, { action: "vote_open" }, { groups });
    expect(s.live).toEqual({ screenMode: "vote", activeId: "k1", voting: true });
    expect(() => applyKaraokeStep(s, { action: "next" }, { groups })).toThrow("Tutup penilaian dulu");
    s = applyKaraokeStep(s, { action: "finish" }, { groups });
    expect(s.turns.map(t => t.status)).toEqual(["selesai", "menunggu"]);
    s = applyKaraokeStep(s, { action: "next" }, { groups });
    expect(s.live).toEqual({ screenMode: "tampil", activeId: "k2", voting: false });
    expect(() => applyKaraokeStep(s, { action: "shuffle" }, { groups })).toThrow("terkunci");
    s = applyKaraokeStep(applyKaraokeStep(s, { action: "vote_open" }, { groups }), { action: "finish" }, { groups });
    expect(() => applyKaraokeStep(s, { action: "next" }, { groups })).toThrow("Semua kelompok sudah tampil.");
  });

  it("shuffles the order, every kelompok once, and follows the times", () => {
    const s = applyKaraokeStep({ turns: [turn("k1", "g1", "20.40"), turn("k2", "g2", "20.50")], live: idle }, { action: "shuffle" }, { groups, random: () => 0, newId: () => "k3" });
    expect(s.turns.map(t => [t.id, t.time])).toEqual([["k1", "20.40"], ["k2", "20.50"], ["k3", "21.00"]]);
    expect(s.turns.map(t => t.groupId).sort()).toEqual(["g1", "g2", "g3"]);
    expect(s.live).toEqual({ screenMode: "jadwal", activeId: "k1", voting: false });
    const moved = applyKaraokeStep(s, { action: "turn_save", id: "k3", groupId: s.turns[2].groupId!, time: "20:30" }, { groups });
    expect(moved.turns.map(t => [t.id, t.order])).toEqual([["k3", 1], ["k1", 2], ["k2", 3]]);
  });

  it("still shuffles after a vote was opened and paused without a score, not once someone scored", () => {
    const opened = { turns: [turn("k1", "g1", "20.40", "berlangsung"), turn("k2", "g2", "20.48")], live: { screenMode: "jeda", activeId: "k1", voting: false } as KaraokeLive };
    expect(applyKaraokeStep(opened, { action: "shuffle" }, { groups }).turns.map(t => t.status)).toEqual(["menunggu", "menunggu", "menunggu"]);
    expect(() => applyKaraokeStep(opened, { action: "shuffle" }, { groups, voted: true })).toThrow("terkunci");
    expect(() => applyKaraokeStep({ ...opened, live: { ...opened.live, voting: true } }, { action: "shuffle" }, { groups })).toThrow("terkunci");
  });

  it("locks the order for the panitia at the first saved score, and keeps phones waiting while it turns", async () => {
    added = [{ id: SECOND, sort: 2, group_a_id: G_BIRU, group_b_id: null, scheduled_time: "20.48", status: "menunggu" }];
    state = { ...state!, screen_mode: "jadwal", voting_team: null, shuffled_at: new Date().toISOString() };
    expect((await server.karaokeControlView()).orderLocked).toBe(false);
    expect((await server.karaokeView(as("e-biru-1"))).shuffling).toBe(true);
    // Opened before the last kelompok landed: phones may score at once.
    state = { ...state!, screen_mode: "vote", voting_team: "a" };
    expect((await server.karaokeView(as("e-biru-1"))).shuffling).toBe(false);
    votes = [{ battle_id: BATTLE, team_group_id: G_MERAH, voter_id: "e-biru-1", is_bod: false, vocal: 80, stage: 80, teamwork: 80 }];
    state = { ...state!, shuffled_at: new Date(Date.now() - 60_000).toISOString() };
    expect((await server.karaokeControlView()).orderLocked).toBe(true);
    expect((await server.karaokeView(as("e-biru-1"))).shuffling).toBe(false);
    await expect(server.controlKaraoke({ action: "shuffle" })).rejects.toMatchObject({ status: 409 });
  });

  it("reads a saved pair as two performances, the second halfway to the next row", () => {
    const row = (id: string, time: string, a: string, b: string | null) => ({ id, time, groupAId: a, groupBId: b, status: "menunggu" as const });
    expect(turnsOf([row("r1", "20.40", "g1", "g2"), row("r2", "20.56", "g3", "g4"), row("r3", "21.12", "g5", "g6")]).map(t => `${t.time} ${t.groupId}`))
      .toEqual(["20.40 g1", "20.48 g2", "20.56 g3", "21.04 g4", "21.12 g5", "21.20 g6"]);
  });

  it("saves the step to the performance and the live row", async () => {
    state = null;
    battleStatus = "menunggu";
    await server.controlKaraoke({ action: "vote_open" });
    const update = fake.queries.find(q => q.table === "mw_karaoke_battles" && has(q, "update"));
    expect(callsOf(update!, "update")[0][0]).toMatchObject({ status: "berlangsung", group_a_id: G_MERAH, group_b_id: null });
    const live = fake.queries.find(q => q.table === "mw_karaoke_state" && has(q, "upsert"));
    expect(callsOf(live!, "upsert")[0][0]).toMatchObject({ id: 1, screen_mode: "vote", active_battle_id: BATTLE, voting_team: "a" });
    expect(callsOf(live!, "upsert")[0][0]).not.toHaveProperty("bod_weight_pct");
  });

  it("gives the second kelompok of a saved pair its own row once, at the first step", async () => {
    pairedWith = G_BIRU;
    battleStatus = "menunggu";
    state = { screen_mode: "jadwal", active_battle_id: null, voting_team: null, bod_weight_pct: 60 };
    expect((await server.karaokeControlView()).turns.map(t => [t.id, t.group, t.time])).toEqual([[BATTLE, "MERAH", "20.40"], [`${BATTLE}-b`, "BIRU", "20.44"]]);
    expect(added).toEqual([]);
    await server.controlKaraoke({ action: "turn_save", id: `${BATTLE}-b`, groupId: G_HIJAU, time: "21.00" });
    expect(added).toEqual([{ id: SECOND, group_a_id: G_BIRU, group_b_id: null, scheduled_time: "20.44", status: "menunggu", sort: 2 }]);
    const saved = fake.queries.filter(q => q.table === "mw_karaoke_battles" && has(q, "update")).at(-1)!;
    expect(callsOf(saved, "update")[0][0]).toMatchObject({ group_a_id: G_HIJAU, scheduled_time: "21.00" });
    expect(callsOf(saved, "eq")).toContainEqual(["id", SECOND]);
  });

  it("asks to try again when another panitia split the pair at the same moment", async () => {
    battleStatus = "menunggu";
    const base = answer;
    fake.answer = q => (q.table === "mw_karaoke_battles" && has(q, "select") && !has(q, "update") ? { data: [{ id: BATTLE, sort: 1, group_a_id: G_MERAH, group_b_id: G_BIRU, scheduled_time: "20.40", status: "menunggu" }] } : base(q));
    await expect(server.controlKaraoke({ action: "shuffle" })).rejects.toMatchObject({ status: 409 });
    expect(added).toEqual([]);
  });

  it("the pure rule agrees: no vote for the own kelompok, someone outside a kelompok only as BOD", () => {
    const live: KaraokeLive = { screenMode: "vote", activeId: "k2", voting: true };
    const running = turn("k2", "g2", "20.48", "berlangsung");
    expect(karaokeVoteRefusal({ turn: running, live, voter: { groupId: "g2", isBod: false } })).toBe("Kelompokmu tidak menilai dirinya sendiri.");
    expect(karaokeVoteRefusal({ turn: running, live, voter: { groupId: "g1", isBod: false } })).toBeNull();
    expect(karaokeVoteRefusal({ turn: running, live, voter: { groupId: null, isBod: false } })).toBe("Penilaian hanya untuk peserta kelompok dan BOD.");
    expect(karaokeVoteRefusal({ turn: running, live, voter: { groupId: null, isBod: true } })).toBeNull();
  });
});

describe("Karaoke's second round", () => {
  const groups = [{ id: "g1", name: "SATU" }, { id: "g2", name: "DUA" }];
  const turn = (id: string, groupId: string, time: string, status: KaraokeTurn["status"] = "menunggu"): KaraokeTurn => ({ id, order: 0, time, status, groupId, group: groupId });
  const first = [turn("k1", "g1", "20.40", "selesai"), turn("k2", "g2", "20.48", "selesai")];
  const live: KaraokeLive = { screenMode: "selesai", activeId: "k2", voting: false };
  let n = 0;
  const step = (s: { turns: KaraokeTurn[]; live: KaraokeLive }, input: Parameters<typeof applyKaraokeStep>[1]) => applyKaraokeStep(s, input, { groups, newId: () => `baru-${++n}`, random: () => 0 });

  it("is added once, in the same order, and with its switch off goes from waiting straight to done", () => {
    let s = step({ turns: first, live }, { action: "second_add" });
    expect(s.turns.map(t => `${t.time} ${t.groupId}`)).toEqual(["20.40 g1", "20.48 g2", "21.06 g1", "21.14 g2"]);
    expect(() => step(s, { action: "second_add" })).toThrow("Putaran kedua sudah ada.");
    expect(s.live.secondScored).toBe(true);
    s = step(step(s, { action: "second_scored", on: false }), { action: "next" });
    expect(placeText(withRounds(s.turns), s.live.activeId!)).toBe("Putaran kedua, penampilan 1 dari 2");
    expect(() => step(s, { action: "vote_open" })).toThrow("Putaran kedua tidak dinilai.");
    s = step(s, { action: "finish" });
    expect(s.turns[2].status).toBe("selesai");
    expect(s.live).toMatchObject({ screenMode: "selesai", voting: false });
  });

  it("is judged like the first while the switch is on, and the switch stays through the steps", () => {
    let s = step(step({ turns: first, live }, { action: "second_add" }), { action: "next" });
    expect(() => step(s, { action: "finish" })).toThrow("Belum ada kelompok yang sedang dinilai.");
    s = step(s, { action: "vote_open" });
    expect(s.live).toMatchObject({ voting: true, secondScored: true });
    expect(() => step(s, { action: "second_scored", on: false })).toThrow("Tutup penilaian dulu");
    expect(step(s, { action: "finish" }).live.secondScored).toBe(true);
  });

  it("keeps each round whole when the order is shuffled", () => {
    const waiting = [turn("k1", "g1", "20.40"), turn("k2", "g2", "20.48"), turn("k3", "g1", "20.56"), turn("k4", "g2", "21.04")];
    expect(step({ turns: waiting, live: { ...live, activeId: null } }, { action: "shuffle" }).turns.map(t => t.groupId)).toEqual(["g2", "g1", "g2", "g1"]);
  });

  it("saves the switch, and says so when its migration has not run", async () => {
    state = { ...state!, voting_team: null };
    await server.controlKaraoke({ action: "second_scored", on: true });
    const saved = fake.queries.find(q => q.table === "mw_karaoke_state" && has(q, "upsert"))!;
    expect(callsOf(saved, "upsert")[0][0]).toMatchObject({ second_scored: true });
    const missing = { data: null, error: { code: "42703", message: "column does not exist" } };
    fake.answer = q => (q.table === "mw_karaoke_state" && (has(q, "upsert") || callsOf(q, "select").some(([columns]) => String(columns).includes("second_scored"))) ? missing : answer(q));
    expect((await server.karaokeControlView()).live.secondScored).toBe(false);
    await expect(server.controlKaraoke({ action: "second_scored", on: true })).rejects.toMatchObject({ status: 503 });
  });

  it("counts in the points only while the switch is on", async () => {
    const row = (battle_id: string, value: number) => ({ battle_id, team_group_id: G_MERAH, voter_id: "e-biru-1", is_bod: false, vocal: value, stage: value, creativity: value, teamwork: value });
    votes = [row(BATTLE, 80), row(SECOND, 40)];
    added = [{ id: SECOND, sort: 2, group_a_id: G_MERAH, group_b_id: null, scheduled_time: "21.30", status: "selesai" }];
    state = { screen_mode: "selesai", active_battle_id: SECOND, voting_team: null, bod_weight_pct: 60, include_standings: true, second_scored: false };
    const points = async () => (await groupStandings()).find(g => g.id === G_MERAH)?.scores.karaoke;
    expect(await points()).toBe(800);
    newRequest(false);
    state = { ...state, second_scored: true };
    expect(await points()).toBe(600);
  });
});

describe("Karaoke's second round has its own criteria", () => {
  beforeEach(() => {
    battleStatus = "selesai";
    added = [{ id: SECOND, sort: 2, group_a_id: G_MERAH, group_b_id: null, scheduled_time: "21.30", status: "berlangsung" }];
    state = { screen_mode: "vote", active_battle_id: SECOND, voting_team: "a", bod_weight_pct: 60, include_standings: true, second_scored: true,
      criteria: { even: false, list: [{ id: "vocal", label: "Teknik Vokal", weight: 70 }, { id: "stage", label: "Penampilan Panggung", weight: 30 }] } };
  });

  it("asks for those two while it is scored, and for the first round's two in the first", async () => {
    const view = await server.karaokeView(as("e-biru-1"));
    expect(view.criteria).toEqual([{ id: "creativity", label: "Kreativitas & Konsep", weight: null }, { id: "teamwork", label: "Kekompakan Tim", weight: null }]);
    await expect(server.voteKaraoke(as("e-biru-1"), { turnId: SECOND, vocal: 80, stage: 80 })).rejects.toMatchObject({ status: 422 });
    expect((await server.voteKaraoke(as("e-biru-1"), { turnId: SECOND, creativity: 90, teamwork: 70 })).me?.mine).toEqual({ creativity: 90, teamwork: 70 });
    battleStatus = "berlangsung";
    state = { ...state!, active_battle_id: BATTLE };
    expect((await server.karaokeView(as("e-biru-1"))).criteria.map(item => item.id)).toEqual(["vocal", "stage"]);
  });

  it("mixes each vote by its own round, then averages the two rounds", async () => {
    const row = (battle_id: string, marks: object) => ({ battle_id, team_group_id: G_MERAH, voter_id: "e-biru-1", is_bod: false, vocal: 0, stage: 0, creativity: 0, teamwork: 0, ...marks });
    votes = [row(BATTLE, { vocal: 100, stage: 50 }), row(SECOND, { creativity: 60, teamwork: 40 })];
    // First 100 x 0.7 + 50 x 0.3 = 85, second (60 + 40) / 2 = 50.
    expect((await groupStandings()).find(g => g.id === G_MERAH)?.scores.karaoke).toBe(675);
  });
});

describe("Karaoke back to the start", () => {
  const groups = [{ id: "g1", name: "SATU" }, { id: "g2", name: "DUA" }];
  const turn = (id: string, groupId: string, time: string, status: KaraokeTurn["status"]): KaraokeTurn => ({ id, order: 0, time, status, groupId, group: groupId });

  it("keeps the first round's order and times, everyone waiting, without the second round", () => {
    const turns = [turn("k1", "g2", "20.20", "selesai"), turn("k2", "g1", "20.24", "berlangsung"), turn("k3", "g2", "20.54", "menunggu")];
    const s = applyKaraokeStep({ turns, live: { screenMode: "vote", activeId: "k2", voting: true, secondScored: true } }, { action: "reset" }, { groups });
    expect(s.turns.map(t => `${t.id} ${t.time} ${t.groupId} ${t.status}`)).toEqual(["k1 20.20 g2 menunggu", "k2 20.24 g1 menunggu"]);
    expect(s.live).toEqual({ screenMode: "tim", activeId: null, voting: false, secondScored: false });
    expect(applyKaraokeStep(s, { action: "shuffle" }, { groups }).live.screenMode).toBe("jadwal");
  });

  it("is refused outside mode uji, and touches nothing then", async () => {
    await expect(server.controlKaraoke({ action: "reset" })).rejects.toMatchObject({ status: 409, message: expect.stringContaining("mode uji") });
    expect(fake.queries).toEqual([]);
    expect((await server.karaokeControlView()).canReset).toBe(false);
  });

  it("closes the scoring first, then removes the scores, then the statuses", async () => {
    votes = [{ battle_id: BATTLE, team_group_id: G_MERAH, voter_id: "e-biru-1", is_bod: false, ...four }];
    expect(await server.karaokeControlView({ testing: true })).toMatchObject({ canReset: true, savedVotes: 1 });
    newRequest(false);
    await server.controlKaraoke({ action: "reset" }, { testing: true });
    const writes = fake.queries.flatMap(q => (["upsert", "update", "delete"] as const).filter(name => has(q, name)).map(name => ({ q, what: `${q.table} ${name}` })));
    expect(writes.map(w => w.what)).toEqual(["mw_karaoke_state upsert", "mw_karaoke_votes delete", "mw_karaoke_battles update"]);
    expect(callsOf(writes[0].q, "upsert")[0][0]).toMatchObject({ screen_mode: "tim", active_battle_id: null, voting_team: null, shuffled_at: null });
    expect(callsOf(writes[1].q, "in")).toEqual([["battle_id", [BATTLE]]]);
    expect(callsOf(writes[2].q, "update")[0][0]).toMatchObject({ status: "menunggu", group_a_id: G_MERAH, scheduled_time: "20.40" });
  });
});

describe("The wheel that tells the order", () => {
  it("draws one place at a time, the last without a spin, and is over when phones may tell", () => {
    const { lead, spin, hold } = WHEEL_MS;
    expect(wheelAt(0, 6)).toMatchObject({ phase: "siap", told: 0, left: lead });
    expect(wheelAt(lead, 6)).toMatchObject({ phase: "putar", told: 0, into: 0, left: spin });
    expect(wheelAt(lead + spin, 6)).toMatchObject({ phase: "henti", told: 1, left: hold });
    expect(wheelAt(lead + spin + hold, 6)).toMatchObject({ phase: "putar", told: 1 });
    expect(wheelAt(wheelMs(6) - 1, 6)).toMatchObject({ phase: "henti", told: 5 });
    expect(wheelAt(wheelMs(6), 6)).toMatchObject({ phase: "selesai", told: 6, left: null });
    expect(justShuffled(new Date(0).toISOString(), wheelMs(6) - 1, 6)).toBe(true);
    expect(justShuffled(new Date(0).toISOString(), wheelMs(6), 6)).toBe(false);
    expect(wheelAt(0, 1).phase).toBe("selesai");
  });

  it("always stops inside the drawn slice", () => {
    for (let slices = 2; slices <= 8; slices++) for (let index = 0; index < slices; index++) for (const seed of [0, 17, 1_798_531_200_000]) {
      const under = (((-wheelTurn(index, slices, seed)) % 360) + 360) % 360;
      const off = Math.abs(((under - index * (360 / slices) + 540) % 360) - 180);
      expect(off).toBeLessThan(360 / slices / 2);
    }
  });
});

describe("Karaoke points in the Klasemen", () => {
  const vote = (team: string, voter: string, isBod: boolean, value: number) => ({ battle_id: BATTLE, team_group_id: team, voter_id: voter, is_bod: isBod, vocal: value, stage: value, teamwork: value });

  it("mixes the audience's and the BOD's average by the BOD weight, x 10", () => {
    const points = karaokePoints([vote(G_MERAH, "e-biru-1", false, 80), vote(G_MERAH, "e-hijau-1", false, 70), vote(G_MERAH, "e-bod-1", true, 90)], { includeStandings: true, bodWeight: 60 });
    // audience 75, BOD 90: 75 x 0.4 + 90 x 0.6 = 84 -> 840
    expect(points.get(G_MERAH)).toBe(840);
    expect(karaokePoints([vote(G_BIRU, "e-merah-1", false, 66)], { includeStandings: true, bodWeight: 60 }).get(G_BIRU)).toBe(660);
    expect(karaokePoints([vote(G_BIRU, "e-merah-1", false, 66)], { includeStandings: false, bodWeight: 60 }).size).toBe(0);
  });

  it("adds them to the kelompok's karaoke score, the panitia's adjustment on top", async () => {
    votes = [vote(G_MERAH, "e-biru-1", false, 80), vote(G_MERAH, "e-hijau-1", false, 70), vote(G_MERAH, "e-bod-1", true, 90)];
    state = { screen_mode: "selesai", active_battle_id: BATTLE, voting_team: null, bod_weight_pct: 60, include_standings: true };
    const base = answer;
    fake.answer = q => (q.table === "mw_group_point_adjustments" ? { data: [{ group_id: G_MERAH, source: "karaoke", points: 15 }] } : base(q));
    const standings = await groupStandings();
    expect(standings.find(g => g.id === G_MERAH)?.scores.karaoke).toBe(855);
    expect(standings.find(g => g.id === G_BIRU)?.scores.karaoke).toBe(0);
  });

  it("counts every vote the same once the saved share is empty", async () => {
    votes = [vote(G_MERAH, "e-biru-1", false, 80), vote(G_MERAH, "e-hijau-1", false, 70), vote(G_MERAH, "e-bod-1", true, 90)];
    state = { screen_mode: "selesai", active_battle_id: BATTLE, voting_team: null, bod_weight_pct: null, include_standings: true };
    expect((await groupStandings()).find(g => g.id === G_MERAH)?.scores.karaoke).toBe(800);
  });
});
