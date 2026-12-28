import { beforeEach, describe, expect, it, vi } from "vitest";
import { gtsOptions, gtsPoints, gtsSessionOpen } from "@/lib/main-wam/gts";
import { defaultSettings } from "@/lib/main-wam/settings";
import type { MainWamViewer } from "@/lib/main-wam/types";
import { callsOf, fake, newRequest, type Query } from "./fake-db.test-helper";

/*
 * Guess the Spot on the server, against the stand-in database: the points come from the slot and the
 * server's clock (created_at of the try to now), never from the phone; one guess per level; a closed
 * session, a level without a photo and someone outside a kelompok are refused. The panitia's Buka and
 * Tutup write status, opens_at and closes_at. Names are invented.
 */

vi.mock("server-only", () => ({}));
vi.mock("react", async original => (await import("./fake-db.test-helper")).reactMock(original as () => Promise<typeof import("react")>));
vi.mock("../supabase/admin", async () => (await import("./fake-db.test-helper")).supabaseMock());
vi.mock("../r2", () => ({ isR2Configured: () => true, presignDownload: async (key: string) => `https://storage.test/${key}` }));
vi.mock("./demo", () => ({ demoOn: async () => false }));
const notes = vi.hoisted(() => ({ sent: [] as Record<string, unknown>[] }));
vi.mock("./notes", () => ({ trySendMainWamNote: async (note: Record<string, unknown>) => { notes.sent.push(note); return 1; } }));
const people = vi.hoisted(() => new Map([
  ["a", { id: "a", name: "Raka", fullName: "Raka Wiratama", department: "", photo: null, active: true }],
  ["b", { id: "b", name: "Rina", fullName: "Rina Contoh", department: "", photo: null, active: true }],
]));
vi.mock("./people", () => ({ mainWamPeople: async () => people }));
const ai = vi.hoisted(() => ({ asked: 0, text: '{"nilai": 50}' }));
vi.mock("../ai/assistant", () => ({ askAssistant: async () => { ai.asked += 1; return { ok: true, text: ai.text, provider: "anthropic", model: "tes", ms: 1, attempts: [] }; } }));
const seats = vi.hoisted(() => ({ mine: "Gerbong EKS-4 · Kursi 4A" }));
vi.mock("./read", () => ({ listGroupsReal: async () => ({ migrated: true, data: [{ id: GROUP, number: 3, name: "NEBULA", sort: 3, members: [{ employeeId: ME }, { employeeId: OTHER }] }] }),
  listTrips: async () => ({ migrated: true, data: [{ id: "bus", kind: "bus" }, { id: "kereta", kind: "kereta" }] }),
  seatsOf: async () => ({ migrated: true, data: [{ tripId: "bus", seat: "Bus 2" }, { tripId: "kereta", seat: seats.mine }] }) }));

const ME = "22222222-2222-4222-8222-222222222222";
const OTHER = "33333333-3333-4333-8333-333333333333";
const GROUP = "44444444-4444-4444-8444-444444444444";
const SESSION = "55555555-5555-4555-8555-555555555555";
const SPOT = "66666666-6666-4666-8666-666666666666";
const ATTEMPT = "77777777-7777-4777-8777-777777777777";
const NOW = new Date("2027-01-05T04:00:00.000Z");
const ago = (sec: number) => new Date(NOW.getTime() - sec * 1000).toISOString();

const viewer = (extra: Partial<MainWamViewer> = {}): MainWamViewer => ({ id: ME, name: "Sekar", fullName: "Sekar Contoh", department: "CoE", photo: null, roles: [], tester: false, group: null, room: null, ...extra });
const context = (extra: Partial<MainWamViewer> = {}) => ({ viewer: viewer(extra), settings: defaultSettings() });

let session: Record<string, unknown> | null;
let slot: Record<string, unknown> | null;
let spot: Record<string, unknown> | null;
let member: Record<string, unknown> | null;
let attempt: Record<string, unknown> | null;
let updated: unknown[];

const first = (q: Query) => q.calls[0]?.[0];
function answer(q: Query) {
  switch (q.table) {
    case "mw_gts_sessions": return first(q) === "update" ? { data: null } : { data: session ? [session] : [] };
    case "mw_gts_slots": return { data: slot ? [slot] : [] };
    case "mw_gts_spots": return { data: spot ? [spot] : [] };
    case "mw_group_members": return { data: member ? [member] : [] };
    case "mw_gts_attempts":
      if (first(q) === "update") return { data: updated };
      if (first(q) === "upsert") return { data: null };
      return { data: attempt ? [attempt] : [] };
    default: return { data: [] };
  }
}

beforeEach(() => {
  newRequest(false);
  fake.answer = answer;
  session = { id: SESSION, title: "Sesi Uji", status: "dibuka", opens_at: ago(600), closes_at: new Date(NOW.getTime() + 3_000_000).toISOString() };
  slot = { session_id: SESSION, level: 2, spot_id: SPOT, grid_size: 5, target_sec: 120, points_fast: 60, points_slow: 36, guess_bonus: 50 };
  spot = { id: SPOT, name: "Taman Kenanga", image_key: "wam/gts/kenanga.jpg", distractors: ["Bukit Lembayung", "Danau Sunyi", "Pasar Embun"] };
  member = { group_id: GROUP };
  attempt = { id: ATTEMPT, session_id: SESSION, level: 2, created_at: ago(45), guessed_spot: null, guess_correct: false, points: 0 };
  updated = [{ id: ATTEMPT }];
  notes.sent = [];
});

const updateOf = () => {
  const q = fake.queries.find(item => item.table === "mw_gts_attempts" && first(item) === "update");
  return q ? (q.calls[0][1] as Record<string, unknown>) : null;
};

describe("scoring", () => {
  const level = { targetSec: 120, pointsFast: 60, pointsSlow: 36, guessBonus: 50 };
  it("gives the fast points within the target and the bonus for a right guess", () => {
    expect(gtsPoints(level, 120, true)).toBe(110);
    expect(gtsPoints(level, 121, true)).toBe(86);
    expect(gtsPoints(level, 30, false)).toBe(60);
    expect(gtsPoints(level, 500, false)).toBe(36);
  });
  it("opens only while dibuka and before closes_at; a stale closes_at does not close it", () => {
    expect(gtsSessionOpen({ status: "dibuka", opensAt: ago(60), closesAt: ago(-60) }, NOW)).toBe(true);
    expect(gtsSessionOpen({ status: "dibuka", opensAt: ago(600), closesAt: ago(10) }, NOW)).toBe(false);
    expect(gtsSessionOpen({ status: "dibuka", opensAt: ago(60), closesAt: ago(3600) }, NOW)).toBe(true);
    expect(gtsSessionOpen({ status: "selesai", opensAt: null, closesAt: null }, NOW)).toBe(false);
  });
  it("offers the answer among the distractors in name order, without repeats", () => {
    expect(gtsOptions("Taman Kenanga", ["Danau Sunyi", "taman kenanga", "Bukit Lembayung", "Pasar Embun", "Lembah Lima"])).toEqual(["Bukit Lembayung", "Danau Sunyi", "Pasar Embun", "Taman Kenanga"]);
  });
});

describe("playGts", () => {
  it("scores a right guess within the target from the server's clock and saves it with the kelompok", async () => {
    const { playGts } = await import("./gts");
    const result = await playGts(context(), { action: "tebak", sessionId: SESSION, level: 2, guess: "Taman Kenanga" }, NOW);
    expect(result.attempt).toMatchObject({ done: true, correct: true, points: 110, answer: "Taman Kenanga" });
    expect(result.durationSec).toBe(45);
    expect(updateOf()).toEqual({ duration_sec: 45, guessed_spot: "Taman Kenanga", guess_correct: true, points: 110, group_id: GROUP });
    const q = fake.queries.find(item => item.table === "mw_gts_attempts" && first(item) === "update")!;
    expect(callsOf(q, "is")).toEqual([["guessed_spot", null]]);
  });

  it("gives only the slow points for a late, wrong guess", async () => {
    attempt = { ...attempt, created_at: ago(400) };
    const { playGts } = await import("./gts");
    const result = await playGts(context(), { action: "tebak", sessionId: SESSION, level: 2, guess: "Danau Sunyi" }, NOW);
    expect(result.attempt).toMatchObject({ correct: false, points: 36 });
    expect(updateOf()).toMatchObject({ duration_sec: 400, guess_correct: false, points: 36 });
  });

  it("starts a level without restarting the clock of an earlier start", async () => {
    attempt = null;
    const { playGts } = await import("./gts");
    await playGts(context(), { action: "mulai", sessionId: SESSION, level: 2 }, NOW);
    const q = fake.queries.find(item => item.table === "mw_gts_attempts" && first(item) === "upsert")!;
    expect(q.calls[0][1]).toEqual({ session_id: SESSION, level: 2, employee_id: ME, group_id: GROUP, spot_id: SPOT });
    expect(q.calls[0][2]).toEqual({ onConflict: "session_id,level,employee_id", ignoreDuplicates: true });
  });

  it("answers a guess sent again with the saved result, and scores nothing twice", async () => {
    const { playGts } = await import("./gts");
    attempt = { ...attempt, guessed_spot: "Danau Sunyi", guess_correct: false, points: 60 };
    const again = await playGts(context(), { action: "tebak", sessionId: SESSION, level: 2, guess: "Taman Kenanga" }, NOW);
    expect(again.attempt).toEqual({ started: true, done: true, guessed: "Danau Sunyi", correct: false, points: 60, answer: "Taman Kenanga" });
    expect(updateOf()).toBeNull();
  });

  it("two sends at the same moment: the one that saved nothing gives the saved result", async () => {
    const { playGts } = await import("./gts");
    updated = [];
    let reads = 0;
    const usual = fake.answer;
    fake.answer = q => {
      if (q.table !== "mw_gts_attempts" || first(q) !== "select") return usual(q);
      reads += 1;
      return { data: [reads === 1 ? attempt! : { ...attempt, guessed_spot: "Taman Kenanga", guess_correct: true, points: 110 }] };
    };
    const result = await playGts(context(), { action: "tebak", sessionId: SESSION, level: 2, guess: "Taman Kenanga" }, NOW);
    expect(result.attempt).toMatchObject({ done: true, correct: true, points: 110 });
  });

  it("refuses a guess off the list, a guess before the start, and a guess that was not saved", async () => {
    const { playGts } = await import("./gts");
    await expect(playGts(context(), { action: "tebak", sessionId: SESSION, level: 2, guess: "Kota Lain" }, NOW)).rejects.toMatchObject({ status: 422 });
    attempt = null;
    await expect(playGts(context(), { action: "tebak", sessionId: SESSION, level: 2, guess: "Taman Kenanga" }, NOW)).rejects.toMatchObject({ status: 409 });
    updated = [];
    attempt = { id: ATTEMPT, created_at: ago(45), guessed_spot: null };
    await expect(playGts(context(), { action: "tebak", sessionId: SESSION, level: 2, guess: "Taman Kenanga" }, NOW)).rejects.toMatchObject({ status: 409 });
  });

  it("refuses a closed session, a level without a photo, someone outside a kelompok and a Navigator", async () => {
    const { playGts } = await import("./gts");
    const guess = { action: "tebak" as const, sessionId: SESSION, level: 2, guess: "Taman Kenanga" };
    session = { ...session, status: "selesai" };
    await expect(playGts(context(), guess, NOW)).rejects.toMatchObject({ status: 409 });
    session = { ...session, status: "dibuka", closes_at: ago(5) };
    await expect(playGts(context(), guess, NOW)).rejects.toMatchObject({ status: 409 });
    session = { ...session, closes_at: null };
    spot = { ...spot, image_key: null };
    await expect(playGts(context(), guess, NOW)).rejects.toMatchObject({ status: 409 });
    spot = { ...spot, image_key: "wam/gts/kenanga.jpg" };
    member = null;
    await expect(playGts(context(), guess, NOW)).rejects.toMatchObject({ status: 403 });
    member = { group_id: GROUP };
    await expect(playGts(context({ position: "Intern" }), guess, NOW)).rejects.toMatchObject({ status: 404 });
    expect(updateOf()).toBeNull();
  });
});

describe("a colleague's photo (Guess the Person)", () => {
  beforeEach(() => { ai.asked = 0; spot = { id: SPOT, name: "Raka Wiratama", category: "teman", image_key: "wam/gts/a.jpg", distractors: [] }; });
  const guess = (...names: string[]) => ({ action: "tebak" as const, sessionId: SESSION, level: 2, guess: names });

  it("pays the full bonus for the full name and less for a short one, without the AI", async () => {
    const { playGts } = await import("./gts");
    expect(await playGts(context(), guess("raka wiratama"), NOW)).toMatchObject({ attempt: { correct: true, points: 110, answer: "Raka Wiratama" }, message: "Nama lengkap tepat, +110 poin" });
    const result = await playGts(context(), guess("raka"), NOW);
    expect(result).toMatchObject({ attempt: { correct: true, points: 95, guessed: "raka", names: [{ typed: "raka", score: 70 }] }, message: "Panggilan tepat, +95 poin" });
    expect(ai.asked).toBe(0);
  });

  it("gives part of the bonus for a name the AI calls nearly right, and none for someone else", async () => {
    const { playGts } = await import("./gts");
    expect(await playGts(context(), guess("Rakha W"), NOW)).toMatchObject({ attempt: { correct: false, points: 80, names: [{ score: 40 }] }, message: "Hampir tepat, +80 poin" });
    expect(updateOf()).toMatchObject({ guess_correct: false, points: 80, guessed_spot: '[{"typed":"Rakha W","score":40}]' });
    expect(ai.asked).toBe(1);
    expect(await playGts(context(), guess("Rina"), NOW)).toMatchObject({ attempt: { correct: false, points: 60 }, message: "Belum tepat, +60 poin susun" });
  });

  it("takes several colleagues in any order, and shares the bonus between them", async () => {
    spot = { ...spot, name: "Raka Wiratama & Rina Contoh" };
    const { playGts } = await import("./gts");
    expect(await playGts(context(), guess("rina contoh", "raka"), NOW)).toMatchObject({ attempt: { correct: true, points: 103, answer: "Raka Wiratama dan Rina Contoh" }, message: "2 dari 2 orang tepat, +103 poin" });
    expect(await playGts(context(), guess("Raka Wiratama", ""), NOW)).toMatchObject({ attempt: { correct: false, points: 85 }, message: "1 dari 2 orang tepat, +85 poin" });
    await expect(playGts(context(), guess("a b", "c d", "e f"), NOW)).rejects.toMatchObject({ status: 422 });
  });

  it("refuses an answer without a name in it, before anything is saved", async () => {
    const { playGts } = await import("./gts");
    await expect(playGts(context(), guess("123 ?"), NOW)).rejects.toMatchObject({ status: 422 });
    await expect(playGts(context(), guess("a".repeat(61)), NOW)).rejects.toMatchObject({ status: 422 });
    expect(updateOf()).toBeNull();
  });

  it("sends no choices and no name before the guess, reads a saved answer back, and hides a level without a photo", async () => {
    const { loadGts } = await import("./gts");
    const empty = { ...slot, level: 3, spot_id: null };
    fake.answer = q => (q.table === "mw_gts_slots" ? { data: [slot!, empty] } : answer(q));
    session = { ...session, title: "Sesi 2 · Menjelang tiba" };
    let view = await loadGts(context(), NOW);
    expect(view.sessions[0].title).toBe("Guess the Person");
    expect(view.sessions[0].levels).toHaveLength(1);
    expect(view.sessions[0].levels[0]).toMatchObject({ person: true, people: 1, options: [], attempt: { done: false, answer: null } });
    expect(JSON.stringify(view)).not.toMatch(/Raka|Rina/);
    attempt = { ...attempt, guessed_spot: '[{"typed":"Rakha","score":40}]', duration_sec: 45, points: 80 };
    view = await loadGts(context(), NOW);
    expect(view.sessions[0].levels[0].attempt).toMatchObject({ done: true, guessed: "Rakha", names: [{ typed: "Rakha", score: 40 }], answer: "Raka Wiratama" });
  });

  it("shows the panitia's own example, never one that names the colleague", async () => {
    const { loadGts } = await import("./gts");
    spot = { ...spot, distractors: ["Tulis seperti: Sutan Sjahrir"] };
    expect((await loadGts(context(), NOW)).sessions[0].levels[0].example).toBe("Tulis seperti: Sutan Sjahrir");
    newRequest(false);
    spot = { ...spot, distractors: ["Raka"] };
    expect((await loadGts(context(), NOW)).sessions[0].levels[0].example).toBeUndefined();
  });
});

describe("loadGts", () => {
  it("sends photos and choices only while the session is open, and never the answer before the guess", async () => {
    const { loadGts } = await import("./gts");
    let view = await loadGts(context(), NOW);
    const level = view.sessions[0].levels[0];
    expect(level).toMatchObject({ ready: true, imageUrl: "https://storage.test/wam/gts/kenanga.jpg" });
    expect(level.options).toHaveLength(4);
    expect(level.attempt).toMatchObject({ started: true, done: false, answer: null });
    expect(view.canPlay).toBe(true);
    session = { ...session, status: "belum" };
    view = await loadGts(context(), NOW);
    expect(view.sessions[0].levels[0]).toMatchObject({ imageUrl: null, options: [] });
  });
});

describe("soal acak per peserta", () => {
  const spotRow = (n: number, extra: Record<string, unknown> = {}) => ({ id: `spot-${n}`, name: `Tempat ${n}`, category: "lokasi", image_key: `wam/gts/${n}.jpg`, distractors: ["Bukit Lembayung"], active: true, ...extra });
  const slotRow = (level: number, grid: number, spotId: string | null) => ({ ...slot!, level, grid_size: grid, spot_id: spotId });
  let spots: Record<string, unknown>[];
  let bank: Record<string, unknown>[] | null;
  let tries: Record<string, unknown>[];
  /** false: migration 202612280050 has not run. */
  let migrated: boolean;
  const missing = { data: null, error: { code: "PGRST205", message: "Could not find the table 'public.mw_gts_bank'" } };

  beforeEach(() => {
    seats.mine = "Gerbong EKS-4 · Kursi 4A";
    spots = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => spotRow(n));
    bank = [6, 7].map(n => ({ session_id: SESSION, spot_id: `spot-${n}`, hard: false })).concat([8, 9, 10].map(n => ({ session_id: SESSION, spot_id: `spot-${n}`, hard: true })));
    tries = [];
    migrated = true;
    fake.answer = q => {
      if (q.table === "mw_gts_slots") return { data: [[1, 4], [2, 5], [3, 6], [4, 7], [5, 8]].map(([level, grid]) => slotRow(level, grid, `spot-${level}`)) };
      if (q.table === "mw_gts_bank") return migrated ? { data: bank } : missing;
      if (q.table === "mw_gts_spots") return { data: spots.filter(row => ((callsOf(q, "in")[0]?.[1] as string[]) ?? []).includes(row.id as string)) };
      if (q.table === "mw_gts_attempts" && first(q) === "select") {
        if (!migrated && String(q.calls[0][1]).includes("spot_id")) return { data: null, error: { code: "42703", message: "column mw_gts_attempts.spot_id does not exist" } };
        const level = callsOf(q, "eq").find(([column]) => column === "level")?.[1];
        return { data: tries.filter(row => level === undefined || row.level === level) };
      }
      return answer(q);
    };
  });
  const photos = async () => {
    const { loadGts } = await import("./gts");
    newRequest(false);
    return (await loadGts(context(), NOW)).sessions[0].levels.map(level => level.imageUrl!.match(/(\d+)\.jpg/)![1]).map(Number);
  };
  const easy = (n: number) => [1, 2, 6, 7].includes(n);

  it("gives the neighbour other photos, everyone two easy and three hard ones, and the same again on a reload", async () => {
    const mine = await photos();
    expect(mine.map(easy)).toEqual([true, true, false, false, false]);
    expect(await photos()).toEqual(mine);
    seats.mine = "Gerbong EKS-4 · Kursi 4B";
    const next = await photos();
    expect(next.map(easy)).toEqual([true, true, false, false, false]);
    expect(next.filter(n => mine.includes(n))).toEqual([]);
  });

  it("leaves a question of the bank out while it is switched off or has no photo", async () => {
    spots = spots.map(row => (row.id === "spot-6" ? { ...row, active: false } : row.id === "spot-7" ? { ...row, image_key: null } : row));
    const seen = new Set<number>();
    for (const seat of ["4A", "4B", "4C", "4D", "5A", "5B", "6A"]) { seats.mine = `Kursi ${seat}`; (await photos()).forEach(n => seen.add(n)); }
    expect([...seen].filter(easy).sort()).toEqual([1, 2]);
  });

  it("saves the question with the start, sends it back, and scores the guess against it", async () => {
    const { playGts } = await import("./gts");
    const [mine] = await photos();
    newRequest(false);
    fake.answer = (usual => q => (q.table === "mw_gts_attempts" && first(q) === "upsert" ? (tries = [{ ...attempt, level: 1, spot_id: (q.calls[0][1] as { spot_id: string }).spot_id }], { data: null }) : usual(q)))(fake.answer);
    const started = await playGts(context(), { action: "mulai", sessionId: SESSION, level: 1 }, NOW);
    expect(tries[0].spot_id).toBe(`spot-${mine}`);
    expect(started.question).toMatchObject({ id: `spot-${mine}`, imageUrl: `https://storage.test/wam/gts/${mine}.jpg`, options: ["Bukit Lembayung", `Tempat ${mine}`] });
    // The bank changes while the level is played: the question on the phone stays the one that counts.
    bank = [];
    expect((await photos())[0]).toBe(mine);
    expect(await playGts(context(), { action: "tebak", sessionId: SESSION, level: 1, guess: `Tempat ${mine}` }, NOW)).toMatchObject({ attempt: { correct: true, answer: `Tempat ${mine}` } });
  });

  it("before the migration: the five photos of the slots, still in another order for the neighbour, and a start without the new column", async () => {
    migrated = false;
    const mine = await photos();
    expect([...mine].sort()).toEqual([1, 2, 3, 4, 5]);
    seats.mine = "Kursi 4B";
    const next = await photos();
    next.forEach((n, index) => expect(n).not.toBe(mine[index]));
    const { playGts } = await import("./gts");
    newRequest(false);
    tries = [{ ...attempt, level: 1 }];
    await playGts(context(), { action: "mulai", sessionId: SESSION, level: 1 }, NOW);
    const q = fake.queries.find(item => item.table === "mw_gts_attempts" && first(item) === "upsert")!;
    expect(q.calls[0][1]).not.toHaveProperty("spot_id");
  });

  it("shows the panitia every question in play with its kind, and which ones have no photo", async () => {
    const { loadGtsControl } = await import("./gts");
    spots = spots.map(row => (row.id === "spot-7" ? { ...row, image_key: null } : row));
    const { questions } = (await loadGtsControl(NOW)).sessions[0];
    expect(questions).toHaveLength(10);
    expect(questions.find(item => item.id === "spot-6")).toEqual({ id: "spot-6", name: "Tempat 6", hard: false, hasPhoto: true });
    expect(questions.find(item => item.id === "spot-7")).toMatchObject({ hasPhoto: false });
    expect(questions.find(item => item.id === "spot-3")).toMatchObject({ hard: true });
  });
});

describe("controlGts", () => {
  it("opens for an hour, adds 15 minutes, and closes", async () => {
    const { controlGts } = await import("./gts");
    session = { ...session, status: "belum", opens_at: null, closes_at: null };
    await controlGts({ id: SESSION, action: "buka" }, NOW);
    let q = fake.queries.find(item => item.table === "mw_gts_sessions" && first(item) === "update")!;
    expect(q.calls[0][1]).toEqual({ status: "dibuka", opens_at: NOW.toISOString(), closes_at: new Date(NOW.getTime() + 3_600_000).toISOString() });

    newRequest(false);
    session = { ...session, status: "dibuka", opens_at: ago(600), closes_at: new Date(NOW.getTime() + 600_000).toISOString() };
    await controlGts({ id: SESSION, action: "tambah" }, NOW);
    q = fake.queries.find(item => item.table === "mw_gts_sessions" && first(item) === "update")!;
    expect(q.calls[0][1]).toEqual({ closes_at: new Date(NOW.getTime() + 600_000 + 900_000).toISOString() });

    newRequest(false);
    await controlGts({ id: SESSION, action: "tutup" }, NOW);
    q = fake.queries.find(item => item.table === "mw_gts_sessions" && first(item) === "update")!;
    expect(q.calls[0][1]).toEqual({ status: "selesai", closes_at: NOW.toISOString() });
  });

  it("tells everyone once when a game opens, by its own name, and says nothing for +15 menit or Tutup", async () => {
    const { controlGts } = await import("./gts");
    session = { ...session, title: "Sesi 1 · Berangkat", status: "belum", opens_at: null, closes_at: null };
    await controlGts({ id: SESSION, action: "buka" }, NOW);
    expect(notes.sent).toEqual([{
      kind: "kuis", title: "Guess the Spot sudah dibuka", body: "Terbuka 1 jam. Ketuk untuk main.",
      to: { audience: { type: "semua" } }, link: "/wam2026/game/guess-the-spot", by: null, tag: `game-${SESSION}`, pushTtl: 3600,
    }]);

    newRequest(false);
    session = { ...session, status: "dibuka", opens_at: ago(60), closes_at: ago(-3000) };
    await controlGts({ id: SESSION, action: "tambah" }, NOW);
    await controlGts({ id: SESSION, action: "tutup" }, NOW);
    expect(notes.sent).toHaveLength(1);
  });

  it("does not tell everyone again when Buka is pressed on a game that is still open, but does once its time was over", async () => {
    const { controlGts } = await import("./gts");
    await controlGts({ id: SESSION, action: "buka" }, NOW);
    expect(notes.sent).toEqual([]);
    newRequest(false);
    session = { ...session, opens_at: ago(7200), closes_at: ago(3600) };
    await controlGts({ id: SESSION, action: "buka" }, NOW);
    expect(notes.sent).toHaveLength(1);
  });

  it("calls a game with colleagues' photos Guess the Person", async () => {
    const { controlGts } = await import("./gts");
    session = { ...session, title: "Sesi 2 · Menjelang tiba", status: "belum", opens_at: null, closes_at: null };
    spot = { ...spot, name: "Raka Wiratama", category: "teman", distractors: [] };
    await controlGts({ id: SESSION, action: "buka" }, NOW);
    expect(notes.sent[0]).toMatchObject({ title: "Guess the Person sudah dibuka" });
  });

  it("counts each kelompok's finished levels and its average points per member", async () => {
    const { loadGtsControl } = await import("./gts");
    const rows = [
      { session_id: SESSION, level: 1, employee_id: ME, group_id: GROUP, guessed_spot: "Taman Kenanga", points: 95 },
      { session_id: SESSION, level: 2, employee_id: ME, group_id: GROUP, guessed_spot: null, points: 0 },
      { session_id: SESSION, level: 1, employee_id: OTHER, group_id: GROUP, guessed_spot: "Danau Sunyi", points: 27 },
    ];
    fake.answer = q => (q.table === "mw_gts_attempts" ? { data: rows } : answer(q));
    const view = await loadGtsControl(NOW);
    expect(view.sessions[0].groups).toEqual([{ id: GROUP, number: 3, name: "NEBULA", members: 2, players: 2, levelsDone: 2, points: 61 }]);
    expect(view.sessions[0].levels[0]).toMatchObject({ spot: "Taman Kenanga", hasPhoto: true });
  });

  it("counts every attempt past the database's 1,000 rows", async () => {
    const { loadGtsControl } = await import("./gts");
    const rows = Array.from({ length: 1200 }, () => ({ session_id: SESSION, level: 1, employee_id: ME, group_id: GROUP, guessed_spot: "Taman Kenanga", points: 10 }));
    fake.answer = q => {
      if (q.table !== "mw_gts_attempts") return answer(q);
      const [from, to] = (callsOf(q, "range")[0] ?? [0, 999]) as [number, number];
      return { data: rows.slice(from, Math.min(to + 1, from + 1000)) };
    };
    expect((await loadGtsControl(NOW)).sessions[0].groups[0]).toMatchObject({ levelsDone: 1200, points: 6000 });
  });
});
