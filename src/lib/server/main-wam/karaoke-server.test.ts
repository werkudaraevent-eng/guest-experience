import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { applyKaraokeStep, favoritNames, favoritTally, favoritWinners, hideOrder, karaokePoints, karaokeVoteRefusal, movedTimes, placeText, PODIUM_PHONE_MS, podiumRanking, turnsOf, WHEEL_MS, wheelAt, wheelTurn, withRounds, type KaraokeLive, type KaraokeTurn, orderState, wheelMs } from "@/lib/main-wam/karaoke";
import type { MainWamContext } from "./gate";
import { callsOf, fake, newRequest, type Query } from "./fake-db.test-helper";

/*
 * Karaoke Night on the server: everyone gives every criterion 1 to 100; who may score the kelompok on stage (never its own, outside a kelompok
 * only BOD, only while that vote is open), one row per person per performance (sending again replaces
 * it), a BOD's row marked as the jury, the panitia's steps, and the Karaoke points of the Klasemen.
 * Made-up kelompok and people only.
 */

vi.mock("server-only", () => ({}));
vi.mock("./kunci", async () => (await import("./kunci.test-helper")).openLocks());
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
const { groupStandings, liveStandings } = await import("./klasemen");

const BATTLE = "00000000-0000-4000-a000-0000000000b1";
const SECOND = "00000000-0000-4000-a000-0000000000b2";
let pairedWith: string | null = null;
let state: { screen_mode: string; active_battle_id: string | null; voting_team: string | null; bod_weight_pct: number | null; include_standings?: boolean; shuffled_at?: string; criteria?: unknown } | null;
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
    expect((await liveStandings()).find(g => g.id === G_MERAH)?.scores.karaoke).toBe(800);
  });

  it("refuses a vote for a kelompok that is not being scored, or once the vote is closed", async () => {
    await expect(server.voteKaraoke(as("e-hijau-1"), { turnId: SECOND, ...four })).rejects.toMatchObject({ status: 409 });
    state = { screen_mode: "jeda", active_battle_id: BATTLE, voting_team: null, bod_weight_pct: 60 };
    await expect(server.voteKaraoke(as("e-hijau-1"), { turnId: BATTLE, ...four })).rejects.toMatchObject({ status: 409 });
    expect(votes).toEqual([]);
  });
});

describe("Karaoke's phones", () => {
  it("are read once for all that ask in the same second; my own score is read for me", async () => {
    await server.karaokeView(as("e-biru-1"));
    newRequest(false, { soon: true });
    await Promise.all([server.karaokeView(as("e-biru-1")), server.karaokeView(as("e-bod", ["bod"]))]);
    expect(fake.queries.map(q => q.table)).toEqual(["mw_karaoke_votes", "mw_karaoke_votes"]);
  });
});

describe("Karaoke panitia steps", () => {
  const groups = [{ id: "g1", name: "MERAH" }, { id: "g2", name: "BIRU" }, { id: "g3", name: "HIJAU" }];
  const turn = (id: string, groupId: string, time: string, status: KaraokeTurn["status"] = "menunggu"): KaraokeTurn => ({ id, order: Number(id.slice(1)), time, status, groupId, group: groups.find(g => g.id === groupId)!.name });
  const idle: KaraokeLive = { screenMode: "tim", activeId: null, voting: false };

  const three = [turn("k1", "g1", "20.20"), turn("k2", "g2", "20.24"), turn("k3", "g3", "20.28")];

  it("turns the wheel once, before the first performance, then goes from one kelompok to the next without it", () => {
    let s = { turns: three, live: idle };
    expect(() => applyKaraokeStep(s, { action: "vote_open" }, { groups })).toThrow("Panggil dulu kelompok");
    s = applyKaraokeStep(s, { action: "spin" }, { groups });
    expect(s).toEqual({ turns: three, live: { screenMode: "jadwal", activeId: null, voting: false } });
    for (const [i, id] of ["k1", "k2", "k3"].entries()) {
      s = applyKaraokeStep(s, { action: "next" }, { groups });
      expect(s.live).toEqual({ screenMode: "tampil", activeId: id, voting: false });
      s = applyKaraokeStep(s, { action: "vote_open" }, { groups });
      expect(s.live).toEqual({ screenMode: "vote", activeId: id, voting: true });
      expect(() => applyKaraokeStep(s, { action: "next" }, { groups })).toThrow("Tutup penilaian dulu");
      expect(() => applyKaraokeStep(s, { action: "spin" }, { groups })).toThrow("sebelum kelompok pertama dinilai");
      s = applyKaraokeStep(s, { action: "finish" }, { groups });
      if (i < 2) expect(() => applyKaraokeStep(s, { action: "podium", opened: 0 }, { groups })).toThrow("sesudah semua kelompok tampil");
    }
    expect(() => applyKaraokeStep(s, { action: "next" }, { groups })).toThrow("Semua kelompok sudah tampil.");
    expect(s.turns.map(t => t.group)).toEqual(["MERAH", "BIRU", "HIJAU"]);
    expect(applyKaraokeStep(s, { action: "podium", opened: 0 }, { groups })).toBe(s);
  });

  it("hides every kelompok that waits, in both rounds, and keeps the round of a hidden row", () => {
    const both = hideOrder([{ ...three[0], status: "selesai" }, ...three.slice(1), ...three.map((t, i) => ({ ...t, id: `u${i}`, time: `21.0${i}` }))]);
    expect(both.map(t => (t.hidden ? `${t.groupId}${t.group}` : t.group))).toEqual(["MERAH", "null", "null", "null", "null", "null"]);
    expect(withRounds(both).map(t => t.round)).toEqual([1, 1, 1, 2, 2, 2]);
  });

  it("draws the order without showing it: every kelompok the same chance, whoever was called stays", () => {
    const drawn = [0, 0.4, 0.8].map(chance => applyKaraokeStep({ turns: three, live: idle }, { action: "shuffle" }, { groups, random: () => chance }));
    for (const s of drawn) { expect(s.turns.map(t => t.groupId).sort()).toEqual(["g1", "g2", "g3"]); expect(s.live).toEqual(idle); }
    expect(new Set(drawn.map(s => s.turns.map(t => t.group).join())).size).toBe(3);
    const called = { ...idle, activeId: "k1" };
    expect(applyKaraokeStep({ turns: three, live: called }, { action: "shuffle" }, { groups, random: () => 0 }).turns.map(t => t.group)).toEqual(["MERAH", "HIJAU", "BIRU"]);
    let n = 0;
    const made = applyKaraokeStep({ turns: [], live: idle }, { action: "shuffle" }, { groups, random: () => 0, newId: () => `baru-${++n}` });
    expect(made.turns.map(t => `${t.id} ${t.time}`)).toEqual(["baru-1 20.20", "baru-2 20.24", "baru-3 20.28"]);
    expect(() => applyKaraokeStep({ turns: [], live: idle }, { action: "shuffle" }, { groups: groups.slice(0, 1) })).toThrow("paling sedikit dua");
  });

  it("draws no new order once the room knows it", () => {
    expect(() => applyKaraokeStep({ turns: three, live: idle }, { action: "shuffle" }, { groups, told: true })).toThrow("Urutan sudah diumumkan");
  });

  it("moves a waiting kelompok one place, never one already called", () => {
    const live = { ...idle, activeId: "k1" };
    expect(applyKaraokeStep({ turns: three, live }, { action: "turn_move", id: "k3", by: -1 }, { groups }).turns.map(t => t.group)).toEqual(["MERAH", "HIJAU", "BIRU"]);
    const state = { turns: three, live };
    expect(applyKaraokeStep(state, { action: "turn_move", id: "k2", by: -1 }, { groups })).toBe(state);
    expect(() => applyKaraokeStep(state, { action: "turn_move", id: "k1", by: 1 }, { groups })).toThrow("sudah dipanggil");
    expect([...movedTimes(three, "k3", 1)]).toEqual([["k3", "20.20"], ["k1", "20.24"], ["k2", "20.28"]]);
  });

  it("calls a kelompok out of turn: it takes the place now open, the others keep their order behind it", () => {
    const called = applyKaraokeStep({ turns: three, live: { ...idle, screenMode: "tampil", activeId: "k1" } }, { action: "next", id: "k3" }, { groups });
    expect(called.turns.map(t => t.group)).toEqual(["HIJAU", "MERAH", "BIRU"]);
    expect(called.live).toMatchObject({ screenMode: "tampil", activeId: "k1" });
  });

  it("starts the wheel once for two panitia pressing together, and changes no order", async () => {
    battleStatus = "menunggu";
    added = [{ id: SECOND, sort: 2, group_a_id: G_BIRU, group_b_id: null, scheduled_time: "20.48", status: "menunggu" }];
    state = { screen_mode: "tim", active_battle_id: null, voting_team: null, bod_weight_pct: 60 };
    await expect(server.controlKaraoke({ action: "next" })).rejects.toMatchObject({ status: 409, message: expect.stringContaining("Putar roda dulu") });
    await server.controlKaraoke({ action: "spin" });
    const writes = fake.queries.flatMap(q => (["upsert", "update"] as const).filter(name => has(q, name)).map(name => ({ table: q.table, row: callsOf(q, name)[0][0] })));
    expect(writes.map(w => w.table)).toEqual(["mw_karaoke_state"]);
    expect(writes[0].row).toMatchObject({ screen_mode: "jadwal", active_battle_id: null, voting_team: null, shuffled_at: expect.any(String) });
    newRequest(false);
    state = { ...state, screen_mode: "jadwal", shuffled_at: new Date().toISOString() };
    for (const action of ["spin", "next"] as const) await expect(server.controlKaraoke({ action })).rejects.toMatchObject({ status: 409, message: expect.stringContaining("Roda masih berputar") });
  });

  it("tells nobody but the panitia the order before the wheel, only the stage screen while it turns, and everyone after", async () => {
    battleStatus = "menunggu";
    added = [{ id: SECOND, sort: 2, group_a_id: G_BIRU, group_b_id: null, scheduled_time: "20.48", status: "menunggu" }];
    const names = (view: { turns: KaraokeTurn[] }) => view.turns.map(t => t.group);
    const seen = async (ago: number | null) => {
      newRequest(false);
      state = { screen_mode: "jadwal", active_battle_id: null, voting_team: null, bod_weight_pct: 60, ...(ago === null ? {} : { shuffled_at: new Date(Date.now() - ago).toISOString() }) };
      const phone = await server.karaokeView(as("e-biru-1"));
      if (phone.order !== "terbuka") expect(JSON.stringify(phone.turns)).not.toMatch(/MERAH|BIRU|0000a[12]"/);
      return [phone.order, names(phone), names(await server.karaokeStage(true)), names(await server.karaokeStage(false)), names(await server.karaokeControlView())];
    };
    const all = ["MERAH", "BIRU"], none = ["", ""];
    expect(await seen(null)).toEqual(["tertutup", none, none, none, all]);
    expect(await seen(0)).toEqual(["roda", none, none, all, all]);
    // The wheel is over, but no stage screen has read the whole order yet: a phone still waits.
    expect(await seen(wheelMs(2) + 50)).toEqual(["roda", none, none, all, all]);
  });

  it("gives a phone the order only a moment after a stage screen has read all of it, or once the first scoring opens", async () => {
    battleStatus = "menunggu";
    added = [{ id: SECOND, sort: 2, group_a_id: G_BIRU, group_b_id: null, scheduled_time: "20.48", status: "menunggu" }];
    const shuffled_at = new Date(Date.now() - 60_000).toISOString();
    state = { screen_mode: "jadwal", active_battle_id: null, voting_team: null, bod_weight_pct: 60, shuffled_at };
    let tv: { press: string; at: string } | null = null;
    fake.answer = q => (q.table === "pw_settings" ? { data: tv ? [{ key: "mwk_roda_tv", value: tv }] : [] } : answer(q));
    const phone = async () => { newRequest(false); return (await server.karaokeView(as("e-biru-1"))).order; };
    const late = async () => { newRequest(false); return (await server.karaokeControlView()).orderLate; };
    expect([await phone(), await late(), (await server.karaokeStage(false)).orderTold]).toEqual(["roda", true, shuffled_at]);
    expect((await server.karaokeStage(true)).orderTold).toBeNull();
    await server.noteStageOrder(shuffled_at);
    const [saved] = fake.queries.filter(q => q.table === "pw_settings" && has(q, "upsert")).map(q => callsOf(q, "upsert")[0][0] as { key: string; value: { press: string; at: string } });
    expect(saved).toMatchObject({ key: "mwk_roda_tv", value: { press: shuffled_at } });
    tv = saved.value;
    expect([await phone(), await late(), (await server.karaokeStage(false)).orderTold]).toEqual(["roda", false, null]);
    tv = { press: shuffled_at, at: new Date(Date.now() - PODIUM_PHONE_MS - 1).toISOString() };
    expect(await phone()).toBe("terbuka");
    // What a screen read of an earlier wheel does not count.
    tv = { ...tv, press: "2027-01-05T12:00:00Z" };
    expect(await phone()).toBe("roda");
    battleStatus = "berlangsung";
    state = { ...state, screen_mode: "vote", active_battle_id: BATTLE, voting_team: "a" };
    expect([await phone(), await late()]).toEqual(["terbuka", false]);
  });

  it("reads a saved pair as two performances, the second halfway to the next row", () => {
    const row = (id: string, time: string, a: string, b: string | null) => ({ id, time, groupAId: a, groupBId: b, status: "menunggu" as const });
    expect(turnsOf([row("r1", "20.40", "g1", "g2"), row("r2", "20.56", "g3", "g4"), row("r3", "21.12", "g5", "g6")]).map(t => `${t.time} ${t.groupId}`))
      .toEqual(["20.40 g1", "20.48 g2", "20.56 g3", "21.04 g4", "21.12 g5", "21.20 g6"]);
  });

  it("saves the step to the performance and the live row", async () => {
    state = { screen_mode: "vs", active_battle_id: BATTLE, voting_team: null, bod_weight_pct: 60, shuffled_at: "2026-01-05T13:00:00Z" };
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
    await server.controlKaraoke({ action: "turn_delete", id: `${BATTLE}-b` });
    expect(added).toEqual([{ id: SECOND, group_a_id: G_BIRU, group_b_id: null, scheduled_time: "20.44", status: "menunggu", sort: 2 }]);
    const saved = fake.queries.filter(q => q.table === "mw_karaoke_battles" && has(q, "delete")).at(-1)!;
    expect(callsOf(saved, "eq")).toContainEqual(["id", SECOND]);
  });

  it("asks to try again when another panitia split the pair at the same moment", async () => {
    battleStatus = "menunggu";
    const base = answer;
    fake.answer = q => (q.table === "mw_karaoke_battles" && has(q, "select") && !has(q, "update") ? { data: [{ id: BATTLE, sort: 1, group_a_id: G_MERAH, group_b_id: G_BIRU, scheduled_time: "20.40", status: "menunggu" }] } : base(q));
    await expect(server.controlKaraoke({ action: "spin" })).rejects.toMatchObject({ status: 409 });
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

  it("is added once, in the same order, and goes from waiting straight to done, never with scores", () => {
    let s = step({ turns: first, live }, { action: "second_add" });
    expect(s.turns.map(t => `${t.time} ${t.groupId}`)).toEqual(["20.40 g1", "20.48 g2", "21.06 g1", "21.14 g2"]);
    expect(() => step(s, { action: "second_add" })).toThrow("Putaran kedua sudah ada.");
    s = step(s, { action: "next" });
    expect(placeText(withRounds(s.turns), s.live.activeId!)).toBe("Putaran kedua, penampilan 1 dari 2");
    expect(() => step(s, { action: "vote_open" })).toThrow("Putaran kedua tidak dinilai.");
    s = step(s, { action: "finish" });
    expect(s.turns[2].status).toBe("selesai");
    expect(s.live).toMatchObject({ screenMode: "selesai", voting: false });
  });

  it("follows the order the wheel gives the first round", () => {
    const waiting = [turn("k1", "g1", "20.40"), turn("k2", "g2", "20.48"), turn("k3", "g1", "20.56"), turn("k4", "g2", "21.04")];
    expect(step({ turns: waiting, live: { ...live, activeId: null } }, { action: "next", id: "k2" }).turns.map(t => t.groupId)).toEqual(["g2", "g1", "g2", "g1"]);
  });

  it("is left out of the points, whatever is saved for it", async () => {
    const row = (battle_id: string, value: number) => ({ battle_id, team_group_id: G_MERAH, voter_id: "e-biru-1", is_bod: false, vocal: value, stage: value, creativity: value, teamwork: value });
    votes = [row(BATTLE, 80), row(SECOND, 40)];
    added = [{ id: SECOND, sort: 2, group_a_id: G_MERAH, group_b_id: null, scheduled_time: "21.30", status: "selesai" }];
    state = { screen_mode: "selesai", active_battle_id: SECOND, voting_team: null, bod_weight_pct: 60, include_standings: true };
    expect((await liveStandings()).find(g => g.id === G_MERAH)?.scores.karaoke).toBe(800);
  });
});

describe("Karaoke back to the start", () => {
  const groups = [{ id: "g1", name: "SATU" }, { id: "g2", name: "DUA" }];
  const turn = (id: string, groupId: string, time: string, status: KaraokeTurn["status"]): KaraokeTurn => ({ id, order: 0, time, status, groupId, group: groupId });

  it("puts everyone of the first round back in the same order, without the second round", () => {
    const turns = [turn("k1", "g2", "20.20", "selesai"), turn("k2", "g1", "20.24", "berlangsung"), turn("k3", "g2", "20.54", "menunggu")];
    const s = applyKaraokeStep({ turns, live: { screenMode: "vote", activeId: "k2", voting: true } }, { action: "reset" }, { groups });
    expect(s.turns.map(t => `${t.id} ${t.time} ${t.groupId} ${t.status}`)).toEqual(["k1 20.20 g2 menunggu", "k2 20.24 g1 menunggu"]);
    expect(s.live).toEqual({ screenMode: "tim", activeId: null, voting: false });
    expect(applyKaraokeStep(s, { action: "spin" }, { groups }).live.screenMode).toBe("jadwal");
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
    const writes = fake.queries.filter(q => q.table !== "pw_settings").flatMap(q => (["upsert", "update", "delete"] as const).filter(name => has(q, name)).map(name => ({ q, what: `${q.table} ${name}` })));
    expect(writes.map(w => w.what)).toEqual(["mw_karaoke_state upsert", "mw_karaoke_votes delete", "mw_karaoke_battles update"]);
    expect(callsOf(writes[0].q, "upsert")[0][0]).toMatchObject({ screen_mode: "tim", active_battle_id: null, voting_team: null, shuffled_at: null });
    expect(callsOf(writes[1].q, "in")).toEqual([["battle_id", [BATTLE]]]);
    expect(callsOf(writes[2].q, "update")[0][0]).toMatchObject({ status: "menunggu", group_a_id: G_MERAH, scheduled_time: "20.40" });
  });
});

describe("Karaoke's podium", () => {
  const vote = (battle_id: string, team: string, value: number) => ({ battle_id, team_group_id: team, voter_id: "e-hijau-1", is_bod: false, vocal: value, stage: value, creativity: value, teamwork: value });
  const KEY = "mwk_podium";
  let saved: Map<string, unknown>;
  beforeEach(() => {
    saved = new Map();
    battleStatus = "selesai";
    added = [{ id: SECOND, sort: 2, group_a_id: G_BIRU, group_b_id: null, scheduled_time: "20.48", status: "selesai" }];
    state = { screen_mode: "selesai", active_battle_id: SECOND, voting_team: null, bod_weight_pct: 60 };
    votes = [vote(BATTLE, G_MERAH, 70), vote(SECOND, G_BIRU, 90)];
    fake.answer = q => {
      if (q.table !== "pw_settings") return answer(q);
      if (has(q, "upsert")) { const row = callsOf(q, "upsert")[0][0] as { key: string; value: unknown }; saved.set(row.key, row.value); }
      const keys = [...callsOf(q, "in"), ...callsOf(q, "eq")].flatMap(([, wanted]) => wanted as string | string[]);
      if (has(q, "delete")) for (const key of keys) saved.delete(key);
      return { data: keys.filter(key => saved.has(key)).map(key => ({ key, value: saved.get(key) })) };
    };
  });
  const names = (podium: { rows: { rank: number; name: string }[] } | null | undefined) => podium?.rows.map(row => `${row.rank} ${row.name}`);
  const later = () => { newRequest(false); vi.setSystemTime(Date.now() + PODIUM_PHONE_MS + 1); };
  /** What the stage screen reads, which the server keeps (layarScreen). */
  const onStage = async () => { newRequest(false); const { podium } = await server.karaokeStage(false); await server.noteStagePodium(podium!); newRequest(false); return podium; };
  const onPhone = async () => { newRequest(false); return names((await server.karaokeView(as("e-biru-1"))).podium); };

  it("sends the stage screen only the places told, with their percent, and the panitia all of them", async () => {
    expect((await server.karaokeStage(false)).podium).toBeNull();
    expect(names((await server.controlKaraoke({ action: "podium", opened: 0 })).podium)).toEqual(["1 BIRU", "2 MERAH"]);
    expect(await onStage()).toMatchObject({ count: 2, opened: 0, rows: [] });
    await server.controlKaraoke({ action: "podium", opened: 1 });
    expect((await onStage())?.rows).toEqual([expect.objectContaining({ name: "MERAH", percent: 70 })]);
    // A late score does not turn the ranking around while it is being told.
    votes = [vote(BATTLE, G_MERAH, 99), vote(SECOND, G_BIRU, 90)];
    await server.controlKaraoke({ action: "podium", opened: 9 });
    expect(await onStage()).toMatchObject({ count: 2, opened: 3 });
    expect(names(await onStage())).toEqual(["1 BIRU", "2 MERAH"]);
    await server.controlKaraoke({ action: "podium", opened: null });
    expect(saved.has(KEY)).toBe(false);
  });

  it("never tells a phone a place the stage screen has not read, also when that screen is cut off or the presses are quick", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      await server.controlKaraoke({ action: "podium", opened: 0 });
      await onStage();
      later();
      await server.controlKaraoke({ action: "podium", opened: 1 });
      for (let i = 0; i < 3; i++) { later(); expect(await onPhone()).toEqual([]); }
      expect((await server.karaokeControlView()).podium?.screenLate).toBe(true);
      expect(names((await server.karaokeStage(true)).podium)).toEqual([]);
      // Pressed again before the screen had the last one: the phones still have neither.
      await server.controlKaraoke({ action: "podium", opened: 2 });
      later();
      expect(await onPhone()).toEqual([]);
      await onStage();
      expect(await onPhone()).toEqual([]);
      // A second reading, or a second screen, does not start the wait again.
      vi.setSystemTime(Date.now() + PODIUM_PHONE_MS - 1_000);
      await onStage();
      vi.setSystemTime(Date.now() + 1_000);
      expect(await onPhone()).toEqual(["1 BIRU", "2 MERAH"]);
      expect((await server.karaokeControlView()).podium?.screenLate).toBe(false);
    } finally { vi.useRealTimers(); }
  });

  it("leaves Karaoke out of the room's Klasemen until the podium was told, while Admin counts it", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      const points = async (read: typeof groupStandings) => { newRequest(false); return (await read()).find(g => g.id === G_BIRU)?.scores.karaoke; };
      const step = async (opened: number | null) => { newRequest(false); await server.controlKaraoke({ action: "podium", opened }); later(); };
      expect([await points(groupStandings), await points(liveStandings)]).toEqual([0, 900]);
      await step(1);
      await onStage();
      await step(null);
      expect(await points(groupStandings)).toBe(0);
      // The winner is pressed, but no stage screen has it.
      await step(2);
      expect(await points(groupStandings)).toBe(0);
      await onStage();
      expect(await points(groupStandings)).toBe(0);
      later();
      expect(await points(groupStandings)).toBe(900);
      await step(null);
      expect(await points(groupStandings)).toBe(900);
      newRequest(false);
      await server.controlKaraoke({ action: "reset" }, { testing: true });
      expect(saved.size).toBe(0);
    } finally { vi.useRealTimers(); }
  });

  it("waits for the last performance and for a score, and goes away with the next step", async () => {
    votes = [];
    await expect(server.controlKaraoke({ action: "podium", opened: 0 })).rejects.toMatchObject({ status: 409, message: expect.stringContaining("Belum ada nilai") });
    votes = [vote(BATTLE, G_MERAH, 70)];
    await server.controlKaraoke({ action: "podium", opened: 0 });
    expect(saved.has(KEY)).toBe(true);
    await server.controlKaraoke({ action: "screen", mode: "jeda" });
    expect(saved.has(KEY)).toBe(false);
    battleStatus = "menunggu";
    await expect(server.controlKaraoke({ action: "podium", opened: 0 })).rejects.toMatchObject({ status: 409, message: expect.stringContaining("semua kelompok tampil") });
  });

  it("gives the same result the same rank", () => {
    const groups = [{ id: "a", number: 1 }, { id: "b", number: 2 }, { id: "c", number: 3 }, { id: "d", number: 4 }];
    expect(podiumRanking(groups, new Map([["a", 700], ["b", 900], ["c", 900]])).map(row => `${row.rank}${row.id} ${row.percent}`)).toEqual(["1b 90", "1c 90", "3a 70", "4d null"]);
  });
});

describe("Karaoke's Penampilan Favorit", () => {
  const AGAIN: Record<string, string> = { [G_MERAH]: "00000000-0000-4000-a000-0000000000c1", [G_BIRU]: "00000000-0000-4000-a000-0000000000c2", [G_HIJAU]: "00000000-0000-4000-a000-0000000000c3" };
  type Pick = { battle_id: string; team_group_id: string; voter_id: string; updated_at: string };
  let saved: Map<string, unknown>;
  let picks: Pick[];
  let secondStatus: string;
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    saved = new Map();
    picks = [];
    secondStatus = "selesai";
    battleStatus = "selesai";
    added = [G_BIRU, G_HIJAU].map((group, i) => ({ id: `00000000-0000-4000-a000-0000000000d${i}`, sort: 2 + i, group_a_id: group, group_b_id: null, scheduled_time: `20.4${4 + i}`, status: "selesai" }));
    state = { screen_mode: "selesai", active_battle_id: null, voting_team: null, bod_weight_pct: 60, include_standings: true, shuffled_at: "2026-01-05T13:00:00Z" };
    fake.answer = q => {
      if (q.table === "mw_karaoke_battles" && has(q, "select")) return { data: [...(answer(q).data as object[]), ...[G_MERAH, G_BIRU, G_HIJAU].map((group, i) => ({ id: AGAIN[group], sort: 10 + i, group_a_id: group, group_b_id: null, scheduled_time: `21.0${i}`, status: secondStatus }))] };
      if (q.table === "mw_karaoke_votes") {
        if (has(q, "upsert")) { const row = callsOf(q, "upsert")[0][0] as Pick; picks = [...picks.filter(p => p.voter_id !== row.voter_id || p.battle_id !== row.battle_id), row]; return { data: [] }; }
        const match = (p: object) => callsOf(q, "eq").every(([column, value]) => (p as Record<string, unknown>)[column as string] === value) && callsOf(q, "in").every(([column, values]) => (values as unknown[]).includes((p as Record<string, unknown>)[column as string]));
        if (has(q, "delete")) { picks = picks.filter(p => !match(p)); return { data: [] }; }
        return { data: [...votes, ...picks].filter(match) };
      }
      if (q.table !== "pw_settings") return answer(q);
      if (has(q, "upsert")) { const row = callsOf(q, "upsert")[0][0] as { key: string; value: unknown }; saved.set(row.key, row.value); }
      const keys = [...callsOf(q, "in"), ...callsOf(q, "eq")].flatMap(([, wanted]) => wanted as string | string[]);
      if (has(q, "delete")) for (const key of keys) saved.delete(key);
      return { data: keys.filter(key => saved.has(key)).map(key => ({ key, value: saved.get(key) })) };
    };
  });
  afterEach(() => { vi.useRealTimers(); });
  const later = (ms = PODIUM_PHONE_MS + 1) => { newRequest(false); vi.setSystemTime(Date.now() + ms); };
  const step = async (to: "buka" | "tutup" | "umumkan" | "sembunyi") => { later(10); return (await server.controlKaraoke({ action: "favorit", step: to })).favorit; };
  const pick = async (who: string, group: string, roles: string[] = []) => { later(10); return (await server.voteFavorit(as(who, roles), group)).favorit; };
  const phone = async () => { newRequest(false); return (await server.karaokeView(as("e-biru-1"))).favorit!; };
  const stage = async () => { newRequest(false); return (await server.karaokeStage(false)).favorit!; };

  it("opens only after everyone sang twice, and takes votes only while open", async () => {
    secondStatus = "menunggu";
    await expect(step("buka")).rejects.toMatchObject({ status: 409, message: expect.stringContaining("semua kelompok tampil di putaran kedua") });
    secondStatus = "selesai";
    await expect(pick("e-biru-1", G_MERAH)).rejects.toMatchObject({ status: 409 });
    await expect(step("tutup")).rejects.toMatchObject({ status: 409 });
    await step("buka");
    await expect(step("umumkan")).rejects.toMatchObject({ status: 409, message: "Tutup vote Favorit dulu." });
    await step("tutup");
    await expect(pick("e-biru-1", G_MERAH)).rejects.toMatchObject({ status: 409 });
    await expect(step("umumkan")).rejects.toMatchObject({ status: 409, message: expect.stringContaining("Belum ada yang memilih") });
  });

  it("counts one pick per person, never for the own kelompok, a BOD's like any other", async () => {
    await step("buka");
    for (const roles of [[], ["bod"]]) await expect(pick("e-merah-1", G_MERAH, roles)).rejects.toMatchObject({ status: 409, message: "Kelompokmu sendiri tidak bisa dipilih." });
    await expect(pick("e-tamu-1", G_MERAH)).rejects.toMatchObject({ status: 409, message: "Vote ini hanya untuk peserta kelompok dan BOD." });
    await pick("e-biru-1", G_HIJAU);
    expect(await pick("e-biru-1", G_MERAH)).toMatchObject({ mine: G_MERAH, voted: 1, total: 6 });
    expect(picks.map(p => p.team_group_id)).toEqual([G_MERAH]);
    await pick("e-merah-1", G_HIJAU);
    expect(await pick("e-bod-1", G_MERAH, ["bod"])).toMatchObject({ voted: 3, winners: [] });
    expect((await stage()).tally).toBeUndefined();
    expect((await server.karaokeControlView()).favorit?.tally).toBeUndefined();
    expect((await step("tutup"))?.tally?.map(row => `${row.name} ${row.votes} ${row.percent}`)).toEqual(["MERAH 2 66.7", "HIJAU 1 33.3", "BIRU 0 0"]);
  });

  it("changes nothing in the points, the counts or the podium", async () => {
    votes = [BATTLE, "00000000-0000-4000-a000-0000000000d0"].map((battle_id, i) => ({ battle_id, team_group_id: [G_MERAH, G_BIRU][i], voter_id: "e-hijau-1", is_bod: false, vocal: 70 + i * 20, stage: 70 + i * 20, creativity: 70 + i * 20, teamwork: 70 + i * 20 }));
    const points = async () => { newRequest(false); return (await liveStandings()).map(g => `${g.name} ${g.scores.karaoke}`); };
    const before = await points();
    await step("buka");
    for (const who of ["e-biru-1", "e-hijau-1"]) await pick(who, G_MERAH);
    expect(await points()).toEqual(before);
    await expect(server.controlKaraoke({ action: "podium", opened: 0 })).rejects.toMatchObject({ status: 409, message: expect.stringContaining("Tutup vote Favorit") });
    await step("tutup");
    newRequest(false);
    const { podium, favorit } = await server.controlKaraoke({ action: "podium", opened: 9 });
    expect(podium?.rows.slice(0, 2).map(row => `${row.rank} ${row.name}`)).toEqual(["1 BIRU", "2 MERAH"]);
    expect(favorit).toMatchObject({ phase: "tutup", onScreen: false });
    await expect(step("umumkan")).rejects.toMatchObject({ status: 409, message: "Tutup podium dulu." });
  });

  it("tells a phone the winner only a moment after a stage screen has read it, and keeps it", async () => {
    await step("buka");
    await pick("e-biru-1", G_MERAH);
    await step("tutup");
    await step("umumkan");
    for (let i = 0; i < 3; i++) { later(); expect(await phone()).toMatchObject({ phase: "tutup", winners: [] }); }
    expect((await server.karaokeControlView()).favorit?.screenLate).toBe(true);
    const shown = await stage();
    expect(shown.winners).toEqual([{ id: G_MERAH, number: 1, name: "MERAH", votes: 1, percent: 100 }]);
    await server.noteStageFavorit(shown);
    expect((await phone()).winners).toEqual([]);
    later();
    expect((await phone()).winners.map(row => row.name)).toEqual(["MERAH"]);
    await expect(step("buka")).rejects.toMatchObject({ status: 409 });
    await server.controlKaraoke({ action: "screen", mode: "jeda" });
    expect(await stage()).toMatchObject({ onScreen: false });
    expect((await phone()).winners.map(row => row.name)).toEqual(["MERAH"]);
    newRequest(false);
    await server.controlKaraoke({ action: "reset" }, { testing: true });
    expect(saved.size).toBe(0);
  });

  it("shares the award between the same number of votes", () => {
    const teams = [{ id: "a", number: 1, name: "SATU" }, { id: "b", number: 2, name: "DUA" }, { id: "c", number: 3, name: "TIGA" }];
    const vote = (voter: string, group: string, minute: number) => ({ voter, group, at: `2026-01-05T14:0${minute}:00Z` });
    const { voted, tally } = favoritTally([vote("x", "c", 1), vote("x", "b", 2), vote("y", "a", 1)], teams);
    expect([voted, favoritNames(favoritWinners(tally))]).toEqual([2, "SATU dan DUA"]);
    expect(favoritWinners(favoritTally([], teams).tally)).toEqual([]);
  });
});

describe("The wheel that tells the order", () => {
  it("tells one place a spin, the last one without a spin, and is over when phones may tell", () => {
    const { lead, spin, hold } = WHEEL_MS, one = spin + hold;
    expect(wheelAt(0, 6)).toMatchObject({ phase: "siap", told: 0, left: lead });
    expect(wheelAt(lead, 6)).toMatchObject({ phase: "putar", told: 0, into: 0, left: spin });
    expect(wheelAt(lead + spin, 6)).toMatchObject({ phase: "henti", told: 1, left: hold });
    expect(wheelAt(lead + one, 6)).toMatchObject({ phase: "putar", told: 1 });
    expect(wheelMs(6)).toBe(lead + 5 * one);
    expect(wheelAt(wheelMs(6), 6)).toMatchObject({ phase: "selesai", told: 6, left: null });
    const at = new Date(0).toISOString();
    expect([orderState(null, 0, 6), orderState(at, wheelMs(6) - 1, 6), orderState(at, wheelMs(6), 6)]).toEqual(["tertutup", "roda", "terbuka"]);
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
    const standings = await liveStandings();
    expect(standings.find(g => g.id === G_MERAH)?.scores.karaoke).toBe(855);
    expect(standings.find(g => g.id === G_BIRU)?.scores.karaoke).toBe(0);
  });

  it("counts every vote the same once the saved share is empty", async () => {
    votes = [vote(G_MERAH, "e-biru-1", false, 80), vote(G_MERAH, "e-hijau-1", false, 70), vote(G_MERAH, "e-bod-1", true, 90)];
    state = { screen_mode: "selesai", active_battle_id: BATTLE, voting_team: null, bod_weight_pct: null, include_standings: true };
    expect((await liveStandings()).find(g => g.id === G_MERAH)?.scores.karaoke).toBe(800);
  });
});
