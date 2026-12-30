import { beforeEach, describe, expect, it, vi } from "vitest";
import { callsOf, fake, newRequest, supabaseMock } from "./fake-db.test-helper";

vi.mock("../supabase/admin", () => supabaseMock());
const { adhocIds, adhocSessions, attendanceTime, markUsesAttendance, startAdhoc, takesAttendance } = await import("./absen-dadakan");
const { adhocSchema, startChoices } = await import("@/lib/main-wam/panitia/face-tablet");

const NOW = new Date("2027-01-05T03:00:00.000Z");
const row = (over: Record<string, unknown> = {}) => ({ id: "s1", title: "Kumpul di lobi", kind: "sesi", status: "draf", uses_attendance: true, starts_at: "2027-01-05T02:50:00Z", ends_at: "2027-01-05T03:20:00Z", mw_attendance: [{ count: 4 }], ...over });
const writes = (name: string) => fake.queries.flatMap(query => callsOf(query, name));
let rows: Record<string, unknown>[] = [];
beforeEach(() => {
  newRequest(false);
  rows = [];
  fake.answer = query => (callsOf(query, "insert").length ? { data: [{ ...row(), id: "new", ...(callsOf(query, "insert")[0][0] as object) }] } : { data: rows });
});

describe("absen dadakan", () => {
  it("opens now, closes after the hours asked, and is a draft no participant reads", async () => {
    const made = await startAdhoc({ title: "Kumpul di lobi", hours: 1 }, NOW);
    expect(made.id).toBe("new");
    // The window closes half an hour after the session's end: one hour from now.
    expect(writes("insert")).toEqual([[{ title: "Kumpul di lobi", kind: "sesi", status: "draf", uses_attendance: true, attendance_only: true, starts_at: NOW.toISOString(), ends_at: "2027-01-05T03:30:00.000Z" }]]);
  });

  it("reads as the hours its check-in runs, a rundown session as its own hours", async () => {
    const made = await startAdhoc({ title: "Kumpul di lobi", hours: 1 }, NOW);
    expect(attendanceTime(made)).toBe("10.00–11.00");
    expect(attendanceTime({ ...made, status: "terbit" })).toBe("10.00–10.30");
  });

  it("the same name still open is that one (a double tap, a second tablet); a closed one is not", async () => {
    rows = [row()];
    expect((await startAdhoc({ title: "kumpul di LOBI", hours: 2 }, NOW)).id).toBe("s1");
    expect(writes("insert")).toHaveLength(0);
    rows = [row({ starts_at: "2027-01-04T02:50:00Z", ends_at: "2027-01-04T03:20:00Z" })];
    expect((await startAdhoc({ title: "Kumpul di lobi", hours: 2 }, NOW)).id).toBe("new");
  });

  it("before the migration: nothing to list, and starting one says it waits", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    fake.answer = () => ({ error: { code: "42703", message: "column mw_sessions.attendance_only does not exist" } });
    expect(await adhocSessions()).toEqual({ data: [], ready: false });
    expect(await adhocIds()).toEqual(new Set());
    await expect(startAdhoc({ title: "Kumpul", hours: 1 }, NOW)).rejects.toMatchObject({ status: 503 });
  });

  it("another database failure is not hidden as 'not there yet'", async () => {
    fake.answer = () => ({ error: { code: "57014", message: "timeout" } });
    await expect(adhocSessions()).rejects.toBeTruthy();
    await expect(adhocIds()).rejects.toBeTruthy();
  });

  it("an admin's own draft is not one", async () => {
    const [{ session }] = (rows = [row()], (await adhocSessions()).data);
    expect(await takesAttendance(session)).toBe(true);
    rows = [];
    expect(await takesAttendance(session)).toBe(false);
    expect(await takesAttendance({ ...session, status: "terbit", usesAttendance: false })).toBe(true);
    expect(await takesAttendance({ ...session, status: "terbit", kind: "makan" })).toBe(false);
    expect(await takesAttendance({ ...session, status: "batal" })).toBe(false);
  });

  it("marks a rundown session once, never one that has the mark", async () => {
    rows = [row()];
    const [{ session }] = (await adhocSessions()).data;
    await markUsesAttendance(session, NOW);
    expect(writes("update")).toHaveLength(0);
    await markUsesAttendance({ ...session, usesAttendance: false }, NOW);
    expect(writes("update")).toEqual([[{ uses_attendance: true, updated_at: NOW.toISOString() }]]);
  });

  it("refuses an empty name and other hours", () => {
    expect(adhocSchema.safeParse({ title: " a ", hours: 1 }).success).toBe(false);
    expect(adhocSchema.safeParse({ title: "Kumpul", hours: 3 }).success).toBe(false);
    expect(adhocSchema.parse({ title: " Kumpul ", hours: 4 })).toEqual({ title: "Kumpul", hours: 4 });
  });
});

describe("the start screen's order", () => {
  const session = (id: string, opens: string, closes: string, adhoc = false) => ({ id, title: id, time: "", day: "", required: false, adhoc, opens, closes });
  it("an absen dadakan still open, then what is open now, then what opens later today; the rest apart", () => {
    const { first, rest } = startChoices([
      session("besok", "2027-01-06T01:00:00Z", "2027-01-06T02:00:00Z"), session("nanti", "2027-01-05T08:00:00Z", "2027-01-05T09:00:00Z"), session("tadi", "2027-01-05T00:00:00Z", "2027-01-05T01:00:00Z"),
      session("kini", "2027-01-05T02:00:00Z", "2027-01-05T05:00:00Z"), session("dadakan", "2027-01-05T02:50:00Z", "2027-01-05T03:50:00Z", true),
    ], NOW);
    expect(first.map(item => item.id)).toEqual(["dadakan", "kini", "nanti"]);
    expect(rest.map(item => item.id)).toEqual(["tadi", "besok"]);
  });
});
