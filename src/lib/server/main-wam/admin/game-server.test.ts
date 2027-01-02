import { beforeEach, describe, expect, it, vi } from "vitest";
import { KARAOKE_CRITERIA, KARAOKE_SECOND_CRITERIA } from "@/lib/main-wam/karaoke";
import { PLAIN_VOTE, STAGE_VOTE } from "@/lib/main-wam/vote";
import { gameActionSchema } from "@/lib/main-wam/admin/game-data";
import { splitOptions } from "@/lib/main-wam/vote-draft";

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
  for (const name of ["order", "limit"]) chain[name] = () => chain;
  chain.range = (from: number, to: number) => { call.filters.push(["range", [from, to]]); return chain; };
  for (const name of ["single", "maybeSingle"]) chain[name] = () => { call.filters.push([name, true]); return chain; };
  chain.then = (resolve: (value: unknown) => void) => { db.calls.push(call); resolve(db.answer(call)); };
  return chain;
}
vi.mock("../../supabase/admin", () => ({ createPrivilegedClient: () => ({ from: builder }) }));
vi.mock("../../admin-session", () => ({ currentAdmin: async () => null }));
const notes = vi.hoisted(() => ({ sent: [] as Record<string, unknown>[] }));
vi.mock("../kunci", async () => ({ ...(await import("../kunci.test-helper")).openLocks(), allLocks: async () => [] }));
vi.mock("../notes", () => ({ trySendMainWamNote: async (note: Record<string, unknown>) => { notes.sent.push(note); return 1; } }));
vi.mock("../people", () => ({ mainWamPeople: async () => new Map() }));
vi.mock("../../r2", () => ({
  isR2Configured: () => true,
  presignDownload: async (key: string) => `signed:${key}`,
  putObject: async (key: string) => { storage.put.push(key); },
  removeObjects: async (keys: string[]) => { storage.removed.push(...keys); },
}));

const { loadGameAdmin, saveGameAction, setGamePhoto } = await import("./game");
const { setCluePhoto } = await import("./kereta");

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const writes = (table: string) => db.calls.filter(call => call.table === table && call.op !== "select");

beforeEach(() => {
  db.calls = [];
  db.answer = () => ({ data: [], error: null });
  storage.put = [];
  notes.sent = [];
  storage.removed = [];
});

describe("loadGameAdmin", () => {
  it("reads every section, filling missing slots and counting voters and points", async () => {
    const tables: Record<string, unknown> = {
      mw_groups: [{ id: uuid(1), number: 1, name: "OPUS" }, { id: uuid(2), number: 2, name: "HAIKU" }],
      mw_gts_spots: [{ id: uuid(10), name: "Alun-Alun", category: "lokasi", image_key: "main-wam/game/spot/a.jpg", distractors: ["X", "Y"], active: true }],
      mw_gts_sessions: [{ id: uuid(20), title: "Sesi 1", sort: 1, status: "dibuka", opens_at: "2027-01-05T03:30:00Z", closes_at: "2027-01-05T04:30:00Z" }, { id: uuid(21), title: "Sesi 2", sort: 2, status: "dibuka", opens_at: "2026-12-29T10:00:00Z", closes_at: "2027-01-05T10:02:00Z" }],
      mw_gts_slots: [{ session_id: uuid(20), level: 2, spot_id: uuid(10), grid_size: 6, target_sec: 90, points_fast: 60, points_slow: 36, guess_bonus: 50 }],
      mw_gts_bank: [{ session_id: uuid(20), spot_id: uuid(10), hard: true }, { session_id: uuid(20), spot_id: uuid(11), hard: false }],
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
    expect(page.gtsSessions[1].window).toBe("Sel, 29 Des jam 17.00 sampai Sel, 5 Jan jam 17.02");
    expect(page.gtsSessions[0].levels).toHaveLength(5);
    expect(page.gtsSessions[0].levels[0]).toMatchObject({ level: 1, grid: 2, targetSec: 60, spotId: null });
    expect(page.gtsSessions[0].levels[1]).toMatchObject({ level: 2, grid: 6, targetSec: 90, spotId: uuid(10) });
    expect(page.gtsSessions[0].levels[4].label).toBe("Bonus");
    // A question that has a slot is not an extra one.
    expect(page.bank).toBe(true);
    expect(page.gtsSessions[0].extras).toEqual([{ spotId: uuid(11), hard: false }]);
    expect(page.votes[0]).toMatchObject({ status: "belum", options: [{ id: uuid(31), label: "OPUS" }], voters: 2, settings: PLAIN_VOTE });
    expect(page.bingoSettings).toEqual({ aiPass: 85, aiReview: 50, maxRetries: 5 });
    expect(page.totalVoters).toBe(2);
    expect(page.wlm).toEqual([
      { employeeId: uuid(101), name: "Orang Dua", group: "HAIKU", personal: 50 },
      { employeeId: uuid(100), name: "Orang Satu", group: "OPUS", personal: 5 },
    ]);
  });

  it("counts every point entry for WLM, past the 1,000 rows one answer holds", async () => {
    const entries = Array.from({ length: 1500 }, () => ({ employee_id: uuid(100), points: 2 }));
    const tables: Record<string, unknown[]> = {
      mw_groups: [{ id: uuid(1), number: 1, name: "OPUS" }], mw_group_members: [{ employee_id: uuid(100), group_id: uuid(1) }], employees: [{ id: uuid(100), full_name: "Orang Satu" }],
    };
    db.answer = call => {
      const [from, to] = (call.filters.find(([name]) => name === "range")?.[1] ?? [0, 999]) as [number, number];
      const single = call.filters.some(([name]) => name === "maybeSingle");
      return { data: call.table === "mw_point_entries" ? entries.slice(from, Math.min(to + 1, from + 1000)) : tables[call.table] ?? (single ? null : []), error: null };
    };
    expect((await loadGameAdmin()).wlm).toEqual([{ employeeId: uuid(100), name: "Orang Satu", group: "OPUS", personal: 3000 }]);
  });

  it("stops on a read error instead of showing an empty page", async () => {
    db.answer = call => (call.table === "mw_wahana_rides" ? { data: null, error: { code: "XX000", message: "boom" } } : { data: [], error: null });
    await expect(loadGameAdmin()).rejects.toMatchObject({ status: 503 });
  });
});

describe("saveGameAction", () => {
  it("adds a Guess the Spot session with its five default slots", async () => {
    db.answer = call => (call.table === "mw_gts_sessions" && call.op === "insert" ? { data: { id: uuid(20) }, error: null } : { data: [], error: null });
    await saveGameAction({ action: "gts_session_add", title: "Guess the Spot" });
    expect(writes("mw_gts_sessions")[0].args[0]).toEqual({ title: "Guess the Spot", sort: 1 });
    const slots = writes("mw_gts_slots")[0].args[0] as { session_id: string; level: number; grid_size: number }[];
    expect(slots.map(slot => [slot.level, slot.grid_size])).toEqual([[1, 2], [2, 3], [3, 4], [4, 5], [5, 6]]);
    expect(slots.every(slot => slot.session_id === uuid(20))).toBe(true);
  });

  it("adds a question to a game's bank as easy or hard, takes it out again, and waits for its migration", async () => {
    await saveGameAction(gameActionSchema.parse({ action: "gts_bank_save", sessionId: uuid(20), spotId: uuid(10), hard: true }));
    expect(writes("mw_gts_bank")[0]).toMatchObject({ op: "upsert", args: [{ session_id: uuid(20), spot_id: uuid(10), hard: true }, { onConflict: "session_id,spot_id" }] });
    await saveGameAction(gameActionSchema.parse({ action: "gts_bank_remove", sessionId: uuid(20), spotId: uuid(10) }));
    expect(writes("mw_gts_bank")[1]).toMatchObject({ op: "delete", filters: [["eq:session_id", uuid(20)], ["eq:spot_id", uuid(10)]] });

    db.answer = call => (call.table === "mw_gts_bank" ? { data: null, error: { code: "PGRST205", message: "no table mw_gts_bank" } } : { data: [], error: null });
    expect((await loadGameAdmin()).bank).toBe(false);
    await expect(saveGameAction({ action: "gts_bank_save", sessionId: uuid(20), spotId: uuid(10), hard: true })).rejects.toMatchObject({ status: 503 });
  });

  it("tells everyone when Admin opens a game in the train, not when it was open already or is closed", async () => {
    let row = { id: uuid(20), title: "Sesi 1", sort: 1, status: "belum", opens_at: null as string | null, closes_at: null as string | null };
    db.answer = call => (call.table === "mw_gts_sessions" ? { data: call.filters.some(([name]) => name === "maybeSingle") ? row : [row], error: null } : { data: [], error: null });
    await saveGameAction({ action: "gts_session_status", id: uuid(20), status: "dibuka" });
    expect(notes.sent).toEqual([expect.objectContaining({ title: "Guess the Spot sudah dibuka", body: "Terbuka 1 jam. Ketuk untuk main.", link: "/wam2026/game/guess-the-spot" })]);
    row = { ...row, status: "dibuka", opens_at: new Date().toISOString() };
    await saveGameAction({ action: "gts_session_status", id: uuid(20), status: "dibuka" });
    await saveGameAction({ action: "gts_session_status", id: uuid(20), status: "selesai" });
    expect(notes.sent).toHaveLength(1);
  });

  it("saves a colleague with five clues, keeps the photo of each clue, and needs a name", async () => {
    const saved = [{ text: "Lama", image_key: null }, { text: "Lama 2", image_key: "main-wam/game/clue/dua.jpg" }];
    db.answer = call => (call.table === "mw_gts_spots" && call.args[0] === "clues" ? { data: [{ clues: saved }], error: null } : { data: [{ id: uuid(10) }], error: null });
    const spot = { action: "spot_save" as const, name: "Raka Wiratama", category: "teman" as const, active: true, distractors: ["sisa"], clues: ["Satu", "Dua", "Tiga", "Empat"] };
    await saveGameAction({ ...spot, id: uuid(10) });
    expect(writes("mw_gts_spots")[0].args[0]).toEqual({
      name: "Raka Wiratama", category: "teman", distractors: [], active: true,
      clues: [{ text: "Satu", image_key: null }, { text: "Dua", image_key: "main-wam/game/clue/dua.jpg" }, { text: "Tiga", image_key: null }, { text: "Empat", image_key: null }, { text: "", image_key: null }],
    });
    await expect(saveGameAction({ ...spot, name: "12" })).rejects.toMatchObject({ status: 422 });
    await saveGameAction({ action: "spot_save", name: "Taman Kenanga", category: "lokasi", active: true, distractors: ["Danau Sunyi"] });
    expect(writes("mw_gts_spots")[1].args[0]).not.toHaveProperty("clues");
  });

  it("puts a new colleague in the first empty slot of the game, or with the extra people once the slots are full", async () => {
    let slots = [{ level: 1, spot_id: uuid(11) }, { level: 2, spot_id: null }];
    db.answer = call => ({ data: call.table === "mw_gts_slots" && call.op === "select" ? slots : call.op === "insert" ? { id: uuid(10) } : call.op === "update" ? [{ id: uuid(10) }] : [], error: null });
    const add = gameActionSchema.parse({ action: "spot_save", name: "Raka Wiratama", category: "teman", active: true, distractors: [], gameId: uuid(20) });
    await saveGameAction(add);
    expect(writes("mw_gts_slots")[0]).toMatchObject({ op: "update", args: [{ spot_id: uuid(10) }], filters: [["eq:session_id", uuid(20)], ["eq:level", 2]] });
    expect(writes("mw_gts_bank")).toEqual([]);
    slots = [{ level: 1, spot_id: uuid(11) }, { level: 2, spot_id: uuid(12) }];
    await saveGameAction(add);
    expect(writes("mw_gts_bank")[0].args[0]).toEqual({ session_id: uuid(20), spot_id: uuid(10), hard: false });
    slots = [{ level: 1, spot_id: uuid(10) }];
    await saveGameAction({ ...add, id: uuid(10) } as typeof add);
    expect(writes("mw_gts_bank")).toHaveLength(1);
  });

  it("hands the slot of a deleted colleague to the next one who plays, so everyone still guesses as many", async () => {
    db.answer = call => {
      if (call.op !== "select") return { data: [{ id: uuid(10) }], error: null };
      if (call.table === "mw_gts_spots" && call.args[0] === "category") return { data: [{ category: "teman" }], error: null };
      if (call.table === "mw_gts_slots" && call.args[0] === "session_id,level") return { data: [{ session_id: uuid(20), level: 3 }], error: null };
      if (call.table === "mw_gts_bank") return { data: [{ session_id: uuid(21), spot_id: uuid(14) }, { session_id: uuid(20), spot_id: uuid(12) }, { session_id: uuid(20), spot_id: uuid(13) }], error: null };
      if (call.table === "mw_gts_spots" && call.args[0] === "id") return { data: [{ id: uuid(13) }], error: null };
      return { data: [], error: null };
    };
    await saveGameAction({ action: "spot_delete", id: uuid(10) });
    expect(writes("mw_gts_slots")[0]).toMatchObject({ op: "update", args: [{ spot_id: uuid(13) }], filters: [["eq:session_id", uuid(20)], ["eq:level", 3]] });
    expect(writes("mw_gts_bank")[0]).toMatchObject({ op: "delete", filters: [["eq:session_id", uuid(20)], ["eq:spot_id", uuid(13)]] });
  });

  it("puts a photo on one clue and takes it off again, without touching the others", async () => {
    const saved = [1, 2, 3, 4, 5].map(n => ({ text: `Clue ${n}`, image_key: n === 2 ? "main-wam/game/clue/dua.jpg" : null }));
    db.answer = call => (call.table === "mw_gts_spots" && call.args[0] === "clues" ? { data: [{ clues: saved }], error: null } : { data: [], error: null });
    await setCluePhoto(uuid(10), 4, new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]));
    expect(storage.put[0]).toMatch(new RegExp(`^main-wam/game/clue/${uuid(10)}-4-\\d+\\.jpg$`));
    expect(writes("mw_gts_spots")[0].args[0]).toEqual({ clues: saved.map((clue, index) => (index === 3 ? { ...clue, image_key: storage.put[0] } : clue)) });
    await saveGameAction({ action: "clue_photo_remove", id: uuid(10), clue: 2 });
    expect(writes("mw_gts_spots")[1].args[0]).toEqual({ clues: saved.map(clue => ({ ...clue, image_key: null })) });
    expect(storage.removed).toEqual(["main-wam/game/clue/dua.jpg"]);
  });

  it("saves when a game is played: its own words, and the time it opens by itself", async () => {
    db.answer = call => ({ data: call.args[0] === "status,opens_at,closes_at" ? { status: "belum" } : [], error: null });
    await saveGameAction(gameActionSchema.parse({ action: "gts_session_play", id: uuid(20), note: " Setelah makan siang. ", autoOpenAt: "2027-01-05T06:00:00.000Z" }));
    expect(writes("mw_gts_sessions")[0].args[0]).toEqual({ play_note: "Setelah makan siang.", auto_open_at: "2027-01-05T06:00:00.000Z" });
    await saveGameAction({ action: "gts_session_rename", id: uuid(20), title: "Tebak Teman" });
    expect(writes("mw_gts_sessions")[1].args[0]).toEqual({ title: "Tebak Teman" });
  });

  it("opens a game by itself again after it was tried and closed, but not while people are playing it", async () => {
    const play = { action: "gts_session_play" as const, id: uuid(20), note: "", autoOpenAt: "2027-01-05T06:00:00.000Z" };
    let row: Record<string, unknown> = { status: "dibuka", opens_at: "2026-12-28T09:35:00.000Z", closes_at: "2026-12-28T10:35:00.000Z" };
    db.answer = call => (call.table === "mw_gts_sessions" && call.args[0] === "status,opens_at,closes_at" ? { data: row, error: null } : { data: [], error: null });
    vi.useFakeTimers({ now: new Date("2026-12-28T12:00:00.000Z"), toFake: ["Date"] });
    try {
      await saveGameAction(play);
      expect(writes("mw_gts_sessions")[0].args[0]).toEqual({ play_note: "", auto_open_at: play.autoOpenAt, status: "belum", opens_at: null, closes_at: null });
      row = { ...row, closes_at: "2026-12-28T13:00:00.000Z" };
      await expect(saveGameAction(play)).rejects.toMatchObject({ status: 409 });
      expect(writes("mw_gts_sessions")).toHaveLength(1);
      await saveGameAction({ ...play, note: "Sebentar lagi.", autoOpenAt: null });
      expect(writes("mw_gts_sessions")[1].args[0]).toEqual({ play_note: "Sebentar lagi.", auto_open_at: null });
    } finally { vi.useRealTimers(); }
  });

  it("keeps a vote option by its id (also renamed) or its label, adds new ones and removes the rest", async () => {
    db.answer = call => {
      if (call.table === "mw_vote_sessions") return { data: [{ id: uuid(30), title: "Tim favorit", status: "menunggu" }], error: null };
      if (call.table === "mw_vote_options" && call.op === "select" && call.args[0] === "id,label") return { data: [{ id: uuid(31), label: "OPUS" }, { id: uuid(32), label: "HAIKU" }, { id: uuid(33), label: "ASTRA" }], error: null };
      return { data: [], error: null };
    };
    await saveGameAction({ action: "vote_save", id: uuid(30), title: "Tim favorit", description: "", durationMin: 5, status: "belum", options: [{ label: "opus" }, { label: "NEON" }, { id: uuid(33), label: "Tim ASTRA" }], settings: STAGE_VOTE });
    // The status stays, so no time of the session is touched.
    expect(writes("mw_vote_sessions").map(call => call.args[0])).toEqual([{ title: "Tim favorit", description: null, duration_min: 5, settings: STAGE_VOTE }]);
    const options = writes("mw_vote_options");
    expect(options.find(call => call.op === "update")).toMatchObject({ args: [{ label: "opus", sort: 0 }], filters: [["eq:id", uuid(31)]] });
    expect(options).toContainEqual(expect.objectContaining({ op: "update", args: [{ label: "Tim ASTRA", sort: 2 }], filters: [["eq:id", uuid(33)]] }));
    expect(options.find(call => call.op === "insert")?.args[0]).toEqual({ session_id: uuid(30), label: "NEON", sort: 1 });
    expect(options.find(call => call.op === "delete")?.filters).toEqual([["in:id", [uuid(32)]]]);
  });

  it("before the settings' migration saves a plain vote as before, and refuses the rest", async () => {
    db.answer = call => (call.op === "select" && /settings|active_option_id|criteria/.test(String(call.args[0])) ? { data: null, error: { code: "42703", message: "column does not exist" } }
      : call.table === "mw_vote_sessions" && call.op === "insert" ? { data: { id: uuid(30) }, error: null } : { data: [], error: null });
    const vote = { action: "vote_save" as const, title: "Kostum", description: "", durationMin: 5, status: "belum" as const, options: [{ label: "OPUS" }, { label: "NEON" }] };
    await expect(saveGameAction({ ...vote, settings: STAGE_VOTE })).rejects.toMatchObject({ status: 503 });
    expect(writes("mw_vote_sessions")).toEqual([]);
    const page = await saveGameAction({ ...vote, settings: PLAIN_VOTE });
    expect(writes("mw_vote_sessions")[0].args[0]).toEqual({ title: "Kostum", description: null, duration_min: 5, status: "menunggu" });
    expect(page.flexible).toBe(false);
  });

  it("keeps the number of Karaoke criteria once a performance was judged, but not their names", async () => {
    db.answer = call => (call.table === "mw_karaoke_votes" ? { data: [{ id: uuid(70) }], error: null } : { data: call.filters.some(([name]) => name === "maybeSingle") ? null : [], error: null });
    const save = (list: typeof KARAOKE_CRITERIA.list) => saveGameAction({ action: "karaoke_state", includeStandings: true, bodWeight: 70, criteria: { even: true, list } });
    await expect(save(KARAOKE_CRITERIA.list.slice(0, 2))).rejects.toMatchObject({ status: 409 });
    const renamed = KARAOKE_CRITERIA.list.map(item => ({ ...item, label: `${item.label} tim` }));
    await save(renamed);
    expect(writes("mw_karaoke_state")[0].args[0]).toMatchObject({ bod_weight_pct: 70, criteria: { list: renamed, second: KARAOKE_SECOND_CRITERIA } });
  });

  it("saves equal Karaoke votes as an empty share, and waits for its migration", async () => {
    db.answer = call => ({ data: call.filters.some(([name]) => name === "maybeSingle") ? null : [], error: null });
    const equal = { action: "karaoke_state" as const, includeStandings: true, bodWeight: null, criteria: KARAOKE_CRITERIA };
    await saveGameAction(equal);
    expect(writes("mw_karaoke_state")[0].args[0]).toMatchObject({ bod_weight_pct: null });
    const before = db.answer;
    db.answer = call => (call.op === "upsert" ? { data: null, error: { code: "23502", message: "null value in column" } } : before(call));
    await expect(saveGameAction(equal)).rejects.toMatchObject({ status: 503 });
  });

  it("writes a karaoke performance: one kelompok, at the place asked for, the others move along", async () => {
    const row = (n: number, time: string) => ({ id: uuid(n), sort: n, group_a_id: uuid(100 + n), group_b_id: null, scheduled_time: time, status: "menunggu" });
    db.answer = call => ({ data: call.table === "mw_karaoke_battles" ? [row(1, "20.20"), row(2, "20.24"), row(3, "20.28")] : call.filters.some(([name]) => name === "maybeSingle") ? null : [], error: null });
    await saveGameAction({ action: "karaoke_save", id: uuid(3), place: 1, groupId: uuid(103), status: "menunggu" });
    expect(writes("mw_karaoke_battles").map(call => (call.args[0] as { scheduled_time: string }).scheduled_time)).toEqual(["20.20", "20.24", "20.28"]);
    db.calls = [];
    await saveGameAction({ action: "karaoke_save", place: 4, groupId: uuid(104), status: "menunggu" });
    expect(writes("mw_karaoke_battles").map(call => call.args[0])).toEqual([expect.objectContaining({ scheduled_time: "20.32", group_a_id: uuid(104), group_b_id: null })]);
    expect(gameActionSchema.safeParse({ action: "karaoke_save", place: 1, groupId: "", status: "menunggu" }).success).toBe(false);
  });

  it("draws a new karaoke order, and none once the wheel told it", async () => {
    const row = (n: number) => ({ id: uuid(n), sort: n, group_a_id: uuid(100 + n), group_b_id: null, scheduled_time: `20.2${n}`, status: "menunggu" });
    let shuffled_at: string | null = null;
    db.answer = call => ({ data: call.table === "mw_karaoke_battles" ? [row(1), row(2), row(3)] : call.table === "mw_karaoke_state" ? { shuffled_at } : call.filters.some(([name]) => name === "maybeSingle") ? null : [], error: null });
    const random = vi.spyOn(Math, "random").mockReturnValue(0);
    expect((await saveGameAction({ action: "karaoke_shuffle" })).orderTold).toBe(false);
    expect(writes("mw_karaoke_battles").map(call => (call.args[0] as { group_a_id: string }).group_a_id)).toEqual([uuid(102), uuid(103), uuid(101)]);
    db.calls = [];
    shuffled_at = "2026-01-05T13:00:00Z";
    await expect(saveGameAction({ action: "karaoke_shuffle" })).rejects.toMatchObject({ status: 409, message: expect.stringContaining("sudah diumumkan") });
    expect(writes("mw_karaoke_battles")).toEqual([]);
    random.mockRestore();
  });

  it("saves where a BNS mission is played and what a ride is, and before their migration saves the rest", async () => {
    const cell = { action: "bingo_cell_save" as const, row: 2, col: 3, category: "Rides" as const, title: "Mega Disco", description: "", placeName: "Mega Disco", about: "Cakram besar.", points: 150 };
    const ride = { action: "ride_save" as const, id: uuid(40), name: "Scream Tower", tier: "Seru" as const, points: 150, heightReq: "", photoRule: "", about: "Naik ke puncak menara.", slotsPerGroup: 3, active: true, reserve: false };
    db.answer = () => ({ data: [{ id: uuid(40) }], error: null });
    await saveGameAction(gameActionSchema.parse(cell));
    await saveGameAction(gameActionSchema.parse(ride));
    expect(writes("mw_bingo_cells").map(call => call.args[0])).toEqual([expect.objectContaining({ place_name: "Mega Disco", about: "Cakram besar." })]);
    expect(writes("mw_wahana_rides").map(call => call.args[0])).toEqual([expect.objectContaining({ about: "Naik ke puncak menara." })]);

    db.calls = [];
    db.answer = call => (call.op !== "select" && "about" in (call.args[0] as object) ? { data: null, error: { code: "PGRST204", message: "Could not find the 'about' column" } } : { data: [{ id: uuid(40) }], error: null });
    await saveGameAction(gameActionSchema.parse(cell));
    await saveGameAction(gameActionSchema.parse(ride));
    expect(writes("mw_bingo_cells")[1].args[0]).not.toHaveProperty("place_name");
    expect(writes("mw_wahana_rides")[1].args[0]).toMatchObject({ name: "Scream Tower" });
  });

  it("removes a square's photo with the square", async () => {
    db.answer = call => ({ data: call.table === "mw_bingo_cells" ? [{ id: uuid(50), row_idx: 0, col_idx: 0, image_key: "main-wam/game/bingo/a.jpg" }] : [], error: null });
    await saveGameAction({ action: "bingo_cell_clear", row: 0, col: 0 });
    expect(storage.removed).toEqual(["main-wam/game/bingo/a.jpg"]);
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
