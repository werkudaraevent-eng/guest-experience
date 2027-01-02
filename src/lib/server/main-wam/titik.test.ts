import { beforeEach, describe, expect, it, vi } from "vitest";
import { callsOf, fake, fakeClient, newRequest, spyWarn } from "./fake-db.test-helper";

/* Titik kumpul on the server: a phone's coordinates are judged and dropped, BOD is left alone, and one point is on at a time. */

const rpc = vi.fn();
vi.mock("../supabase/admin", () => ({ createPrivilegedClient: () => ({ from: fakeClient().from, rpc: (name: string, args: unknown) => { rpc(name, args); return fakeClient().rpc(name); } }) }));
vi.mock("../config", async original => ({ ...(await original<typeof import("../config")>()), isSupabaseConfigured: () => true }));
vi.mock("./people", () => ({ mainWamAttendees: async () => ["p1", "p2"], mainWamPeople: async () => new Map(["p1", "p2"].map(id => [id, { id, name: `Contoh ${id}`, department: "Contoh", photo: null }])) }));
const note = vi.hoisted(() => vi.fn(async () => 2));
vi.mock("./notes", () => ({ trySendMainWamNote: note }));
const { changeGather, gatherBoard, gatherNotice, gatherRecap, myGathers, saveGatherPing } = await import("./titik");

const NOW = new Date("2027-01-05T00:00:00Z");
const point = { id: "t1", name: "Stasiun Contoh", lat: -7.5, lng: 112.5, radius_m: 200 };
const open = { id: "r1", point_id: "t1", opened_at: "2027-01-04T23:30:00Z", closes_at: "2099-01-05T02:00:00Z", closed_at: null, mw_gather_points: point };
const peserta = { id: "p1", roles: [] }, bod = { id: "b1", roles: ["bod" as const] };
const who = (viewer: object) => ({ viewer }) as unknown as Parameters<typeof saveGatherPing>[0];
let run: object | null, person: object | null, said: string, broken: { code: string; message: string } | null;
beforeEach(() => {
  newRequest(false); rpc.mockClear(); note.mockClear();
  run = open; person = null; said = "sampai"; broken = null;
  fake.answer = query => {
    if (broken && /gather/.test(query.table)) return { error: broken };
    if (query.table === "rpc:mw_gather_ping") return { data: said };
    if (query.table === "mw_gather_runs") return { data: callsOf(query, "insert").length ? [{ id: "r2" }] : run ? [run] : [] };
    if (query.table === "mw_gather_points") return { data: [point] };
    if (query.table === "mw_gather_people") return { data: person ? [person] : [] };
    return { data: [] };
  };
});

describe("the participant's phone", () => {
  it("is told the point's name only, and nothing once arrived, for BOD, or drawn as someone else", async () => {
    expect(await gatherNotice(peserta)).toEqual({ run: "r1", name: "Stasiun Contoh" });
    person = { arrived_at: "2027-01-05T00:00:00Z" };
    expect(await gatherNotice(peserta)).toBeNull();
    person = null;
    expect(await gatherNotice(bod)).toBeNull();
    expect(await gatherNotice({ ...peserta, demo: { simulated: true } as never })).toBeNull();
  });

  it("keeps how far and never the coordinates", async () => {
    said = "jauh";
    expect(await saveGatherPing(who(peserta), { run: "r1", position: { latitude: -7.51234, longitude: 112.5, accuracy: 10 } }, NOW)).toEqual({ open: true, arrived: false, state: "jauh", distanceM: 1400 });
    expect(rpc.mock.calls).toEqual([["mw_gather_ping", { p_run: "r1", p_employee: "p1", p_state: "jauh", p_distance: 1400, p_near: null }]]);
    expect(JSON.stringify(fake.queries)).not.toContain("51234");
  });

  it("says the point is over without saving: finished, unknown, or BOD", async () => {
    const ping = { run: "r1", position: { latitude: -7.5, longitude: 112.5, accuracy: 10 } };
    run = { ...open, closes_at: "2027-01-04T23:59:00Z" };
    expect(await saveGatherPing(who(peserta), ping, NOW)).toEqual({ open: false, arrived: false });
    run = null;
    expect(await saveGatherPing(who(peserta), ping, NOW)).toEqual({ open: false, arrived: false });
    run = open;
    expect(await saveGatherPing(who(bod), ping, NOW)).toEqual({ open: false, arrived: false });
    expect(rpc).not.toHaveBeenCalled();
  });
});

describe("what a person's own screens say", () => {
  it("their own run only, and nothing for BOD", async () => {
    run = { ...open, session_id: "s1", mw_gather_people: [{ arrived_at: "2027-01-05T00:00:00Z" }] };
    expect(await myGathers(peserta, undefined, NOW)).toEqual([{ sessionId: "s1", name: "Stasiun Contoh", open: true, arrivedAt: "2027-01-05T00:00:00Z" }]);
    expect(callsOf(fake.queries[0], "eq")).toContainEqual(["mw_gather_people.employee_id", "p1"]);
    expect(await myGathers(bod, undefined, NOW)).toEqual([]);
  });
});

describe("the panitia", () => {
  it("reads everyone's history over the finished points, without the one that is on", async () => {
    expect(await gatherRecap(who(peserta), NOW)).toEqual({ migrated: true, runs: [], people: [] });
    run = { ...open, closed_at: "2027-01-04T23:50:00Z" };
    person = { run_id: "r1", employee_id: "p2", state: "sampai", arrived_at: "2027-01-04T23:40:00Z", method: "lokasi", distance_m: null, near: null, seen_at: null };
    expect((await gatherRecap(who(peserta), NOW)).people.map(item => [item.id, item.arrived])).toEqual([["p1", 0], ["p2", 1]]);
  });

  it("sees everyone expected, also who said nothing yet", async () => {
    person = { employee_id: "p2", state: "jauh", arrived_at: null, method: null, distance_m: 900, near: null, seen_at: NOW.toISOString() };
    const board = await gatherBoard(who(peserta), undefined, NOW);
    expect(board.run).toMatchObject({ id: "r1", open: true, name: "Stasiun Contoh" });
    expect(board.rows.map(row => [row.id, row.state, row.distanceM])).toEqual([["p1", null, null], ["p2", "jauh", 900]]);
  });

  it("finishes the point before it turns another on, and sends the notification only when asked", async () => {
    await changeGather(who(peserta), { action: "aktifkan", pointId: "t1", hours: 2, notify: false, sessionId: "s1" }, NOW);
    const runs = fake.queries.filter(query => query.table === "mw_gather_runs");
    expect(runs.map(query => query.calls[0][0])).toEqual(["update", "insert"]);
    expect(callsOf(runs[1], "insert")[0][0]).toMatchObject({ point_id: "t1", session_id: "s1", closes_at: "2027-01-05T02:00:00.000Z" });
    expect(note).not.toHaveBeenCalled();
    expect(await changeGather(who(peserta), { action: "aktifkan", pointId: "t1", hours: 2, notify: true, sessionId: null }, NOW)).toBe("Stasiun Contoh aktif. Notifikasi dikirim ke 2 orang.");
  });

  it("takes a finished point out of the history, never the one that is on", async () => {
    await expect(changeGather(who(peserta), { action: "buang", runId: "r1" }, NOW)).rejects.toMatchObject({ status: 409 });
    run = { ...open, closed_at: "2027-01-04T23:50:00Z" };
    expect(await changeGather(who(peserta), { action: "buang", runId: "r1" }, NOW)).toBe("Dihapus dari riwayat.");
    expect(callsOf(fake.queries.at(-1)!, "update")).toEqual([[{ removed_at: NOW.toISOString() }]]);
  });

  it("cannot undo an arrival the phone reported", async () => {
    await expect(changeGather(who(peserta), { action: "hadir", runId: "r1", employeeId: "p1", present: false }, NOW)).rejects.toMatchObject({ status: 409 });
  });
});

it("before the migration: the phone does nothing, the board says it waits, a change answers 503", async () => {
  spyWarn();
  broken = { code: "42P01", message: "relation \"public.mw_gather_runs\" does not exist" };
  expect(await gatherNotice(peserta)).toBeNull();
  expect(await saveGatherPing(who(peserta), { run: "r1", state: "izin" }, NOW)).toEqual({ open: false, arrived: false });
  expect(await gatherBoard(who(peserta), undefined, NOW)).toMatchObject({ migrated: false });
  await expect(changeGather(who(peserta), { action: "simpan", name: "A", lat: 1, lng: 1, radiusM: 200 }, NOW)).rejects.toMatchObject({ status: 503 });
});
