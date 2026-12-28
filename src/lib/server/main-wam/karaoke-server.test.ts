import { beforeEach, describe, expect, it, vi } from "vitest";
import { applyKaraokeStep, karaokePoints, karaokeVoteRefusal, turnsOf, type KaraokeLive, type KaraokeTurn } from "@/lib/main-wam/karaoke";
import type { MainWamContext } from "./gate";
import { callsOf, fake, newRequest, type Query } from "./fake-db.test-helper";

/*
 * Karaoke Battle on the server: a participant gives one score 1 to 5, a BOD every criterion 1 to 10; who may score the kelompok on stage (every kelompok, its own too, outside a kelompok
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
let state: { screen_mode: string; active_battle_id: string | null; voting_team: string | null; bod_weight_pct: number | null; include_standings?: boolean; shuffled_at?: string } | null;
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
const four = { score: 80 };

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
  it("takes a vote from a member of the kelompok on stage", async () => {
    const view = await server.voteKaraoke(as("e-merah-1"), { turnId: BATTLE, ...four });
    expect(votes).toHaveLength(1);
    expect(votes[0]).toMatchObject({ team_group_id: G_MERAH, voter_id: "e-merah-1", is_bod: false });
    expect(view.me?.mine).toEqual(four);
  });

  it("keeps one row per person per performance: sending again replaces it", async () => {
    await server.voteKaraoke(as("e-biru-1"), { turnId: BATTLE, ...four });
    const view = await server.voteKaraoke(as("e-biru-1"), { turnId: BATTLE, score: 40 });
    expect(votes).toHaveLength(1);
    expect(votes[0]).toMatchObject({ battle_id: BATTLE, team_group_id: G_MERAH, voter_id: "e-biru-1", is_bod: false, vocal: 40, stage: 40, creativity: 40, teamwork: 40 });
    expect(view.me?.mine).toEqual({ score: 40 });
    expect(view.counts).toEqual({ audience: 1, audienceTotal: 4, bod: 0, bodTotal: 2 });
  });

  it("counts a BOD as jury, never as audience, also while their own kelompok performs", async () => {
    jury = ["e-merah-2", "e-hijau-1"];
    await server.voteKaraoke(as("e-biru-1"), { turnId: BATTLE, ...four });
    const view = await server.voteKaraoke(as("e-hijau-1", ["bod"]), { turnId: BATTLE, ...jurorScores });
    expect(view.counts).toEqual({ audience: 1, audienceTotal: 2, bod: 1, bodTotal: 2 });
  });

  it("stores a BOD's vote as the jury score; outside a kelompok only BOD may score", async () => {
    await server.voteKaraoke(as("e-bod-1", ["bod"]), { turnId: BATTLE, ...jurorScores });
    expect(votes[0]).toMatchObject({ voter_id: "e-bod-1", is_bod: true, team_group_id: G_MERAH, vocal: 80, stage: 70, creativity: 60, teamwork: 90 });
    await expect(server.voteKaraoke(as("e-tamu-1"), { turnId: BATTLE, ...four })).rejects.toMatchObject({ status: 409, message: "Penilaian hanya untuk peserta kelompok dan BOD." });
  });

  it("asks each side for its own scale: a BOD for every criterion, a participant for the one score", async () => {
    await expect(server.voteKaraoke(as("e-bod-1", ["bod"]), { turnId: BATTLE, score: 50 })).rejects.toMatchObject({ status: 422 });
    await expect(server.voteKaraoke(as("e-bod-1", ["bod"]), { turnId: BATTLE, vocal: 80, stage: 70, teamwork: 90 })).rejects.toMatchObject({ status: 422 });
    await expect(server.voteKaraoke(as("e-biru-1"), { turnId: BATTLE, ...jurorScores })).rejects.toMatchObject({ status: 422 });
    expect(votes).toEqual([]);
    const view = await server.voteKaraoke(as("e-bod-1", ["bod"]), { turnId: BATTLE, ...jurorScores });
    expect(view.me?.mine).toEqual(jurorScores);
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
    expect((await server.karaokeControlView()).turns.map(t => [t.id, t.group, t.time])).toEqual([[BATTLE, "MERAH", "20.40"], [`${BATTLE}-b`, "BIRU", "20.48"]]);
    expect(added).toEqual([]);
    await server.controlKaraoke({ action: "turn_save", id: `${BATTLE}-b`, groupId: G_HIJAU, time: "21.00" });
    expect(added).toEqual([{ id: SECOND, group_a_id: G_BIRU, group_b_id: null, scheduled_time: "20.48", status: "menunggu", sort: 2 }]);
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

  it("the pure rule agrees: the own kelompok may score, someone outside a kelompok only as BOD", () => {
    const live: KaraokeLive = { screenMode: "vote", activeId: "k2", voting: true };
    const running = turn("k2", "g2", "20.48", "berlangsung");
    expect(karaokeVoteRefusal({ turn: running, live, voter: { groupId: "g2", isBod: false } })).toBeNull();
    expect(karaokeVoteRefusal({ turn: running, live, voter: { groupId: "g1", isBod: false } })).toBeNull();
    expect(karaokeVoteRefusal({ turn: running, live, voter: { groupId: null, isBod: false } })).toBe("Penilaian hanya untuk peserta kelompok dan BOD.");
    expect(karaokeVoteRefusal({ turn: running, live, voter: { groupId: null, isBod: true } })).toBeNull();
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
