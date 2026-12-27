import { beforeEach, describe, expect, it, vi } from "vitest";
import { dayOf, dayStart, operasiInputSchema } from "@/lib/main-wam/admin/operasi";

/*
 * Admin WAM → Moderasi & Acara against a stand-in database: interns come from the position, tasks land on
 * the event day at 08.00 WIB, a task only goes to an active intern, a photo decision needs the admin's own
 * WAM account, the Klasemen switch is merged into module_config, Award Night writes only what changed, and
 * a comment someone else changed first is refused.
 */
type Call = { table: string; op: string; args: unknown[]; filters: [string, unknown][] };
const db = vi.hoisted(() => ({
  calls: [] as Call[],
  answer: (() => ({ data: [], error: null })) as (call: Call) => { data: unknown; error: unknown },
}));
const state = vi.hoisted(() => ({
  employeeId: "33333333-3333-4333-8333-333333333333" as string | null,
  moduleConfig: { survei: { formSlug: null }, mozaik: { columns: 50, rows: 36 }, demo: false, replacePraWam: false } as Record<string, unknown>,
  written: [] as Record<string, unknown>[],
  decided: [] as unknown[][],
  sessions: [] as { id: string; title: string; description: string; startsAt: string }[],
}));

function builder(table: string) {
  const call: Call = { table, op: "select", args: [], filters: [] };
  const chain: Record<string, unknown> = {};
  for (const op of ["insert", "update", "upsert", "delete"]) chain[op] = (...args: unknown[]) => { call.op = op; call.args = args; return chain; };
  chain.select = (...args: unknown[]) => { if (call.op === "select") call.args = args; return chain; };
  for (const name of ["eq", "neq", "in", "is"]) chain[name] = (column: string, value: unknown) => { call.filters.push([`${name}:${column}`, value]); return chain; };
  for (const name of ["order", "limit", "maybeSingle"]) chain[name] = () => chain;
  chain.then = (resolve: (value: unknown) => void) => { db.calls.push(call); resolve(db.answer(call)); };
  return chain;
}
vi.mock("../../supabase/admin", () => ({ createPrivilegedClient: () => ({ from: builder }) }));
vi.mock("../../admin-session", () => ({ currentAdmin: async () => ({ kind: state.employeeId ? "person" : "password", role: "admin", name: "Admin Contoh", employeeId: state.employeeId }) }));
vi.mock("../people", () => ({ mainWamPeople: async () => new Map([["44444444-4444-4444-8444-444444444444", { name: "Peserta Contoh" }]]) }));
vi.mock("../settings", () => ({
  mainWamSettingsState: async () => ({ event: { startDate: "2027-01-05" }, moduleConfig: state.moduleConfig }),
  writeSettingsColumns: async (values: Record<string, unknown>) => { state.written.push(values); },
}));
vi.mock("../read", () => ({ allSessionsReal: async () => ({ migrated: true, data: state.sessions }) }));
vi.mock("../panitia/moderation", () => ({
  realModeration: async () => ({ migrated: true, reported: [], hidden: [], now: "" }),
  moderatePhotoBy: async (...args: unknown[]) => { state.decided.push(args); },
}));

const { loadOperasi, saveOperasi } = await import("./operasi");

const INTERN = "11111111-1111-4111-8111-111111111111";
const STAFF = "22222222-2222-4222-8222-222222222222";
const COMMENT = "55555555-5555-4555-8555-555555555555";
const PHOTO = "66666666-6666-4666-8666-666666666666";
const employees = [
  { id: INTERN, full_name: "Intern Contoh", position: "Intern" },
  { id: STAFF, full_name: "Staf Contoh", position: "Event Executive" },
];
const writes = (table: string) => db.calls.filter(call => call.table === table && call.op !== "select");

beforeEach(() => {
  db.calls = [];
  state.employeeId = "33333333-3333-4333-8333-333333333333";
  state.written = [];
  state.decided = [];
  state.moduleConfig = { survei: { formSlug: null }, mozaik: { columns: 50, rows: 36 }, demo: false, replacePraWam: false };
  db.answer = call => {
    if (call.table === "employees") return { data: employees, error: null };
    if (call.table === "mw_intern_tasks" && call.op === "select") return { data: [{ id: "t1", title: "Cek mic", starts_at: "2027-01-06T01:00:00.000Z", assignee_id: INTERN, done_at: null }], error: null };
    if (call.table === "mw_photo_comment_reports") return { data: [{ comment_id: COMMENT }, { comment_id: COMMENT }], error: null };
    if (call.table === "mw_photo_comments" && call.op === "select") return { data: [{ id: COMMENT, photo_id: PHOTO, employee_id: "44444444-4444-4444-8444-444444444444", body: "Komentar contoh", created_at: "2027-01-05T03:00:00Z", status: "tampil", hidden_reason: null }], error: null };
    if (call.table === "mw_award_night_state" && call.op === "select") return { data: { reveal_stage: 2, wrapped_open: true }, error: null };
    if (call.op === "update") return { data: [{ id: "x" }], error: null };
    return { data: [], error: null };
  };
});

describe("event days", () => {
  it("puts a task at 08.00 WIB on its day and reads the day back", () => {
    expect(dayStart("2027-01-05", 1)).toBe("2027-01-05T01:00:00.000Z");
    expect(dayStart("2027-01-05", 4)).toBe("2027-01-08T01:00:00.000Z");
    expect(dayOf("2027-01-05", "2027-01-06T16:59:00.000Z")).toBe(2);
    expect(dayOf("2027-01-05", "2027-01-06T17:00:00.000Z")).toBe(3);
    expect(dayOf("2027-01-05", "2026-12-30T01:00:00.000Z")).toBe(1);
    expect(dayOf("bukan tanggal", "2027-01-08T01:00:00.000Z")).toBe(4);
  });
});

describe("loadOperasi", () => {
  it("reads interns, tasks, comments, Award Night and Klasemen", async () => {
    state.moduleConfig = { ...state.moduleConfig, klasemenTampil: true };
    const data = await loadOperasi();
    expect(data.interns).toEqual([{ id: INTERN, name: "Intern Contoh" }]);
    expect(data.tasks).toEqual([{ id: "t1", title: "Cek mic", day: 2, startsAt: "2027-01-06T01:00:00.000Z", assigneeId: INTERN, assignee: "Intern Contoh", done: false }]);
    expect(data.comments).toEqual([expect.objectContaining({ id: COMMENT, author: "Peserta Contoh", reports: 2, status: "tampil" })]);
    expect(data.acara).toEqual({ klasemenTampil: true, wrappedOpen: true, revealStage: 2, spill: { closed: false, sessions: [] } });
    expect(data.migrated).toBe(true);
  });
});

describe("saveOperasi", () => {
  const parse = (value: unknown) => operasiInputSchema.parse(value);

  it("adds a task for an active intern on its day", async () => {
    await saveOperasi(parse({ section: "task_add", title: "  Cek mic  ", assigneeId: INTERN, day: 2 }));
    expect(writes("mw_intern_tasks")[0].args[0]).toEqual({ title: "Cek mic", assignee_id: INTERN, starts_at: "2027-01-06T01:00:00.000Z" });
  });

  it("refuses a task for someone who is not an intern, without writing", async () => {
    await expect(saveOperasi(parse({ section: "task_add", title: "Cek mic", assigneeId: STAFF, day: 1 }))).rejects.toMatchObject({ status: 422 });
    expect(writes("mw_intern_tasks")).toEqual([]);
  });

  it("needs the admin's own WAM account to decide on a photo", async () => {
    state.employeeId = null;
    await expect(saveOperasi(parse({ section: "photo", photoId: PHOTO, action: "sembunyikan", from: "ditinjau" }))).rejects.toMatchObject({ status: 403 });
    expect(state.decided).toEqual([]);
    state.employeeId = "33333333-3333-4333-8333-333333333333";
    await saveOperasi(parse({ section: "photo", photoId: PHOTO, action: "sembunyikan", from: "ditinjau", reason: "tidak_pantas" }));
    expect(state.decided).toEqual([["33333333-3333-4333-8333-333333333333", PHOTO, { action: "sembunyikan", from: "ditinjau", reason: "tidak_pantas", note: "" }]]);
  });

  it("merges the Klasemen switch into module_config and drops it when off", async () => {
    await saveOperasi(parse({ section: "acara", klasemenTampil: true }));
    expect(state.written[0]).toEqual({ module_config: { ...state.moduleConfig, klasemenTampil: true } });
    state.moduleConfig = { ...state.moduleConfig, klasemenTampil: true };
    await saveOperasi(parse({ section: "acara", klasemenTampil: false }));
    expect(state.written[1].module_config).not.toHaveProperty("klasemenTampil");
    expect(writes("mw_award_night_state")).toEqual([]);
  });

  it("closes the spill of Gelar Karya with the short texts, shows what participants read, and opens it again", async () => {
    await expect(saveOperasi(parse({ section: "acara", spillClosed: true }))).rejects.toMatchObject({ status: 409 });
    const id = "77777777-7777-4777-8777-777777777777";
    state.sessions = [{ id, title: "Gelar Karya", description: "Keterangan lengkap.", startsAt: "2027-01-06T07:00:00Z" }];
    expect((await loadOperasi()).acara.spill).toEqual({ closed: false, sessions: [{ id, title: "Gelar Karya", description: "Keterangan lengkap." }] });
    await saveOperasi(parse({ section: "acara", spillClosed: true }));
    state.moduleConfig = state.written[0].module_config as Record<string, unknown>;
    expect(state.moduleConfig).toMatchObject({ mozaik: { columns: 50, rows: 36 }, spill: { texts: { [id]: { title: "Sesi Kelompok" } } } });
    expect((await loadOperasi()).acara.spill).toMatchObject({ closed: true, sessions: [{ id, title: "Sesi Kelompok" }] });
    await saveOperasi(parse({ section: "acara", spillClosed: false }));
    expect(state.written[1].module_config).not.toHaveProperty("spill");
    expect(writes("mw_award_night_state")).toEqual([]);
    state.sessions = [];
  });

  it("writes only the Award Night fields that changed", async () => {
    await saveOperasi(parse({ section: "acara", revealStage: 3 }));
    expect(writes("mw_award_night_state")[0].args[0]).toEqual({ id: 1, reveal_stage: 3 });
    expect(state.written).toEqual([]);
  });

  it("refuses to hide a comment someone already changed", async () => {
    db.answer = call => (call.op === "update" ? { data: [], error: null } : { data: [], error: null });
    await expect(saveOperasi(parse({ section: "comment", commentId: COMMENT, hidden: true }))).rejects.toMatchObject({ status: 409 });
    const update = writes("mw_photo_comments")[0];
    expect(update.filters).toEqual([["eq:id", COMMENT], ["eq:status", "tampil"]]);
  });

  it("refuses a reveal stage past the last one", () => {
    expect(operasiInputSchema.safeParse({ section: "acara", revealStage: 5 }).success).toBe(false);
  });
});
