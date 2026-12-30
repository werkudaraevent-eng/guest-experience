import { beforeEach, describe, expect, it, vi } from "vitest";
import type { MainWamContext } from "./gate";

/*
 * Night Bingo on the server against a stand-in database and storage: a member sends a photo in two steps
 * (signed key in the kelompok's own folder, checked JPEG), it is saved as the next attempt "ditinjau", the
 * AI's verdict becomes sah or ulangi only with the Bingo thresholds, a square that is sah or waiting takes no
 * photo, max_retries stops a square, a lost race is 409, and the panitia's decisions are guarded on the
 * status they expect. Made-up kelompok and people only.
 */
type Call = { table: string; op: string; args: unknown[]; columns?: string; filters: [string, unknown][] };
const db = vi.hoisted(() => ({
  calls: [] as Call[],
  answer: (() => ({ data: null, error: null })) as (call: Call) => { data: unknown; error: unknown },
  removed: [] as string[][],
  kind: "jpeg" as string,
}));

function builder(table: string) {
  const call: Call = { table, op: "select", args: [], filters: [] };
  const chain: Record<string, unknown> = {};
  for (const op of ["insert", "update", "upsert", "delete"]) chain[op] = (...args: unknown[]) => { call.op = op; call.args = args; return chain; };
  chain.select = (columns?: string) => { call.columns = columns; return chain; };
  for (const name of ["eq", "in"]) chain[name] = (column: string, value: unknown) => { call.filters.push([`${name}:${column}`, value]); return chain; };
  for (const name of ["order", "limit", "single", "maybeSingle"]) chain[name] = () => chain;
  chain.then = (resolve: (value: unknown) => void) => { db.calls.push(call); resolve(db.answer(call)); };
  return chain;
}
vi.mock("server-only", () => ({}));
vi.mock("../supabase/admin", () => ({ createPrivilegedClient: () => ({ from: builder }) }));
vi.mock("../r2", () => ({
  isR2Configured: () => true,
  removeObjects: async (keys: string[]) => { db.removed.push(keys); },
  presignDownload: async () => "https://r2.example/view",
  presignUpload: async () => "https://r2.example/up",
  verifyUpload: async () => db.kind,
}));
vi.mock("../ai/assistant", () => ({ askAssistant: async () => ({ ok: false, reason: "none", attempts: [] }) }));
const told = vi.hoisted(() => ({ finished: [] as [string, number][] }));
vi.mock("./bingo-selesai", () => ({ noteBingoFinished: async (group: string, missions: number) => { told.finished.push([group, missions]); } }));
vi.mock("./demo", () => ({ demoOn: async () => false }));
vi.mock("./read", () => ({ listGroupsReal: async () => ({ data: [{ id: GROUP_ID, number: 3, name: "KOMET" }], migrated: true }) }));
vi.mock("@/lib/pra-wam/session-token", () => ({ praWamSecret: () => "s".repeat(40) }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }), headers: async () => new Headers() }));

// The settings (with Kunci game) are read only where Supabase is set up; a clean release copy has no such variables.
vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "x");

const GROUP_ID = vi.hoisted(() => "00000000-0000-4000-8000-000000000001");
const bingo = await import("./bingo");

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const GROUP = GROUP_ID, CELL = uuid(20), ME = uuid(9), PANITIA = uuid(8), SUB = uuid(30);
const context = (group: string | null = GROUP, id = ME) => ({ viewer: { id, roles: [], group: group ? { id: group, number: 3, name: "KOMET", coordinator: false, size: 9 } : null }, settings: {} }) as unknown as MainWamContext;

type Sub = { id: string; cell_id: string; group_id: string; file_key: string | null; status: string; attempt: number; review_note: string | null; created_at: string };
let subs: Sub[];
let maxRetries: number;
let insertError: { code: string; message: string } | null;

beforeEach(() => {
  // During the game (planned hours 16.30 to 19.30): outside them no photo is signed.
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2027-01-06T17:30:00+07:00") });
  told.finished = []; db.calls = []; db.removed = []; db.kind = "jpeg"; subs = []; maxRetries = 3; insertError = null;
  db.answer = call => {
    if (call.table === "mw_bingo_cells") {
      const row = { id: CELL, row_idx: 0, col_idx: 0, category: "Rides", title: "Bianglala malam", description: "Foto bersama di depan bianglala.", points: 150 };
      return { data: call.filters.some(([name]) => name === "eq:id") ? row : [row], error: null };
    }
    if (call.table === "mw_bingo_settings") return { data: { ai_auto_pass_pct: 80, ai_review_pct: 40, max_retries: maxRetries, quick_reject_reasons: ["Foto gelap"] }, error: null };
    if (call.table === "mw_bingo_submissions") {
      if (call.op === "insert") {
        if (insertError) return { data: null, error: insertError };
        const row = { id: SUB, file_key: null, review_note: null, created_at: "2027-01-06T12:40:00Z", ...(call.args[0] as object) } as Sub;
        subs.push(row);
        return { data: { id: row.id }, error: null };
      }
      if (call.op === "update") {
        const id = call.filters.find(([name]) => name === "eq:id")?.[1];
        const expected = call.filters.find(([name]) => name === "eq:status")?.[1];
        const row = subs.find(sub => sub.id === id && (expected === undefined || sub.status === expected));
        if (!row) return { data: [], error: null };
        Object.assign(row, call.args[0]);
        return { data: [{ id: row.id }], error: null };
      }
      const id = call.filters.find(([name]) => name === "eq:id")?.[1];
      if (id) return { data: subs.find(sub => sub.id === id) ?? null, error: null };
      const group = call.filters.find(([name]) => name === "eq:group_id")?.[1];
      return { data: subs.filter(sub => !group || sub.group_id === group), error: null };
    }
    return { data: null, error: null };
  };
});

const lolos = async () => ({ putusan: "lolos" as const, skor: 92, alasan: ["Jelas"] });
const gagal = async () => ({ putusan: "gagal" as const, skor: 10, alasan: ["Bukan bianglala."] });
const ragu = async () => ({ putusan: "ragu" as const, skor: 60, alasan: ["Kurang jelas."] });

async function ticket(ctx = context()) {
  const start = await bingo.startBingoPhoto(ctx, { cellId: CELL, size: 2048 });
  return { cellId: CELL, key: start.key, token: start.token, size: 2048 };
}
const inserts = () => db.calls.filter(call => call.table === "mw_bingo_submissions" && call.op === "insert");

describe("where a mission is played", () => {
  const cell = { id: CELL, row_idx: 0, col_idx: 0, category: "Rides", title: "Mega Disco", description: null, points: 150 };
  const board = (row: object, missing = false) => {
    const before = db.answer;
    db.answer = call => (call.table !== "mw_bingo_cells" ? before(call)
      : missing && String(call.columns).includes("place_name") ? { data: null, error: { code: "42703", message: "column mw_bingo_cells.place_name does not exist" } } : { data: [row], error: null });
    return bingo.bingoBoard(context());
  };

  it("comes with the square: its place, a sentence and a signed photo, or no photo yet", async () => {
    const place = { place_name: "Mega Disco", about: "Cakram besar." };
    expect((await board({ ...cell, ...place, image_key: "main-wam/game/bingo/a.jpg" })).cells[0].place).toEqual({ name: "Mega Disco", about: "Cakram besar.", imageUrl: "https://r2.example/view" });
    expect((await board({ ...cell, ...place, image_key: null })).cells[0].place).toMatchObject({ imageUrl: null });
    expect((await board({ ...cell, place_name: null })).cells[0]).not.toHaveProperty("place");
  });

  it("is left out before its migration; the board still opens", async () => {
    const view = await board(cell, true);
    expect(view.cells[0]).toMatchObject({ title: "Mega Disco" });
    expect(view.cells[0]).not.toHaveProperty("place");
  });
});

describe("a member sends a Bingo photo", () => {
  it("signs a key in the kelompok's own folder for that square", async () => {
    const start = await bingo.startBingoPhoto(context(), { cellId: CELL, size: 2048 });
    expect(start.key).toMatch(new RegExp(`^main-wam/bingo/${GROUP}/${CELL}/[0-9a-f-]{36}\\.jpg$`));
    expect(start.token).toMatch(/^\d{10}\.[0-9a-f]{64}$/);
  });

  it("saves the first attempt as waiting when the AI doubts, with the AI's note for the panitia", async () => {
    const out = await bingo.confirmBingoPhoto(context(), await ticket(), Date.now(), ragu);
    expect(out.status).toBe("ditinjau");
    expect(inserts()[0].args[0]).toMatchObject({ cell_id: CELL, group_id: GROUP, employee_id: ME, status: "ditinjau", attempt: 1 });
    expect(subs[0].review_note).toContain("AI ragu");
    expect(out.cell).toMatchObject({ status: "ditinjau", attempts: 1 });
  });

  it("turns sah when the AI passes it, and ulangi with the AI's reason when it fails", async () => {
    expect((await bingo.confirmBingoPhoto(context(), await ticket(), Date.now(), lolos)).status).toBe("sah");
    expect(subs[0].status).toBe("sah");
    subs = [];
    const out = await bingo.confirmBingoPhoto(context(), await ticket(), Date.now(), gagal);
    expect(out.status).toBe("ulangi");
    expect(out.cell.note).toBe("Bukan bianglala.");
  });

  it("passes the Bingo thresholds to the AI check", async () => {
    let seen: unknown = null;
    await bingo.confirmBingoPhoto(context(), await ticket(), Date.now(), async (_cell, _key, settings) => { seen = settings; return { putusan: "ragu", alasan: [] }; });
    expect(seen).toMatchObject({ aiPass: 80, aiReview: 40, maxRetries: 3 });
  });

  it("refuses a square that is sah or still waiting (409), before signing anything", async () => {
    subs = [{ id: uuid(31), cell_id: CELL, group_id: GROUP, file_key: null, status: "ditinjau", attempt: 1, review_note: null, created_at: "" }];
    await expect(bingo.startBingoPhoto(context(), { cellId: CELL, size: 2048 })).rejects.toMatchObject({ status: 409 });
    subs[0].status = "sah";
    await expect(bingo.startBingoPhoto(context(), { cellId: CELL, size: 2048 })).rejects.toMatchObject({ status: 409, message: "Kotak ini sudah sah untuk kelompokmu." });
  });

  it("counts the next attempt after an ulangi and stops at max_retries", async () => {
    subs = [{ id: uuid(31), cell_id: CELL, group_id: GROUP, file_key: null, status: "ulangi", attempt: 1, review_note: "Foto gelap", created_at: "" }];
    const body = await ticket();
    await bingo.confirmBingoPhoto(context(), body, Date.now(), gagal);
    expect(inserts()[0].args[0]).toMatchObject({ attempt: 2 });
    subs.push({ id: uuid(32), cell_id: CELL, group_id: GROUP, file_key: null, status: "ulangi", attempt: 3, review_note: "Foto gelap", created_at: "" });
    await expect(bingo.startBingoPhoto(context(), { cellId: CELL, size: 2048 })).rejects.toMatchObject({ status: 409, message: "Batas 3 percobaan untuk kotak ini sudah habis. Hubungi panitia." });
  });

  it("refuses at the save too when the tries ran out meanwhile, and removes the upload", async () => {
    const body = await ticket();
    subs = [{ id: uuid(31), cell_id: CELL, group_id: GROUP, file_key: null, status: "ulangi", attempt: 3, review_note: null, created_at: "" }];
    await expect(bingo.confirmBingoPhoto(context(), body, Date.now(), ragu)).rejects.toMatchObject({ status: 409 });
    expect(inserts()).toHaveLength(0);
    expect(db.removed).toEqual([[body.key]]);
  });

  it("answers 409 when another member saved the same attempt first", async () => {
    insertError = { code: "23505", message: "duplicate key" };
    const body = await ticket();
    await expect(bingo.confirmBingoPhoto(context(), body, Date.now(), ragu)).rejects.toMatchObject({ status: 409 });
    expect(db.removed).toEqual([[body.key]]);
  });

  it("refuses a non-member, another kelompok's key, a bad token and a file that is not a JPEG", async () => {
    await expect(bingo.startBingoPhoto(context(null), { cellId: CELL, size: 2048 })).rejects.toMatchObject({ status: 403 });
    const body = await ticket();
    await expect(bingo.confirmBingoPhoto(context(uuid(2)), body, Date.now(), ragu)).rejects.toMatchObject({ status: 403 });
    await expect(bingo.confirmBingoPhoto(context(), { ...body, token: `${body.token.split(".")[0]}.${"0".repeat(64)}` }, Date.now(), ragu)).rejects.toMatchObject({ status: 403 });
    db.kind = "png";
    await expect(bingo.confirmBingoPhoto(context(), body, Date.now(), ragu)).rejects.toMatchObject({ status: 422 });
    expect(inserts()).toHaveLength(0);
  });
});

describe("the board", () => {
  it("shows each square's state for the viewer's kelompok", async () => {
    subs = [
      { id: uuid(31), cell_id: CELL, group_id: GROUP, file_key: null, status: "ulangi", attempt: 1, review_note: "Foto gelap", created_at: "" },
    ];
    const board = await bingo.bingoBoard(context());
    expect(board.mode).toBe("nyata");
    expect(board.group).toMatchObject({ number: 3, name: "KOMET" });
    expect(board.cells[0]).toMatchObject({ status: "ulangi", attempts: 1, maxAttempts: 3, note: "Foto gelap" });
    expect(board.canSubmit).toBe(true);
  });

  it("reads the squares only, without sending, for someone outside a kelompok", async () => {
    const board = await bingo.bingoBoard(context(null));
    expect(board.canSubmit).toBe(false);
    expect(board.cells[0].status).toBe("kosong");
  });
});

describe("the panitia's review", () => {
  beforeEach(() => { subs = [{ id: SUB, cell_id: CELL, group_id: GROUP, file_key: "k.jpg", status: "ditinjau", attempt: 1, review_note: null, created_at: "" }]; });

  it("approves a waiting photo with who and when", async () => {
    await bingo.reviewBingoSubmission(context(null, PANITIA), SUB, { action: "sah" });
    expect(subs[0]).toMatchObject({ status: "sah", reviewed_by: PANITIA });
  });

  it("asks for another photo with the quick reason", async () => {
    await bingo.reviewBingoSubmission(context(null, PANITIA), SUB, { action: "ulangi", reason: "Foto gelap" });
    expect(subs[0]).toMatchObject({ status: "ulangi", review_note: "Foto gelap" });
  });

  it("refuses a photo that was already reviewed, and takes an approval back only from sah", async () => {
    subs[0].status = "ulangi";
    await expect(bingo.reviewBingoSubmission(context(null, PANITIA), SUB, { action: "sah" })).rejects.toMatchObject({ status: 409 });
    await expect(bingo.reviewBingoSubmission(context(null, PANITIA), SUB, { action: "batal" })).rejects.toMatchObject({ status: 409 });
    subs[0].status = "sah";
    await bingo.reviewBingoSubmission(context(null, PANITIA), SUB, { action: "batal" });
    expect(subs[0]).toMatchObject({ status: "ditinjau", reviewed_by: null });
  });

  it("lists the queue with the kelompok's name and counts each sah square once", async () => {
    subs.push({ id: uuid(33), cell_id: CELL, group_id: GROUP, file_key: null, status: "sah", attempt: 2, review_note: null, created_at: "" });
    const review = await bingo.bingoReview();
    expect(review.items.map(item => [item.group, item.status])).toEqual([["KOMET", "tinjau"], ["KOMET", "sah"]]);
    expect(review.sahCells).toBe(1);
    expect(review.reasons).toEqual(["Foto gelap"]);
  });
});

describe("the end of the game and a finished board", () => {
  // Without a session in the rundown: the planned hours, until 19.30.
  const LATE = Date.parse("2027-01-06T19:30:00+07:00");
  const mode = (value: string) => ({ ...context(), settings: { mode: value } }) as unknown as MainWamContext;

  it("signs no new photo before the start or once the time is up, but keeps one that was signed before; mode uji stays open", async () => {
    await expect(bingo.startBingoPhoto(mode("semua"), { cellId: CELL, size: 1000 }, LATE)).rejects.toMatchObject({ status: 409, message: "Game BNS sudah ditutup pukul 19.30." });
    const SOON = Date.parse("2027-01-06T16:29:00+07:00");
    await expect(bingo.startBingoPhoto(mode("semua"), { cellId: CELL, size: 1000 }, SOON)).rejects.toMatchObject({ status: 409, message: "Game BNS belum dibuka. Mulai 16.30." });
    await expect(bingo.startBingoPhoto(mode("uji"), { cellId: CELL, size: 1000 }, SOON)).resolves.toHaveProperty("token");
    await expect(bingo.startBingoPhoto(mode("uji"), { cellId: CELL, size: 1000 }, LATE)).resolves.toHaveProperty("token");
    const { key, token } = await bingo.startBingoPhoto(mode("semua"), { cellId: CELL, size: 1000 }, LATE - 1000);
    await expect(bingo.confirmBingoPhoto(mode("semua"), { cellId: CELL, size: 1000, key, token }, LATE + 5000, ragu)).resolves.toMatchObject({ status: "ditinjau" });
  });

  it("tells once the last square is sah, and shows the kelompok as finished to the panitia", async () => {
    const usual = db.answer;
    const grid = Array.from({ length: 9 }, (_, i) => ({ id: i ? uuid(40 + i) : CELL, row_idx: Math.floor(i / 3), col_idx: i % 3, category: "Rides", title: `Misi ${i}`, description: null, points: 150 }));
    db.answer = call => (call.table === "mw_bingo_cells" && !call.filters.length ? { data: grid, error: null } : usual(call));
    subs = grid.slice(1).map((cell, i) => ({ id: uuid(60 + i), cell_id: cell.id, group_id: GROUP, file_key: null, status: i ? "sah" : "ditinjau", attempt: 1, review_note: null, created_at: "2027-01-06T12:00:00Z" }));
    subs.push({ id: SUB, cell_id: CELL, group_id: GROUP, file_key: null, status: "ditinjau", attempt: 1, review_note: null, created_at: "2027-01-06T12:00:00Z" });
    await bingo.reviewBingoSubmission(context(null, PANITIA), SUB, { action: "sah" });
    expect(told.finished).toEqual([]);
    await bingo.reviewBingoSubmission(context(null, PANITIA), uuid(60), { action: "sah" });
    expect(told.finished).toEqual([[GROUP, 9]]);
    const review = await bingo.bingoReview();
    expect(review.teams).toMatchObject([{ number: 3, name: "KOMET", done: 9, total: 9 }]);
    expect(review.teams![0].finishedAt).toBeTruthy();
  });

  it("closes at the panitia's Tutup, also in mode uji, and takes photos after the end once they press Buka", async () => {
    const usual = db.answer;
    let door: unknown = null;
    const { clearSharedReads } = await import("../shared-read");
    db.answer = call => (call.table === "mw_settings" ? { data: { id: 1, mode: "semua", module_config: { kunci: { "night-bingo": door } } }, error: null } : usual(call));
    const send = (value: string, now: number) => { clearSharedReads(); return bingo.startBingoPhoto(mode(value), { cellId: CELL, size: 1000 }, now); };
    door = { state: "kunci", at: "2027-01-06T18:00:00+07:00" };
    await expect(send("semua", LATE - 1000)).rejects.toMatchObject({ status: 409, message: "Game BNS sudah ditutup pukul 18.00." });
    await expect(send("uji", LATE - 1000)).rejects.toMatchObject({ status: 409 });
    door = { state: "buka", at: "2027-01-06T19:35:00+07:00" };
    await expect(send("semua", LATE + 600_000)).resolves.toHaveProperty("token");
    door = { state: "rusak" };
    await expect(send("semua", LATE)).rejects.toMatchObject({ status: 409 });
  });
});
