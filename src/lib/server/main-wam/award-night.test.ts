import { beforeEach, describe, expect, it, vi } from "vitest";
import { standingTotal } from "@/lib/main-wam/klasemen";
import { callsOf, fake, newRequest, type Answer, type Query } from "./fake-db.test-helper";

/*
 * The score lock against a stand-in database: the Klasemen stops at the locked points on every screen, a second lock
 * does not overwrite the first, the ranking only reaches the big screen from locked scores. Made-up kelompok only.
 */

vi.mock("server-only", () => ({}));
vi.mock("react", async original => (await import("./fake-db.test-helper")).reactMock(original as () => Promise<typeof import("react")>));
vi.mock("../supabase/admin", async () => (await import("./fake-db.test-helper")).supabaseMock());
vi.mock("../admin-session", () => ({ currentAdmin: async () => ({ kind: "person", role: "admin", name: "Admin Contoh", employeeId: null }) }));
vi.mock("./demo", () => ({ demoOn: async () => false }));
const id = (n: number) => `00000000-0000-4000-a000-00000000000${n}`;
const GROUPS = [1, 2, 3, 4].map(n => ({ id: id(n), number: n, name: `Tim ${n}`, sort: n, members: [{ employeeId: `p${n}`, coordinator: true }] }));
vi.mock("./read", () => ({ listGroupsReal: async () => ({ data: GROUPS, migrated: true }), shownSessions: async () => ({ data: [], migrated: true }) }));
vi.mock("./misi/read", () => ({ allMissions: async () => ({ data: [] }) }));
vi.mock("./people", () => ({ mainWamPeople: async () => new Map() }));

const { awardLayar, loadAward, saveAward } = await import("./award-night");
const { groupStandings } = await import("./klasemen");

let row: Record<string, unknown> | null;
let migrated: boolean;
let points: Record<number, number>;
let votes: Record<string, unknown>[];
/** Another admin locks between this one's look and its write. */
let raced: boolean;

function answer(q: Query): Answer {
  if (q.table === "mw_award_night_state") {
    if (!migrated) return { data: null, error: { code: "42703", message: "column mw_award_night_state.scores_snapshot does not exist" } } as Answer;
    const upsert = callsOf(q, "upsert")[0], patch = callsOf(q, "update")[0]?.[0] as Record<string, unknown> | undefined;
    if (upsert) {
      const ignore = (upsert[1] as { ignoreDuplicates?: boolean } | undefined)?.ignoreDuplicates;
      if (!row) row = { scores_locked_at: null, scores_locked_by: null, scores_snapshot: null, screen: "kosong", ...(upsert[0] as object) };
      else if (!ignore) row = { ...row, ...(upsert[0] as object) };
      return { data: null };
    }
    if (patch) {
      if (callsOf(q, "is").length && (raced || row?.scores_locked_at)) return { data: [] };
      row = { ...row, ...patch };
      return { data: [{ id: 1 }] };
    }
    return { data: row };
  }
  if (q.table === "mw_point_entries") return { data: Object.entries(points).map(([n, value]) => ({ employee_id: `p${n}`, points: value, kind: "momen", mission_id: null })) };
  if (q.table === "mw_karaoke_votes") return { data: votes };
  return { data: [] };
}
const vote = (n: number, value: number) => ({ battle_id: `b${n}`, team_group_id: id(n), is_bod: true, vocal: value, stage: value, teamwork: value });
const next = () => newRequest();
const act = async (input: Parameters<typeof saveAward>[0]) => { next(); await saveAward(input); next(); };
const totals = async () => { next(); return (await groupStandings()).map(standingTotal); };

beforeEach(() => {
  next();
  fake.answer = answer;
  row = null; migrated = true; raced = false;
  points = { 1: 100, 2: 400, 3: 300, 4: 200 };
  votes = [];
});

describe("the lock", () => {
  it("stops the Klasemen at the points of that moment, and opening it counts again", async () => {
    await act({ action: "kunci" });
    expect(row).toMatchObject({ scores_locked_by: "Admin Contoh" });
    points = { ...points, 1: 900 };
    expect(await totals()).toEqual([100, 400, 300, 200]);
    next();
    const data = await loadAward(null);
    expect(data.rows.map(item => item.number)).toEqual([2, 3, 4, 1]);
    expect(data.rows[3]).toMatchObject({ total: 100, now: 900 });
    expect(data.rows[0]).not.toHaveProperty("now");
    await act({ action: "buka" });
    expect(await totals()).toEqual([900, 400, 300, 200]);
  });

  it("keeps the first lock when two admins press at once", async () => {
    raced = true;
    await expect(act({ action: "kunci" })).rejects.toMatchObject({ status: 409 });
    raced = false;
    await act({ action: "kunci" });
    const kept = row;
    await expect(act({ action: "kunci" })).rejects.toMatchObject({ status: 409 });
    expect(row).toEqual(kept);
  });

  it("refuses to lock nothing, and says to wait before the migration while the Klasemen goes on", async () => {
    points = {};
    await expect(act({ action: "kunci" })).rejects.toMatchObject({ status: 409 });
    points = { 1: 100 };
    migrated = false;
    await expect(act({ action: "kunci" })).rejects.toMatchObject({ status: 503 });
    expect((await totals())[0]).toBe(100);
    next();
    expect(await loadAward(null)).toMatchObject({ migrated: false, lockedAt: null });
  });

  it("gives no ranking, rather than a running one, when the kept scores cannot be read", async () => {
    row = { scores_locked_at: "2027-01-07T10:00:00Z", scores_locked_by: null, scores_snapshot: { groups: [] }, screen: "kosong" };
    await expect(totals()).rejects.toMatchObject({ status: 503 });
  });
});

describe("the big screen", () => {
  it("takes the ranking only from locked scores, sends what is revealed, and closes with the lock", async () => {
    await expect(act({ action: "layar", scene: "peringkat:4" })).rejects.toMatchObject({ status: 409 });
    await act({ action: "kunci" });
    await expect(act({ action: "layar", scene: "peringkat:5" })).rejects.toMatchObject({ status: 422 });
    await act({ action: "layar", scene: "peringkat:3" });
    points = { ...points, 1: 900 };
    const view = await awardLayar();
    expect(view.scene).toMatchObject({ kind: "peringkat", count: 4, rows: [{ name: "Tim 4", total: 200 }, { name: "Tim 1", total: 100 }] });
    expect(JSON.stringify(view)).not.toMatch(/Tim 2|Tim 3/);
    await act({ action: "buka" });
    expect((await awardLayar()).scene).toEqual({ kind: "kosong" });
  });

  it("brings back the Karaoke three before the lock, and keeps the same three after it", async () => {
    await expect(act({ action: "layar", scene: "karaoke" })).rejects.toMatchObject({ status: 409 });
    votes = [vote(1, 9), vote(2, 5), vote(3, 8), vote(4, 7)];
    await act({ action: "layar", scene: "karaoke" });
    expect((await awardLayar()).scene).toEqual({ kind: "karaoke", teams: [1, 3, 4].map(n => ({ number: n, name: `Tim ${n}` })) });
    await expect(act({ action: "layar", scene: `tampil:${id(2)}` })).rejects.toMatchObject({ status: 409 });
    await act({ action: "kunci" });
    votes = [vote(1, 1), vote(2, 9), vote(3, 8), vote(4, 7)];
    await act({ action: "layar", scene: `tampil:${id(1)}` });
    expect((await awardLayar()).scene).toEqual({ kind: "tampil", team: { number: 1, name: "Tim 1" } });
    next();
    expect((await loadAward(null)).karaoke.map(item => item.number)).toEqual([1, 3, 4]);
  });
});
