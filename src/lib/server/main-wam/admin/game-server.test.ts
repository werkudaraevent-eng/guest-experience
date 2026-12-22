import { beforeEach, describe, expect, it, vi } from "vitest";
import { gameActionSchema, splitOptions } from "@/lib/main-wam/admin/game-data";

/*
 * Admin WAM 2026 → Game dan WLM against a stand-in database: the page is read from the game
 * tables (missing slots get their defaults, "menunggu" reads as "belum", voters count once, WLM
 * sums each member's points), and every change writes one item and answers the page again.
 */
type Call = { table: string; op: string; args: unknown[]; filters: [string, unknown][] };
const db = vi.hoisted(() => ({
  calls: [] as Call[],
  answer: (() => ({ data: [], error: null })) as (call: Call) => { data: unknown; error: unknown },
}));
const storage = vi.hoisted(() => ({ put: [] as string[], removed: [] as string[] }));

function builder(table: string) {
  const call: Call = { table, op: "select", args: [], filters: [] };
  const chain: Record<string, unknown> = {};
  for (const op of ["insert", "update", "upsert", "delete"]) chain[op] = (...args: unknown[]) => { call.op = op; call.args = args; return chain; };
  chain.select = (...args: unknown[]) => { if (call.op === "select") call.args = args; return chain; };
  for (const name of ["eq", "in", "is", "gt", "lte"]) chain[name] = (column: string, value: unknown) => { call.filters.push([`${name}:${column}`, value]); return chain; };
  for (const name of ["order", "limit", "range"]) chain[name] = () => chain;
  for (const name of ["single", "maybeSingle"]) chain[name] = () => { call.filters.push([name, true]); return chain; };
  chain.then = (resolve: (value: unknown) => void) => { db.calls.push(call); resolve(db.answer(call)); };
  return chain;
}
vi.mock("../../supabase/admin", () => ({ createPrivilegedClient: () => ({ from: builder }) }));
vi.mock("../../admin-session", () => ({ currentAdmin: async () => null }));
vi.mock("../people", () => ({ mainWamPeople: async () => new Map() }));
vi.mock("../../r2", () => ({
  isR2Configured: () => true,
  presignDownload: async (key: string) => `signed:${key}`,
  putObject: async (key: string) => { storage.put.push(key); },
  removeObjects: async (keys: string[]) => { storage.removed.push(...keys); },
}));

const { loadGameAdmin, saveGameAction, setGamePhoto } = await import("./game");

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const writes = (table: string) => db.calls.filter(call => call.table === table && call.op !== "select");

beforeEach(() => {
  db.calls = [];
  db.answer = () => ({ data: [], error: null });
  storage.put = [];
  storage.removed = [];
});

describe("loadGameAdmin", () => {
  it("reads every section, filling missing slots and counting voters and points", async () => {
    const tables: Record<string, unknown> = {
      mw_groups: [{ id: uuid(1), number: 1, name: "OPUS" }, { id: uuid(2), number: 2, name: "HAIKU" }],
      mw_gts_spots: [{ id: uuid(10), name: "Alun-Alun", category: "lokasi", image_key: "main-wam/game/spot/a.jpg", distractors: ["X", "Y"], active: true }],
      mw_gts_sessions: [{ id: uuid(20), title: "Sesi 1", sort: 1, status: "dibuka", opens_at: "2027-01-05T03:30:00Z", closes_at: "2027-01-05T04:30:00Z" }],
      mw_gts_slots: [{ session_id: uuid(20), level: 2, spot_id: uuid(10), grid_size: 6, target_sec: 90, points_fast: 60, points_slow: 36, guess_bonus: 50 }],
      mw_vote_sessions: [{ id: uuid(30), title: "Tim favorit", duration_min: 5, status: "menunggu", opens_at: null }],
      mw_vote_options: [{ id: uuid(31), session_id: uuid(30), label: "OPUS", sort: 0 }],
      mw_vote_ballots: [{ session_id: uuid(30), voter_id: uuid(100) }, { session_id: uuid(30), voter_id: uuid(100) }, { session_id: uuid(30), voter_id: uuid(101) }],
      mw_group_members: [{ employee_id: uuid(100), group_id: uuid(1) }, { employee_id: uuid(101), group_id: uuid(2) }],
      mw_point_entries: [{ employee_id: uuid(101), points: 40 }, { employee_id: uuid(101), points: 10 }, { employee_id: uuid(100), points: 5 }],
      employees: [{ id: uuid(100), full_name: "Orang Satu" }, { id: uuid(101), full_name: "Orang Dua" }],
    };
    db.answer = call => ({ data: tables[call.table] ?? (call.filters.some(([name]) => name === "maybeSingle") ? null : []), error: null });

    const page = await loadGameAdmin();

    expect(page.spots[0].imageUrl).toBe("signed:main-wam/game/spot/a.jpg");
    expect(page.gtsSessions[0].window).toBe("10.30 sampai 11.30");
    expect(page.gtsSessions[0].levels).toHaveLength(5);
    expect(page.gtsSessions[0].levels[0]).toMatchObject({ level: 1, grid: 4, targetSec: 60, spotId: null });
    expect(page.gtsSessions[0].levels[1]).toMatchObject({ level: 2, grid: 6, targetSec: 90, spotId: uuid(10) });
    expect(page.gtsSessions[0].levels[4].label).toBe("Bonus");
    expect(page.votes[0]).toMatchObject({ status: "belum", options: ["OPUS"], voters: 2 });
    expect(page.bingoSettings).toEqual({ aiPass: 85, aiReview: 50, maxRetries: 5 });
    expect(page.totalVoters).toBe(2);
    expect(page.wlm).toEqual([
      { employeeId: uuid(101), name: "Orang Dua", group: "HAIKU", personal: 50 },
      { employeeId: uuid(100), name: "Orang Satu", group: "OPUS", personal: 5 },
    ]);
  });

  it("stops on a read error instead of showing an empty page", async () => {
    db.answer = call => (call.table === "mw_wahana_rides" ? { data: null, error: { code: "XX000", message: "boom" } } : { data: [], error: null });
    await expect(loadGameAdmin()).rejects.toMatchObject({ status: 503 });
  });
});

describe("saveGameAction", () => {
  it("adds a Guess the Spot session with its five default slots", async () => {
    db.answer = call => (call.table === "mw_gts_sessions" && call.op === "insert" ? { data: { id: uuid(20) }, error: null } : { data: [], error: null });
    await saveGameAction({ action: "gts_session_add", title: "Sesi 1 · Berangkat" });
    expect(writes("mw_gts_sessions")[0].args[0]).toEqual({ title: "Sesi 1 · Berangkat", sort: 1 });
    const slots = writes("mw_gts_slots")[0].args[0] as { session_id: string; level: number; grid_size: number }[];
    expect(slots.map(slot => [slot.level, slot.grid_size])).toEqual([[1, 4], [2, 5], [3, 6], [4, 7], [5, 8]]);
    expect(slots.every(slot => slot.session_id === uuid(20))).toBe(true);
  });

  it("keeps vote options whose label stays, adds new ones and removes the rest", async () => {
    db.answer = call => {
      if (call.table === "mw_vote_sessions" && call.op === "update") return { data: [{ id: uuid(30) }], error: null };
      if (call.table === "mw_vote_options" && call.op === "select") return { data: [{ id: uuid(31), label: "OPUS" }, { id: uuid(32), label: "HAIKU" }], error: null };
      return { data: [], error: null };
    };
    await saveGameAction({ action: "vote_save", id: uuid(30), title: "Tim favorit", durationMin: 5, status: "belum", options: ["opus", "NEON"] });
    expect(writes("mw_vote_sessions")[0].args[0]).toMatchObject({ status: "menunggu" });
    const options = writes("mw_vote_options");
    expect(options.find(call => call.op === "update")).toMatchObject({ args: [{ label: "opus", sort: 0 }], filters: [["eq:id", uuid(31)]] });
    expect(options.find(call => call.op === "insert")?.args[0]).toEqual({ session_id: uuid(30), label: "NEON", sort: 1 });
    expect(options.find(call => call.op === "delete")?.filters).toEqual([["in:id", [uuid(32)]]]);
  });

  it("writes a karaoke time with a dot and refuses a pair of the same kelompok", async () => {
    await saveGameAction({ action: "karaoke_save", time: "20:15", groupAId: uuid(1), groupBId: uuid(2), status: "menunggu" });
    expect(writes("mw_karaoke_battles")[0].args[0]).toMatchObject({ scheduled_time: "20.15", sort: 1 });
    expect(gameActionSchema.safeParse({ action: "karaoke_save", time: "20.15", groupAId: uuid(1), groupBId: uuid(1), status: "menunggu" }).success).toBe(false);
  });

  it("says plainly when a spot is still in use", async () => {
    db.answer = call => (call.table === "mw_gts_spots" && call.op === "delete" ? { data: null, error: { code: "23503", message: "fk" } } : { data: [], error: null });
    await expect(saveGameAction({ action: "spot_delete", id: uuid(10) })).rejects.toMatchObject({ status: 409, message: expect.stringContaining("Nonaktifkan") });
  });
});

describe("setGamePhoto", () => {
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);

  it("stores a JPG under the game folder and removes the old one", async () => {
    db.answer = call => (call.table === "mw_gts_spots" && call.op === "select" && call.args[0] === "image_key" ? { data: [{ image_key: "main-wam/game/spot/old.jpg" }], error: null } : { data: [], error: null });
    await setGamePhoto("spot", uuid(10), jpeg);
    expect(storage.put[0]).toMatch(new RegExp(`^main-wam/game/spot/${uuid(10)}-\\d+\\.jpg$`));
    expect(writes("mw_gts_spots")[0].args[0]).toEqual({ image_key: storage.put[0] });
    expect(storage.removed).toEqual(["main-wam/game/spot/old.jpg"]);
  });

  it("refuses a file that is not a JPG, PNG or WebP", async () => {
    await expect(setGamePhoto("ride", uuid(11), new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]))).rejects.toMatchObject({ status: 422 });
    expect(storage.put).toEqual([]);
  });
});

describe("splitOptions", () => {
  it("trims, drops empty parts and repeats", () => {
    expect(splitOptions("OPUS, haiku , ,opus\nNEON")).toEqual(["OPUS", "haiku", "NEON"]);
  });
});
