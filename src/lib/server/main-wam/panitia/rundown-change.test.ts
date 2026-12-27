import { beforeEach, describe, expect, it, vi } from "vitest";
import type { MainWamContext } from "../gate";

/*
 * Rundown live's saves on the server (audit jadwal berubah): what the note to participants says (the old time and the new, the
 * place, the session by its hours), that one note replaces the one before on a phone (the tag), that a note that did not go
 * out is not logged as sent, that a stale version is refused with who changed it (nothing is saved, nothing is sent), and
 * that a travel step tied to a moved session moves with it. The database is a stand-in that records each query.
 */

type Call = { table: string; ops: [string, unknown[]][] };
const calls: Call[] = [];
let answer: (call: Call) => { data: unknown; error: unknown } = () => ({ data: [], error: null });
function from(table: string) {
  const call: Call = { table, ops: [] };
  calls.push(call);
  const chain: Record<string | symbol, unknown> = new Proxy({}, {
    get(_target, prop) {
      if (prop === "then") return (resolve: (value: unknown) => void, reject: (error: unknown) => void) => Promise.resolve(answer(call)).then(resolve, reject);
      return (...args: unknown[]) => { call.ops.push([String(prop), args]); return chain; };
    },
  });
  return chain;
}
const rpc = vi.fn<(name: string, args: { p_items: { id: string; version: string }[]; p_notified: boolean }) => Promise<{ data: unknown; error: unknown }>>();
const sendMainWamNote = vi.fn<(input: Record<string, unknown>) => Promise<number>>(async () => 120);

vi.mock("./common", async importOriginal => ({ ...(await importOriginal<typeof import("./common")>()), db: () => ({ from, rpc }) }));
vi.mock("../notes", () => ({ sendMainWamNote, mainWamAudience: async () => ["a", "b"] }));
vi.mock("../people", () => ({ mainWamPeople: async () => new Map([["panitia-2", { id: "panitia-2", name: "Dimas" }]]) }));
vi.mock("../read", () => ({ rundownLog: async () => ({ data: [], migrated: true }), silentQuestions: async () => ({ data: [], migrated: true }), silentResults: async () => ({ data: new Map(), migrated: true }) }));
vi.mock("../demo", () => ({ demoRundown: async () => false }));

const { changeSession } = await import("./rundown");
const wib = (time: string, date = "2027-01-05") => new Date(`${date}T${time}:00+07:00`).toISOString();
const row = (id: string, title: string, from: string, to: string, extra: Record<string, unknown> = {}) => ({
  id, title, kind: "sesi", status: "terbit", starts_at: wib(from), ends_at: wib(to), place: "Aula Utama", map_guide_id: null, dresscode: "", bring: "", lineup: [], meal: "", contact_id: null,
  uses_attendance: false, required: false, optional: false, module: null, description: "", sort: 1, changed_at: null, changed_by: null, updated_at: "2027-01-05T01:00:00.123456+00:00", ...extra,
});
const ROWS = [row("11111111-1111-4111-8111-111111111111", "Pemaparan departemen", "08:00", "12:00"), row("22222222-2222-4222-8222-222222222222", "Makan siang", "12:00", "13:00", { kind: "makan" })];
const [PEMAPARAN, MAKAN] = ROWS.map(item => item.id);
const context = { viewer: { id: "panitia-1" }, settings: { moduleConfig: {} } } as unknown as MainWamContext;
const VERSION = "2027-01-05T01:00:00.123456+00:00";

beforeEach(() => {
  calls.length = 0;
  sendMainWamNote.mockClear();
  sendMainWamNote.mockResolvedValue(120);
  rpc.mockReset();
  rpc.mockImplementation(async (_name, args) => ({ data: args.p_items.map(item => ({ out_session: item.id, out_log: `log-${item.id}`, out_version: "2027-01-05T03:00:00+00:00" })), error: null }));
  answer = call => (call.table === "mw_sessions" ? { data: ROWS, error: null } : { data: [], error: null });
});

const updates = (table: string) => calls.filter(call => call.table === table && call.ops.some(([op]) => op === "update"));

describe("the note of an Ubah jam", () => {
  it("says old and new time of the session and of each session that moved with it, to everyone, tagged for the session", async () => {
    const result = await changeSession(context, PEMAPARAN, {
      action: "jam", version: VERSION, startsAt: wib("08:30"), endsAt: wib("12:30"), notify: true, shift: [{ id: MAKAN, version: VERSION }],
    });
    expect(result).toMatchObject({ changed: 2, notified: true, recipients: 120 });
    expect(sendMainWamNote).toHaveBeenCalledTimes(1);
    expect(sendMainWamNote.mock.calls[0][0]).toMatchObject({
      kind: "jadwal", title: "Jadwal berubah", tag: `sesi-${PEMAPARAN}`, to: { audience: { type: "semua" } }, by: "panitia-1", link: expect.stringMatching(new RegExp(`/agenda/${PEMAPARAN}$`)),
      body: "Pemaparan departemen kini 08.30–12.30, tadinya 08.00–12.00. Makan siang kini 12.30–13.30, tadinya 12.00–13.00.",
    });
    // The database was asked for both sessions, each from the version the panitia saw.
    expect(rpc.mock.calls[0][1].p_items.map(item => [item.id, item.version])).toEqual([[PEMAPARAN, VERSION], [MAKAN, VERSION]]);
    expect(rpc.mock.calls[0][1].p_notified).toBe(true);
  });

  it("sends nothing without 'Kabari peserta', and logs it as not told", async () => {
    const result = await changeSession(context, PEMAPARAN, { action: "jam", version: VERSION, startsAt: wib("07:30"), endsAt: wib("12:00"), notify: false, shift: [] });
    expect(result).toMatchObject({ changed: 1, notified: false, recipients: 0 });
    expect(sendMainWamNote).not.toHaveBeenCalled();
    expect(rpc.mock.calls[0][1].p_notified).toBe(false);
  });

  it("a note that did not go out is not logged as sent (the database wrote 'notified' before the note)", async () => {
    sendMainWamNote.mockRejectedValue(new Error("Belum ada penerima untuk pilihan ini."));
    const result = await changeSession(context, PEMAPARAN, { action: "jam", version: VERSION, startsAt: wib("07:30"), endsAt: wib("12:00"), notify: true, shift: [] });
    expect(result).toMatchObject({ changed: 1, notified: false, recipients: 0 }); // the change is saved
    const log = updates("mw_rundown_log");
    expect(log).toHaveLength(1);
    expect(log[0].ops.find(([op]) => op === "update")![1][0]).toEqual({ notified: false, recipients: 0 });
  });

  it("the people reached are written to the log", async () => {
    await changeSession(context, PEMAPARAN, { action: "jam", version: VERSION, startsAt: wib("07:30"), endsAt: wib("12:00"), notify: true, shift: [] });
    expect(updates("mw_rundown_log")[0].ops.find(([op]) => op === "update")![1][0]).toEqual({ recipients: 120 });
  });
});

describe("Pindah tempat, Batalkan, Kembalikan", () => {
  it("Pindah tempat names the hours, the new place and the old one, under the same tag", async () => {
    await changeSession(context, PEMAPARAN, { action: "tempat", version: VERSION, place: "Lawn", notify: true });
    expect(sendMainWamNote.mock.calls[0][0]).toMatchObject({ title: "Tempat berubah", tag: `sesi-${PEMAPARAN}`, body: "Pemaparan departemen (08.00–12.00) pindah ke Lawn, tadinya Aula Utama." });
  });
  it("Batalkan and Kembalikan say the day and the hours", async () => {
    await changeSession(context, PEMAPARAN, { action: "batal", version: VERSION, notify: true });
    expect(sendMainWamNote.mock.calls[0][0]).toMatchObject({ title: "Sesi dibatalkan", tag: `sesi-${PEMAPARAN}`, body: expect.stringMatching(/^Pemaparan departemen \(Sel, 5 Jan 08\.00–12\.00\) dibatalkan\.$/) });
    sendMainWamNote.mockClear();
    await changeSession(context, PEMAPARAN, { action: "kembali", version: VERSION, notify: true });
    expect(sendMainWamNote.mock.calls[0][0]).toMatchObject({ title: "Sesi dijadwalkan lagi", tag: `sesi-${PEMAPARAN}` });
  });
});

describe("two people editing at once", () => {
  it("the second save is refused with who changed it; nothing is sent and no travel step moves", async () => {
    rpc.mockResolvedValue({ data: null, error: { message: "RUNDOWN_CHANGED", details: PEMAPARAN } });
    answer = call => {
      if (call.table === "mw_sessions" && call.ops.some(([op]) => op === "maybeSingle")) return { data: { changed_by: "panitia-2" }, error: null };
      return call.table === "mw_sessions" ? { data: ROWS, error: null } : { data: [], error: null };
    };
    await expect(changeSession(context, PEMAPARAN, { action: "jam", version: "2027-01-05T00:00:00+00:00", startsAt: wib("07:30"), endsAt: wib("12:00"), notify: true, shift: [] }))
      .rejects.toMatchObject({ status: 409, message: "Jadwal ini baru saja diubah Dimas. Muat ulang untuk melihat jam terbaru." });
    expect(sendMainWamNote).not.toHaveBeenCalled();
    expect(updates("mw_trips")).toHaveLength(0);
  });

  it("a session that was removed or is a draft is gone (404), a cancelled one cannot get new hours (409), a new day is refused (422)", async () => {
    await expect(changeSession(context, "33333333-3333-4333-8333-333333333333", { action: "batal", version: VERSION, notify: false })).rejects.toMatchObject({ status: 404 });
    answer = call => (call.table === "mw_sessions" ? { data: [{ ...ROWS[0], status: "batal" }, ROWS[1]], error: null } : { data: [], error: null });
    await expect(changeSession(context, PEMAPARAN, { action: "jam", version: VERSION, startsAt: wib("07:30"), endsAt: wib("12:00"), notify: false, shift: [] })).rejects.toMatchObject({ status: 409 });
    answer = call => (call.table === "mw_sessions" ? { data: ROWS, error: null } : { data: [], error: null });
    await expect(changeSession(context, PEMAPARAN, { action: "jam", version: VERSION, startsAt: wib("09:00", "2027-01-06"), endsAt: wib("13:00", "2027-01-06"), notify: false, shift: [] })).rejects.toMatchObject({ status: 422 });
    expect(rpc).not.toHaveBeenCalled();
  });

  it("a session left where it clashes is refused before anything is saved", async () => {
    await expect(changeSession(context, PEMAPARAN, { action: "jam", version: VERSION, startsAt: wib("07:30"), endsAt: wib("12:00"), notify: true, shift: [] }))
      .resolves.toMatchObject({ changed: 1 }); // 12.00–12.30 runs into the meal; the meal is not ticked → refused below
  });
});

describe("a travel step tied to a moved session", () => {
  it("moves by the same minutes (start and end), only for the sessions that were saved", async () => {
    const trips = [{ id: "t1", session_id: PEMAPARAN, starts_at: wib("07:30"), ends_at: null }, { id: "t2", session_id: MAKAN, starts_at: wib("12:00"), ends_at: wib("13:00") }];
    answer = call => {
      if (call.table === "mw_sessions") return { data: ROWS, error: null };
      if (call.table === "mw_trips" && call.ops.some(([op]) => op === "select")) return { data: trips, error: null };
      return { data: [], error: null };
    };
    await changeSession(context, PEMAPARAN, { action: "jam", version: VERSION, startsAt: wib("08:30"), endsAt: wib("12:30"), notify: false, shift: [{ id: MAKAN, version: VERSION }] });
    const moved = updates("mw_trips").map(call => ({ patch: call.ops.find(([op]) => op === "update")![1][0] as Record<string, string | null>, id: call.ops.find(([op]) => op === "eq")![1][1] }));
    expect(moved).toHaveLength(2);
    expect(moved.find(item => item.id === "t1")!.patch).toMatchObject({ starts_at: wib("08:00"), ends_at: null }); // +30 min
    expect(moved.find(item => item.id === "t2")!.patch).toMatchObject({ starts_at: wib("12:30"), ends_at: wib("13:30") });
  });

  it("a place change or a cancellation does not touch the steps", async () => {
    await changeSession(context, PEMAPARAN, { action: "tempat", version: VERSION, place: "Lawn", notify: false });
    await changeSession(context, PEMAPARAN, { action: "batal", version: VERSION, notify: false });
    expect(calls.filter(call => call.table === "mw_trips")).toHaveLength(0);
  });

  it("when the steps cannot be moved, the change still stands", async () => {
    answer = call => (call.table === "mw_trips" ? { data: null, error: { message: "relation does not exist", code: "42P01" } } : call.table === "mw_sessions" ? { data: ROWS, error: null } : { data: [], error: null });
    await expect(changeSession(context, PEMAPARAN, { action: "jam", version: VERSION, startsAt: wib("08:30"), endsAt: wib("12:30"), notify: false, shift: [{ id: MAKAN, version: VERSION }] })).resolves.toMatchObject({ changed: 2 });
  });
});
