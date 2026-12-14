import { beforeEach, describe, expect, it, vi } from "vitest";
import { inviteOverview } from "./invitation-admin";

/* The admin recap against a small in-memory stand-in for Supabase. */
type Row = Record<string, unknown>;
let db: Record<string, Row[]>;
let failing: Record<string, { code: string; message: string }>;
function query(table: string) {
  const filters: ((row: Row) => boolean)[] = [];
  let order: string | null = null;
  const run = () => {
    if (failing[table]) return { data: null, error: failing[table] };
    let found = (db[table] ?? []).filter(row => filters.every(test => test(row)));
    if (order) { const key = order; found = [...found].sort((a, b) => String(a[key]).localeCompare(String(b[key]))); }
    return { data: found, error: null };
  };
  const builder = {
    select: () => builder,
    eq: (key: string, value: unknown) => { filters.push(row => row[key] === value); return builder; },
    in: (key: string, values: unknown[]) => { filters.push(row => values.includes(row[key])); return builder; },
    order: (key: string) => { order = key; return builder; },
    then: (resolve: (result: unknown) => unknown) => Promise.resolve(run()).then(resolve),
  };
  return builder;
}
vi.mock("../supabase/admin", () => ({ createPrivilegedClient: () => ({ from: query }) }));
vi.mock("./appraisal", () => ({ listPeople: async () => [
  { id: "a", name: "Ayu", department: "Accounting", active: true }, { id: "b", name: "Budi", department: "Accounting", active: true }, { id: "c", name: "Citra", department: "Sales & Marketing", active: true },
] }));

beforeEach(() => {
  failing = {};
  db = {
    pw_sessions: [
      { id: "s1", title: "Accounting × BOD", starts_at: "2026-12-16T06:30:00Z", ends_at: "2026-12-16T08:30:00Z", location: "Vasuki", status: "terbit", invite: true },
      { id: "s2", title: "Draf × BOD", starts_at: "2026-12-17T02:30:00Z", ends_at: "2026-12-17T04:30:00Z", location: "Vasuki", status: "draf", invite: true },
      { id: "s3", title: "Rapat biasa", starts_at: "2026-12-15T02:30:00Z", ends_at: "2026-12-15T04:30:00Z", location: "", status: "terbit", invite: false },
    ],
    pw_session_participants: [
      { session_id: "s1", employee_id: "a" }, { session_id: "s1", employee_id: "b" }, { session_id: "s1", employee_id: "c" },
      { session_id: "s2", employee_id: "a" }, { session_id: "s3", employee_id: "a" },
    ],
    pw_invite_rsvps: [{ session_id: "s1", employee_id: "a", status: "hadir" }, { session_id: "s1", employee_id: "b", status: "izin" }],
  };
});

describe("rekap undangan di admin (server)", () => {
  it("lists only invitation sessions, with each person's answer and the live totals", async () => {
    const overview = await inviteOverview();
    expect(overview.migrated).toBe(true);
    expect(overview.sessions.map(session => session.id)).toEqual(["s1", "s2"]);
    expect(overview.sessions.map(session => session.title).sort()).toEqual(["Accounting × BOD", "Draf × BOD"]);
    const live = overview.sessions.find(session => session.id === "s1")!;
    expect(live.counts).toEqual({ total: 3, hadir: 1, izin: 1, belum: 1 });
    expect(live.people.find(person => person.id === "c")).toMatchObject({ name: "Citra", department: "Sales & Marketing", status: null });
    // The draft is listed but not counted: nobody sees its invitation yet.
    expect(overview.totals).toEqual({ total: 3, hadir: 1, izin: 1, belum: 1 });
  });

  it("is empty but migrated when no session is an invitation yet", async () => {
    db.pw_sessions.forEach(row => { row.invite = false; });
    expect(await inviteOverview()).toEqual({ migrated: true, sessions: [], totals: { total: 0, hadir: 0, izin: 0, belum: 0 } });
  });

  it("says it is not migrated while the invite column is missing", async () => {
    failing.pw_sessions = { code: "42703", message: "column pw_sessions.invite does not exist" };
    expect(await inviteOverview()).toMatchObject({ migrated: false, sessions: [] });
  });

  it("treats a missing answers table as nobody answered", async () => {
    failing.pw_invite_rsvps = { code: "42P01", message: 'relation "pw_invite_rsvps" does not exist' };
    const overview = await inviteOverview();
    expect(overview.sessions.find(session => session.id === "s1")!.counts).toEqual({ total: 3, hadir: 0, izin: 0, belum: 3 });
  });
});
