import { beforeEach, describe, expect, it, vi } from "vitest";
import { applyKaraokeStep, karaokePoints, karaokeVoteRefusal, type KaraokeBattle, type KaraokeLive } from "@/lib/main-wam/karaoke";
import type { MainWamContext } from "./gate";
import { callsOf, fake, newRequest, type Query } from "./fake-db.test-helper";

/*
 * Karaoke Battle on the server: who may score the kelompok on stage (never their own, outside a kelompok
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
let state: { screen_mode: string; active_battle_id: string | null; voting_team: string | null; bod_weight_pct: number; include_standings?: boolean } | null;
let battleStatus = "berlangsung";
let votes: { battle_id: string; team_group_id: string; voter_id: string; is_bod: boolean; vocal: number; stage: number; teamwork: number }[] = [];
const has = (q: Query, name: string) => q.calls.some(call => call[0] === name);

function answer(q: Query) {
  switch (q.table) {
    case "mw_karaoke_battles":
      if (has(q, "update") || has(q, "insert") || has(q, "delete")) return { data: [] };
      return { data: [{ id: BATTLE, sort: 1, group_a_id: G_MERAH, group_b_id: G_BIRU, scheduled_time: "19.30", status: battleStatus }] };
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
    case "pw_roles": return { data: [{ employee_id: "e-bod-1" }, { employee_id: "e-bod-2" }] };
    default: return { data: [] };
  }
}

const as = (id: string, roles: string[] = []) => ({ viewer: { id, name: "Contoh", roles, group: null }, settings: {} }) as unknown as MainWamContext;
const scores = { vocal: 80, stage: 70, teamwork: 90 };

beforeEach(() => {
  newRequest(false);
  fake.answer = answer;
  state = { screen_mode: "vote", active_battle_id: BATTLE, voting_team: "a", bod_weight_pct: 60 };
  battleStatus = "berlangsung";
  votes = [];
});

describe("Karaoke vote rules", () => {
  it("refuses a vote for the voter's own kelompok on stage", async () => {
    await expect(server.voteKaraoke(as("e-merah-1"), { battleId: BATTLE, team: "a", ...scores })).rejects.toMatchObject({ status: 409, message: "Kelompokmu tidak menilai dirinya sendiri." });
    expect(votes).toEqual([]);
  });

  it("keeps one row per person per performance: sending again replaces it", async () => {
    await server.voteKaraoke(as("e-biru-1"), { battleId: BATTLE, team: "a", ...scores });
    const view = await server.voteKaraoke(as("e-biru-1"), { battleId: BATTLE, team: "a", vocal: 50, stage: 50, teamwork: 50 });
    expect(votes).toHaveLength(1);
    expect(votes[0]).toMatchObject({ battle_id: BATTLE, team_group_id: G_MERAH, voter_id: "e-biru-1", is_bod: false, vocal: 50 });
    expect(view.me?.mine).toEqual({ vocal: 50, stage: 50, teamwork: 50 });
    expect(view.counts).toEqual({ audience: 1, audienceTotal: 2, bod: 0, bodTotal: 2 });
  });

  it("stores a BOD's vote as the jury score; outside a kelompok only BOD may score", async () => {
    await server.voteKaraoke(as("e-bod-1", ["bod"]), { battleId: BATTLE, team: "a", ...scores });
    expect(votes[0]).toMatchObject({ voter_id: "e-bod-1", is_bod: true, team_group_id: G_MERAH });
    await expect(server.voteKaraoke(as("e-tamu-1"), { battleId: BATTLE, team: "a", ...scores })).rejects.toMatchObject({ status: 409, message: "Penilaian hanya untuk peserta kelompok dan BOD." });
  });

  it("refuses a vote for a team that is not being scored, or once the vote is closed", async () => {
    await expect(server.voteKaraoke(as("e-hijau-1"), { battleId: BATTLE, team: "b", ...scores })).rejects.toMatchObject({ status: 409 });
    state = { screen_mode: "jeda", active_battle_id: BATTLE, voting_team: null, bod_weight_pct: 60 };
    await expect(server.voteKaraoke(as("e-hijau-1"), { battleId: BATTLE, team: "a", ...scores })).rejects.toMatchObject({ status: 409 });
    expect(votes).toEqual([]);
  });
});

describe("Karaoke panitia steps", () => {
  const battle = (id: string, status: KaraokeBattle["status"], a: string, b: string): KaraokeBattle => ({ id, order: 0, time: "19.30", status, groupAId: a, groupBId: b, groupA: a, groupB: b });
  const groups = [{ id: "g1", name: "MERAH" }, { id: "g2", name: "BIRU" }, { id: "g3", name: "HIJAU" }, { id: "g4", name: "UNGU" }];
  const idle: KaraokeLive = { screenMode: "tim", activeBattleId: null, votingTeam: null };

  it("opens A, switches to B, finishes, then readies the next battle", () => {
    let s = { battles: [battle("k1", "menunggu", "g1", "g2"), battle("k2", "menunggu", "g3", "g4")], live: idle };
    s = applyKaraokeStep(s, { action: "vote_open", team: "a" }, { groups });
    expect(s.live).toEqual({ screenMode: "vote", activeBattleId: "k1", votingTeam: "a" });
    expect(() => applyKaraokeStep(s, { action: "next" }, { groups })).toThrow("Tutup vote dulu");
    s = applyKaraokeStep(s, { action: "vote_open", team: "b" }, { groups });
    s = applyKaraokeStep(s, { action: "finish" }, { groups });
    expect(s.battles[0].status).toBe("selesai");
    s = applyKaraokeStep(s, { action: "next" }, { groups });
    expect(s.live).toEqual({ screenMode: "vs", activeBattleId: "k2", votingTeam: null });
    expect(() => applyKaraokeStep(s, { action: "shuffle" }, { groups })).toThrow("terkunci");
  });

  it("saves the step to the battle and the live row", async () => {
    state = null;
    battleStatus = "menunggu";
    await server.controlKaraoke({ action: "vote_open", team: "a" });
    const battleUpdate = fake.queries.find(q => q.table === "mw_karaoke_battles" && has(q, "update"));
    expect(callsOf(battleUpdate!, "update")[0][0]).toMatchObject({ status: "berlangsung" });
    const live = fake.queries.find(q => q.table === "mw_karaoke_state" && has(q, "upsert"));
    expect(callsOf(live!, "upsert")[0][0]).toMatchObject({ id: 1, screen_mode: "vote", active_battle_id: BATTLE, voting_team: "a" });
    expect(callsOf(live!, "upsert")[0][0]).not.toHaveProperty("bod_weight_pct");
  });

  it("the pure rule agrees: no vote for the own kelompok", () => {
    const b = battle("k1", "berlangsung", "g1", "g2");
    const live: KaraokeLive = { screenMode: "vote", activeBattleId: "k1", votingTeam: "b" };
    expect(karaokeVoteRefusal({ battle: b, live, team: "b", voter: { groupId: "g2", isBod: false } })).toBe("Kelompokmu tidak menilai dirinya sendiri.");
    expect(karaokeVoteRefusal({ battle: b, live, team: "b", voter: { groupId: "g1", isBod: false } })).toBeNull();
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
});
