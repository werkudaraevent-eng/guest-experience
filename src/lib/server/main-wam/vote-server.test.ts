import { beforeEach, describe, expect, it, vi } from "vitest";
import { ballotProblem, isOwnOption, pickSession, PLAIN_VOTE, STAGE_VOTE, topThree } from "@/lib/main-wam/vote";
import type { MainWamContext } from "./gate";
import { callsOf, fake, newRequest, type Answer, type Query } from "./fake-db.test-helper";

/*
 * Vote umum on the server (21b): which session a person sees, the ballot rules (one per person per
 * session, every option scored, never the own kelompok, only while open and before its time ends),
 * Buka and Tutup by the panitia, and the board (count of voters, three winners without scores).
 * Made-up people and kelompok only.
 */

vi.mock("server-only", () => ({}));
vi.mock("./kunci", async () => (await import("./kunci.test-helper")).openLocks());
vi.mock("react", async original => (await import("./fake-db.test-helper")).reactMock(original as () => Promise<typeof import("react")>));
vi.mock("../supabase/admin", async () => (await import("./fake-db.test-helper")).supabaseMock());
const demo = vi.hoisted(() => ({ on: false }));
vi.mock("./demo", () => ({ demoOn: async () => demo.on }));

const notes = vi.hoisted(() => ({ sent: [] as Record<string, unknown>[] }));
vi.mock("./notes", () => ({ trySendMainWamNote: async (note: Record<string, unknown>) => { notes.sent.push(note); return 1; } }));

const server = await import("./vote");

const S1 = "00000000-0000-4000-a000-000000000501";
const S2 = "00000000-0000-4000-a000-000000000502";
const OA = "00000000-0000-4000-a000-0000000005a1";
const OB = "00000000-0000-4000-a000-0000000005b1";
const OC = "00000000-0000-4000-a000-0000000005c1";
const OD = "00000000-0000-4000-a000-0000000005d1";
const NOW = new Date("2027-01-06T13:00:00Z"); // 20.00 WIB

type Session = { id: string; title: string; description: string; duration_min: number; status: string; opens_at: string | null; closes_at: string | null; include_standings: boolean; settings?: unknown; active_option_id?: string | null };
let sessions: Session[] = [];
let ballots: { session_id: string; option_id: string; voter_id: string; score: number; is_bod?: boolean; marks?: Record<string, number> }[] = [];
let jury: string[] = [];
let staff: { id: string; department: string; position: string }[] = [];
let settled = true; // migration 202612260021 has run
let missing: Answer["error"] | null = null;
let upsertError: Answer["error"] | null = null;
const options = [
  { id: OA, session_id: S1, label: "Tim Bintang", sort: 0 },
  { id: OB, session_id: S1, label: "Tim Samudra", sort: 1 },
  { id: OC, session_id: S1, label: "Tim Rimba", sort: 2 },
  { id: OD, session_id: S1, label: "Tim Awan", sort: 3 },
];

const viewer = (over: Record<string, unknown> = {}) => ({
  id: "p1", name: "Rani", roles: ["peserta"], position: "Staff", group: { id: "g1", number: 1, name: "BINTANG", coordinator: false, size: 10 }, ...over,
});
const contextOf = (over: Record<string, unknown> = {}) => ({ viewer: viewer(over), settings: { migrated: true } }) as unknown as MainWamContext;

const has = (q: Query, name: string) => q.calls.some(call => call[0] === name);
const eqValue = (q: Query, column: string) => callsOf(q, "eq").find(args => args[0] === column)?.[1];

function answer(q: Query): Answer {
  if (!settled && callsOf(q, "select").some(([columns]) => /settings|active_option_id|marks/.test(String(columns)))) return { error: { code: "42703", message: "column does not exist" } };
  if (missing && q.table === "mw_vote_sessions") return { error: missing };
  switch (q.table) {
    case "mw_vote_sessions": {
      if (has(q, "update")) {
        const id = eqValue(q, "id");
        const needs = eqValue(q, "status");
        const row = sessions.find(s => s.id === id && (needs === undefined || s.status === needs));
        if (row) Object.assign(row, callsOf(q, "update")[0][0] as object);
        return { data: row ? [{ id: row.id }] : [] };
      }
      const id = eqValue(q, "id");
      return { data: id ? sessions.filter(s => s.id === id) : sessions };
    }
    case "mw_vote_options": return { data: options };
    case "mw_vote_ballots": {
      if (has(q, "upsert")) {
        if (upsertError) return { error: upsertError };
        const rows = callsOf(q, "upsert")[0][0] as typeof ballots;
        for (const row of rows) {
          ballots = ballots.filter(b => !(b.session_id === row.session_id && b.option_id === row.option_id && b.voter_id === row.voter_id));
          ballots.push({ session_id: row.session_id, option_id: row.option_id, voter_id: row.voter_id, score: row.score, is_bod: row.is_bod, ...(row.marks ? { marks: row.marks } : {}) });
        }
        return { data: null };
      }
      const voter = eqValue(q, "voter_id");
      return { data: ballots.filter(b => voter === undefined || b.voter_id === voter) };
    }
    case "mw_group_members": return { data: [], count: 12 };
    case "employees": return { data: staff };
    case "pw_roles": return { data: jury.map(employee_id => ({ employee_id })) };
  }
  return { data: [] };
}

const open = (over: Partial<Session> = {}): Session => ({
  id: S1, title: "Kostum terbaik", description: "Nilai kostum tiap tim.", duration_min: 10, status: "dibuka",
  opens_at: "2027-01-06T12:55:00Z", closes_at: "2027-01-06T13:05:00Z", include_standings: false, ...over,
});
const scoresFor = (...ids: string[]) => ids.map((optionId, i) => ({ optionId, score: (i % 5) + 1 }));

beforeEach(() => {
  newRequest(false);
  fake.answer = answer;
  demo.on = false;
  notes.sent = [];
  missing = null;
  upsertError = null;
  ballots = [];
  jury = [];
  staff = [];
  settled = true;
  sessions = [open(), { ...open({ id: S2, title: "Ide terbaik", status: "menunggu", opens_at: null, closes_at: null }) }];
});

describe("the pure rules", () => {
  it("picks the open session, else the next waiting one, else none", () => {
    const list = [
      { id: "a", status: "selesai" as const, closesAt: null },
      { id: "b", status: "menunggu" as const, closesAt: null },
      { id: "c", status: "dibuka" as const, closesAt: "2027-01-06T13:05:00Z" },
    ];
    expect(pickSession(list, NOW)?.id).toBe("c");
    expect(pickSession(list, new Date("2027-01-06T13:06:00Z"))?.id).toBe("b");
    expect(pickSession([list[0]], NOW)).toBeNull();
  });

  it("knows the own kelompok by name or number, with or without Tim", () => {
    const group = { number: 3, name: "Samudra" };
    expect(isOwnOption("Tim Samudra", group)).toBe(true);
    expect(isOwnOption("SAMUDRA", group)).toBe(true);
    expect(isOwnOption("Kelompok 3", group)).toBe(true);
    expect(isOwnOption("Tim Rimba", group)).toBe(false);
    expect(isOwnOption("Tim Samudra", null)).toBe(false);
  });

  it("refuses a ballot before opening, after closing, after its time, half filled, twice for one option, or for the own kelompok", () => {
    const ballot = [{ id: OB, label: "B" }, { id: OC, label: "C" }];
    const openNow = { status: "dibuka" as const, closesAt: "2027-01-06T13:05:00Z" };
    expect(ballotProblem(openNow, ballot, [OA], scoresFor(OB, OC), NOW)).toBeNull();
    expect(ballotProblem({ status: "menunggu", closesAt: null }, ballot, [], scoresFor(OB, OC), NOW)).toBe("Vote ini belum dibuka.");
    expect(ballotProblem({ status: "selesai", closesAt: null }, ballot, [], scoresFor(OB, OC), NOW)).toBe("Vote ini sudah ditutup.");
    expect(ballotProblem(openNow, ballot, [], scoresFor(OB, OC), new Date("2027-01-06T13:05:01Z"))).toBe("Vote ini sudah ditutup.");
    expect(ballotProblem(openNow, ballot, [], scoresFor(OB), NOW)).toBe("Beri nilai untuk setiap pilihan.");
    expect(ballotProblem(openNow, ballot, [], scoresFor(OB, OB), NOW)).toBe("Setiap pilihan hanya dinilai sekali.");
    expect(ballotProblem(openNow, ballot, [OA], scoresFor(OA, OB, OC), NOW)).toBe("Kelompokmu sendiri tidak bisa dinilai.");
  });

  it("ranks three winners by average score, names only", () => {
    const opts = options.map(o => ({ id: o.id, label: o.label, sort: o.sort }));
    const winners = topThree(opts, [
      { optionId: OA, score: 3 }, { optionId: OA, score: 3 },
      { optionId: OB, score: 5 }, { optionId: OB, score: 4 },
      { optionId: OC, score: 2 },
      { optionId: OD, score: 4 }, { optionId: OD, score: 4 },
    ]);
    expect(winners).toEqual(["Tim Samudra", "Tim Awan", "Tim Bintang"]);
  });
});

describe("a participant", () => {
  it("sees the open session without their own kelompok, and their earlier scores", async () => {
    ballots = [{ session_id: S1, option_id: OB, voter_id: "p1", score: 4 }];
    const view = await server.voteForMe(contextOf(), NOW);
    expect(view.vote?.id).toBe(S1);
    expect(view.vote?.status).toBe("dibuka");
    expect(view.vote?.options.map(o => o.id)).toEqual([OB, OC, OD]);
    expect(view.vote?.ownLeftOut).toBe(true);
    expect(view.vote?.mine).toEqual({ [OB]: 4 });
  });

  it("sees the next session once the open one has run out of time, and nothing when none is left", async () => {
    expect((await server.voteForMe(contextOf(), new Date("2027-01-06T13:10:00Z"))).vote?.id).toBe(S2);
    sessions = [open({ status: "selesai" })];
    expect((await server.voteForMe(contextOf(), NOW)).vote).toBeNull();
  });

  it("casts one ballot per session; a second one replaces the first", async () => {
    await server.castBallot(contextOf(), { sessionId: S1, scores: scoresFor(OB, OC, OD) }, NOW);
    await server.castBallot(contextOf(), { sessionId: S1, scores: [{ optionId: OB, score: 5 }, { optionId: OC, score: 5 }, { optionId: OD, score: 5 }] }, NOW);
    expect(ballots.filter(b => b.voter_id === "p1")).toHaveLength(3);
    expect(ballots.every(b => b.score === 5)).toBe(true);
    const upsert = fake.queries.find(q => q.table === "mw_vote_ballots" && has(q, "upsert"))!;
    expect(callsOf(upsert, "upsert")[0][1]).toEqual({ onConflict: "session_id,option_id,voter_id" });
  });

  it("marks a BOD juror's ballot", async () => {
    await server.castBallot(contextOf({ roles: ["bod"], group: null }), { sessionId: S1, scores: scoresFor(OA, OB, OC, OD) }, NOW);
    const upsert = fake.queries.find(q => q.table === "mw_vote_ballots" && has(q, "upsert"))!;
    expect((callsOf(upsert, "upsert")[0][0] as { is_bod: boolean }[]).every(row => row.is_bod)).toBe(true);
  });

  it("refuses the own kelompok, a closed or waiting session, one past its time, and someone outside the kelompok", async () => {
    await expect(server.castBallot(contextOf(), { sessionId: S1, scores: scoresFor(OA, OB, OC, OD) }, NOW)).rejects.toMatchObject({ status: 409, message: "Kelompokmu sendiri tidak bisa dinilai." });
    await expect(server.castBallot(contextOf(), { sessionId: S2, scores: scoresFor(OB, OC, OD) }, NOW)).rejects.toMatchObject({ status: 409, message: "Vote ini belum dibuka." });
    await expect(server.castBallot(contextOf(), { sessionId: S1, scores: scoresFor(OB, OC, OD) }, new Date("2027-01-06T13:05:30Z"))).rejects.toMatchObject({ status: 409, message: "Vote ini sudah ditutup." });
    sessions[0].status = "selesai";
    await expect(server.castBallot(contextOf(), { sessionId: S1, scores: scoresFor(OB, OC, OD) }, NOW)).rejects.toMatchObject({ status: 409 });
    await expect(server.castBallot(contextOf({ group: null }), { sessionId: S1, scores: scoresFor(OB, OC, OD) }, NOW)).rejects.toMatchObject({ status: 403 });
    await expect(server.castBallot(contextOf({ position: "Intern" }), { sessionId: S1, scores: scoresFor(OB, OC, OD) }, NOW)).rejects.toMatchObject({ status: 403 });
    expect(fake.queries.some(q => has(q, "upsert"))).toBe(false);
  });

  it("reads the database's closing guard as closed", async () => {
    upsertError = { code: "P0001", message: "VOTE_CLOSED" };
    await expect(server.castBallot(contextOf(), { sessionId: S1, scores: scoresFor(OB, OC, OD) }, NOW)).rejects.toMatchObject({ status: 409, message: "Vote ini sudah ditutup." });
  });

  it("before the migration: nothing to see, and the sample only in Mode demo", async () => {
    missing = { code: "42P01", message: "relation \"mw_vote_sessions\" does not exist" };
    expect(await server.voteForMe(contextOf(), NOW)).toEqual({ vote: null, migrated: false, demo: false });
    demo.on = true;
    const sample = await server.voteForMe(contextOf(), NOW);
    expect(sample.demo).toBe(true);
    expect(sample.vote?.options.length).toBeGreaterThan(0);
  });
});

describe("the panitia", () => {
  it("opens a session for its duration and refuses a second open one", async () => {
    sessions[0].status = "menunggu";
    sessions[0].closes_at = null;
    const board = await server.controlVote({ id: S1, action: "buka" }, NOW);
    expect(sessions[0].status).toBe("dibuka");
    expect(sessions[0].closes_at).toBe("2027-01-06T13:10:00.000Z");
    expect(board.sessions.find(s => s.id === S1)?.status).toBe("dibuka");
    await expect(server.controlVote({ id: S2, action: "buka" }, NOW)).rejects.toMatchObject({ status: 409, message: "Tutup dulu vote yang sedang dibuka." });
    await expect(server.controlVote({ id: S1, action: "buka" }, NOW)).rejects.toMatchObject({ status: 409 });
  });

  it("tells everyone once when a vote opens, and not when that is refused or for Tambah and Tutup", async () => {
    sessions[0].status = "menunggu";
    sessions[0].closes_at = null;
    await server.controlVote({ id: S1, action: "buka" }, NOW);
    const note = {
      kind: "kuis", title: "Vote sudah dibuka", body: "Kostum terbaik. Terbuka 10 menit. Ketuk untuk memberi nilai.",
      to: { audience: { type: "semua" } }, link: "/wam2026/game/vote", by: null, tag: `game-${S1}`, pushTtl: 600,
    };
    expect(notes.sent).toEqual([note]);
    await expect(server.controlVote({ id: S1, action: "buka" }, NOW)).rejects.toMatchObject({ status: 409 });
    await expect(server.controlVote({ id: S2, action: "buka" }, NOW)).rejects.toMatchObject({ status: 409 });
    await server.controlVote({ id: S1, action: "tambah" }, NOW);
    await server.controlVote({ id: S1, action: "tutup" }, NOW);
    expect(notes.sent).toEqual([note]);
  });

  it("names no minutes for a vote judged in turns, which has no countdown", async () => {
    sessions[0] = { ...open(), status: "menunggu", closes_at: null, settings: STAGE_VOTE };
    await server.controlVote({ id: S1, action: "buka" }, NOW);
    expect(notes.sent[0]).toMatchObject({ body: "Kostum terbaik. Ketuk untuk memberi nilai." });
    expect(notes.sent[0].pushTtl).toBeUndefined();
  });

  it("closes an open session and then shows the count and three winners, never a score", async () => {
    ballots = [
      { session_id: S1, option_id: OB, voter_id: "p1", score: 5 }, { session_id: S1, option_id: OC, voter_id: "p1", score: 2 },
      { session_id: S1, option_id: OA, voter_id: "p2", score: 4 }, { session_id: S1, option_id: OC, voter_id: "p2", score: 3 },
      { session_id: S1, option_id: OD, voter_id: "p3", score: 1 },
    ];
    const before = await server.voteBoard(NOW);
    expect(before.sessions[0]).toMatchObject({ status: "dibuka", voters: 3, winners: [] });
    expect(before.totalVoters).toBe(12);
    const board = await server.controlVote({ id: S1, action: "tutup" }, NOW);
    expect(sessions[0].status).toBe("selesai");
    expect(board.sessions[0]).toMatchObject({ status: "selesai", voters: 3, winners: ["Tim Samudra", "Tim Bintang", "Tim Rimba"] });
    expect(JSON.stringify(board)).not.toContain("score");
    await expect(server.controlVote({ id: S1, action: "tutup" }, NOW)).rejects.toMatchObject({ status: 409 });
    await expect(server.controlVote({ id: S2, action: "tutup" }, NOW)).rejects.toMatchObject({ status: 409, message: "Vote ini belum dibuka." });
  });

  it("Tambah gives an open countdown five more minutes, once per closing time, and nothing else", async () => {
    await server.controlVote({ id: S1, action: "tambah" }, NOW);
    expect(sessions[0]).toMatchObject({ status: "dibuka", closes_at: "2027-01-06T13:10:00.000Z" });
    const guard = fake.queries.find(q => q.table === "mw_vote_sessions" && has(q, "update"))!;
    expect(eqValue(guard, "closes_at")).toBe("2027-01-06T13:05:00Z");
    await expect(server.controlVote({ id: S2, action: "tambah" }, NOW)).rejects.toMatchObject({ status: 409 });
    await expect(server.controlVote({ id: S1, action: "tambah" }, new Date("2027-01-06T13:11:00Z"))).rejects.toMatchObject({ status: 409, message: "Vote ini sudah ditutup." });
  });

  it("an open vote keeps its way of judging when it is changed from the phone", async () => {
    const input = { id: S1, title: "Kostum", description: "", durationMin: 10, options: [{ label: "A" }, { label: "B" }], settings: { ...PLAIN_VOTE, turns: true, bodWeight: 60 } };
    await expect(server.saveVote(input, NOW)).rejects.toMatchObject({ status: 409, message: "Tutup vote ini dulu sebelum mengubah cara menilainya." });
    expect(fake.queries.some(q => has(q, "update") || has(q, "insert"))).toBe(false);
  });

  it("answers 404 for an unknown session", async () => {
    await expect(server.controlVote({ id: "00000000-0000-4000-a000-000000000599", action: "buka" }, NOW)).rejects.toMatchObject({ status: 404 });
  });
});

describe("the open vote for Beranda's card", () => {
  it("shows the open session to a member until they voted, and nothing once its time is over", async () => {
    expect(await server.openVoteFor(contextOf(), NOW)).toEqual({ id: S1, title: "Kostum terbaik", closesAt: "2027-01-06T13:05:00Z" });
    expect(await server.openVoteFor(contextOf(), new Date("2027-01-06T13:06:00Z"))).toBeNull();
    ballots = [{ session_id: S1, option_id: OB, voter_id: "p1", score: 4 }];
    expect(await server.openVoteFor(contextOf(), NOW)).toBeNull();
    expect(await server.openVoteFor(contextOf({ id: "p2" }), NOW)).not.toBeNull();
  });

  it("is for those who may vote: a BOD juror without a kelompok yes, someone without a kelompok no", async () => {
    expect(await server.openVoteFor(contextOf({ group: null }), NOW)).toBeNull();
    expect(await server.openVoteFor(contextOf({ group: null, roles: ["bod"] }), NOW)).not.toBeNull();
  });
});

describe("a vote with its own settings", () => {
  const criteria = { even: false, list: [{ id: "k1", label: "Suara", weight: 75 }, { id: "k2", label: "Gerak", weight: 25 }] };
  const turns = (over: Partial<Session> = {}) => open({ closes_at: null, settings: { turns: true, bodWeight: 60, criteria }, active_option_id: null, ...over });
  const marks = (k1: number, k2: number) => ({ k1, k2 });

  it("in turns: opens without a countdown, judges only the option open now, and moves on", async () => {
    sessions = [turns({ status: "menunggu" })];
    await server.controlVote({ id: S1, action: "buka" }, NOW);
    expect(sessions[0]).toMatchObject({ status: "dibuka", closes_at: null, active_option_id: null });
    expect((await server.voteForMe(contextOf(), NOW)).vote).toMatchObject({ turns: true, active: null, options: [] });

    await server.controlVote({ id: S1, action: "giliran", optionId: OB }, NOW);
    const view = (await server.voteForMe(contextOf(), NOW)).vote!;
    expect(view.active).toMatchObject({ id: OB, own: false });
    expect(view.options.map(o => o.id)).toEqual([OB]);
    expect(view.criteria).toEqual([{ id: "k1", label: "Suara", weight: 75 }, { id: "k2", label: "Gerak", weight: 25 }]);
    await expect(server.castBallot(contextOf(), { sessionId: S1, scores: [{ optionId: OC, marks: marks(5, 5) }] }, NOW)).rejects.toMatchObject({ status: 409 });
    await expect(server.castBallot(contextOf(), { sessionId: S1, scores: [{ optionId: OB, marks: { k1: 5 } }] }, NOW)).rejects.toMatchObject({ status: 409, message: "Beri nilai untuk setiap kriteria." });
    await server.castBallot(contextOf(), { sessionId: S1, scores: [{ optionId: OB, marks: marks(5, 2) }] }, NOW);
    expect(ballots).toEqual([{ session_id: S1, option_id: OB, voter_id: "p1", score: 4, is_bod: false, marks: marks(5, 2) }]);

    // The next one keeps the first one's votes.
    const board = await server.controlVote({ id: S1, action: "giliran", optionId: OC }, NOW);
    expect(board.sessions[0]).toMatchObject({ activeId: OC });
    expect(board.sessions[0].options.map(o => o.voters)).toEqual([0, 1, 0, 0]);
    expect((await server.controlVote({ id: S1, action: "giliran", optionId: null }, NOW)).sessions[0].activeId).toBeNull();
  });

  it("in turns: the own kelompok on stage is not judged by its members", async () => {
    sessions = [turns({ active_option_id: OA })];
    expect((await server.voteForMe(contextOf(), NOW)).vote).toMatchObject({ options: [], active: { id: OA, own: true } });
    await expect(server.castBallot(contextOf(), { sessionId: S1, scores: [{ optionId: OA, marks: marks(5, 5) }] }, NOW)).rejects.toMatchObject({ status: 409 });
  });

  it("refuses Giliran for a vote that judges all at once, or that is closed", async () => {
    await expect(server.controlVote({ id: S1, action: "giliran", optionId: OB }, NOW)).rejects.toMatchObject({ status: 409 });
    sessions = [turns({ status: "selesai" })];
    await expect(server.controlVote({ id: S1, action: "giliran", optionId: OB }, NOW)).rejects.toMatchObject({ status: 409, message: "Buka vote ini dulu." });
  });

  it("a share of 100 leaves the voting to the jury, 0 to the participants", async () => {
    const plain = { turns: false, criteria: { list: [], even: true } };
    const juror = contextOf({ id: "b1", roles: ["bod"], group: null });
    sessions = [open({ settings: { ...plain, bodWeight: 100 } })];
    expect((await server.voteForMe(contextOf(), NOW)).vote?.refusal).toBe("Vote ini dinilai juri BOD.");
    expect(await server.openVoteFor(contextOf(), NOW)).toBeNull();
    expect(await server.openVoteFor(juror, NOW)).not.toBeNull();
    await expect(server.castBallot(contextOf(), { sessionId: S1, scores: scoresFor(OB, OC, OD) }, NOW)).rejects.toMatchObject({ status: 403 });
    sessions = [open({ settings: { ...plain, bodWeight: 0 } })];
    await expect(server.castBallot(juror, { sessionId: S1, scores: scoresFor(OA, OB, OC, OD) }, NOW)).rejects.toMatchObject({ status: 403, message: "Vote ini dinilai peserta." });
  });

  it("counts the jury apart, and picks the winners by the shares", async () => {
    jury = ["b1"];
    const row = (option_id: string, voter_id: string, score: number, is_bod = false) => ({ session_id: S1, option_id, voter_id, score, is_bod });
    // Samudra leads with the participants, Rimba with the jury.
    ballots = [row(OB, "p1", 5), row(OB, "p2", 5), row(OB, "p3", 5), row(OB, "b1", 1, true), row(OC, "p1", 3), row(OC, "p2", 3), row(OC, "p3", 3), row(OC, "b1", 5, true)];
    const result = async (bodWeight: number | null) => {
      sessions = [open({ status: "selesai", settings: { turns: false, criteria: { list: [], even: true }, bodWeight } })];
      return (await server.voteBoard(NOW)).sessions[0];
    };
    expect(await result(null)).toMatchObject({ voters: 3, bod: 1, winners: ["Tim Samudra", "Tim Rimba"] });
    expect((await result(60)).winners).toEqual(["Tim Rimba", "Tim Samudra"]);
    expect((await result(20)).winners).toEqual(["Tim Samudra", "Tim Rimba"]);
  });

  it("before its migration every vote works as it did", async () => {
    settled = false;
    expect((await server.voteForMe(contextOf(), NOW)).vote).toMatchObject({ turns: false, criteria: [], bodWeight: null, refusal: null });
    await server.castBallot(contextOf(), { sessionId: S1, scores: scoresFor(OB, OC, OD) }, NOW);
    expect(ballots).toHaveLength(3);
    const written = callsOf(fake.queries.find(q => has(q, "upsert"))!, "upsert")[0][0] as object[];
    expect(written.some(item => "marks" in item)).toBe(false);
    expect((await server.controlVote({ id: S1, action: "tutup" }, NOW)).sessions[0].winners).toHaveLength(3);
    expect(callsOf(fake.queries.find(q => has(q, "update"))!, "update")[0][0]).not.toHaveProperty("active_option_id");
  });
});

describe("a vote left to the COE and BOD juries", () => {
  const criteria = { even: false, list: [{ id: "k1", label: "Suara", weight: 75 }, { id: "k2", label: "Gerak", weight: 25 }] };
  const settings = { turns: true, bodWeight: null, coe: true, standings: true, criteria };
  const coe = (over: Record<string, unknown> = {}) => contextOf({ id: "c1", department: "Business Transformation (CoE)", ...over });
  const juror = contextOf({ id: "b1", roles: ["bod"], group: null, department: "Board" });
  const scored = (option: string, k1: number, k2: number) => ({ sessionId: S1, scores: [{ optionId: option, marks: { k1, k2 } }] });
  const GROUPS = [{ id: "g1", number: 1, name: "BINTANG" }, { id: "g2", number: 2, name: "SAMUDRA" }];
  beforeEach(() => {
    jury = ["b1"];
    staff = [
      { id: "c1", department: "Business Transformation (CoE)", position: "Staff" },
      { id: "c2", department: "Center of Excellence", position: "Lead" },
      { id: "c3", department: "Center of Excellence", position: "Intern Design" },
      { id: "p1", department: "Finance", position: "Staff" },
    ];
    sessions = [open({ closes_at: null, settings, active_option_id: OA })];
  });

  it("takes marks from both juries, also for a COE's own kelompok, and from nobody else", async () => {
    expect((await server.voteForMe(coe(), NOW)).vote).toMatchObject({ refusal: null, coeJuror: true, bodWeight: null, ownLeftOut: false, active: { id: OA, own: false }, criteria: [{ id: "k1" }, { id: "k2" }] });
    expect((await server.voteForMe(juror, NOW)).vote).toMatchObject({ refusal: null, coeJuror: false });
    await server.castBallot(coe(), scored(OA, 5, 5), NOW);
    await server.castBallot(juror, scored(OA, 3, 3), NOW);
    expect(ballots.map(b => [b.voter_id, b.is_bod])).toEqual([["c1", false], ["b1", true]]);
    await expect(server.castBallot(contextOf(), scored(OA, 5, 5), NOW)).rejects.toMatchObject({ status: 403, message: "Penilaian ini dilakukan juri COE dan BOD." });
    await expect(server.castBallot(coe({ position: "Intern Design" }), scored(OA, 5, 5), NOW)).rejects.toMatchObject({ status: 403 });
  });

  it("never tells a participant what is judged or by which share", async () => {
    const view = await server.voteForMe(contextOf(), NOW);
    expect(view.vote).toMatchObject({ refusal: "Penilaian ini dilakukan juri COE dan BOD.", criteria: [], bodWeight: null, coeJuror: false });
    expect(JSON.stringify(view)).not.toMatch(/Suara|Gerak|75/);
    expect(await server.openVoteFor(contextOf(), NOW)).toBeNull();
    expect(await server.openVoteFor(coe({ group: null }), NOW)).toMatchObject({ id: S1 });
  });

  it("a COE without a kelompok judges only there", async () => {
    sessions = [open()];
    expect(await server.openVoteFor(coe({ group: null }), NOW)).toBeNull();
    await expect(server.castBallot(coe({ group: null }), { sessionId: S1, scores: scoresFor(OA, OB, OC, OD) }, NOW)).rejects.toMatchObject({ status: 403 });
  });

  it("tells only the juries that it opened, and counts them apart", async () => {
    sessions = [open({ status: "menunggu", closes_at: null, settings })];
    const board = await server.controlVote({ id: S1, action: "buka" }, NOW);
    expect(board).toMatchObject({ totalBod: 1, totalCoe: 2 });
    expect(notes.sent.map(note => note.to)).toEqual([{ people: ["b1", "c1", "c2"], label: "Juri COE dan BOD" }]);
  });

  it("gives its result to the Klasemen once closed, every juror the same, and only when it counts", async () => {
    const row = (option_id: string, voter_id: string, k1: number, k2: number, is_bod = false) => ({ session_id: S1, option_id, voter_id, score: 3, is_bod, marks: { k1, k2 } });
    // BINTANG: (5 + 3 + 1) / 3 = 3 of 5. SAMUDRA: BOD only, 5 x 75% + 1 x 25% = 4 of 5.
    ballots = [row(OA, "c1", 5, 5), row(OA, "c2", 3, 3), row(OA, "b1", 1, 1, true), row(OB, "b1", 5, 1, true)];
    expect((await server.voteStandings(GROUPS, NOW)).size).toBe(0);
    sessions = [open({ status: "selesai", closes_at: null, settings })];
    expect(Object.fromEntries(await server.voteStandings(GROUPS, NOW))).toEqual({ g1: 600, g2: 800 });
    // By share instead: COE 4 and BOD 1, half each.
    sessions = [open({ status: "selesai", closes_at: null, settings: { ...settings, bodWeight: 50 } })];
    expect(Object.fromEntries(await server.voteStandings(GROUPS, NOW))).toEqual({ g1: 500, g2: 800 });
    sessions = [open({ status: "selesai", closes_at: null, settings: { ...settings, standings: false } })];
    expect((await server.voteStandings(GROUPS, NOW)).size).toBe(0);
  });

  it("keeps its juries once somebody judged", async () => {
    const input = { id: S1, title: "Karya", description: "", durationMin: 10, options: [{ label: "A" }, { label: "B" }], settings: { ...PLAIN_VOTE, turns: true, bodWeight: 60 } };
    ballots = [{ session_id: S1, option_id: OA, voter_id: "c1", score: 4 }];
    await expect(server.saveVote(input, NOW)).rejects.toMatchObject({ status: 409, message: "Vote ini sudah punya suara. Salin vote ini untuk mengganti siapa yang menilai." });
  });
});
