import { beforeEach, describe, expect, it, vi } from "vitest";

/* Denah duduk (admin half) against a small in-memory stand-in for Supabase: select, eq, neq, in, order, limit, delete, insert, upsert. */
type Row = Record<string, unknown>;
let db: Record<string, Row[]>;
let seatsTableMissing = false;
function query(table: string) {
  const filters: ((row: Row) => boolean)[] = [];
  let mode: "select" | "delete" = "select";
  let insert: Row[] | null = null;
  let upsert: { row: Row; keys: string[] } | null = null;
  let single = false;
  let order: { key: string; asc: boolean } | null = null;
  const run = () => {
    if (table === "pw_invite_seats" && seatsTableMissing) return { data: null, error: { code: "42P01", message: 'relation "public.pw_invite_seats" does not exist' } };
    const rows = (db[table] ??= []);
    if (insert) { rows.push(...insert); return { data: null, error: null }; }
    if (upsert) {
      const { row, keys } = upsert;
      const at = rows.findIndex(item => keys.every(key => item[key] === row[key]));
      if (at >= 0) rows[at] = { ...rows[at], ...row }; else rows.push(row);
      return { data: null, error: null };
    }
    if (mode === "delete") { db[table] = rows.filter(row => !filters.every(test => test(row))); return { data: null, error: null }; }
    let found = rows.filter(row => filters.every(test => test(row)));
    if (order) { const { key, asc } = order; found = [...found].sort((a, b) => (Number(a[key]) - Number(b[key])) * (asc ? 1 : -1)); }
    return { data: single ? found[0] ?? null : found, error: null };
  };
  const builder = {
    select: () => builder,
    delete: () => { mode = "delete"; return builder; },
    insert: (rows: Row[]) => { insert = rows; return builder; },
    upsert: (row: Row, options: { onConflict: string }) => { upsert = { row, keys: options.onConflict.split(",") }; return builder; },
    eq: (key: string, value: unknown) => { filters.push(row => row[key] === value); return builder; },
    neq: (key: string, value: unknown) => { filters.push(row => row[key] !== value); return builder; },
    in: (key: string, values: unknown[]) => { filters.push(row => values.includes(row[key])); return builder; },
    order: (key: string, options?: { ascending?: boolean }) => { order = { key, asc: options?.ascending !== false }; return builder; },
    limit: () => builder,
    maybeSingle: () => { single = true; return builder; },
    then: (resolve: (result: unknown) => unknown) => Promise.resolve(run()).then(resolve),
  };
  return builder;
}
vi.mock("../supabase/admin", () => ({ createPrivilegedClient: () => ({ from: query }) }));
vi.mock("server-only", () => ({}));

const { autoSeat, clearSeats, hasSeats, saveSeat, seatCounts, seatPlan } = await import("./invitation-seats");

const S = "s-sales";
const person = (id: string, name: string, extra: Row = {}) => ({ id, full_name: name, department: "Sales & Marketing", active: true, ...extra });
const chairs = () => (db.pw_invite_seats ?? []).filter(row => row.session_id === S).sort((a, b) => Number(a.seat_no) - Number(b.seat_no)).map(row => `${row.seat_no}:${row.employee_id}:${row.role}`);

beforeEach(() => {
  seatsTableMissing = false;
  db = {
    pw_sessions: [
      { id: S, title: "Sales & Marketing × BOD", starts_at: "2026-12-16T03:00:00Z", ends_at: "2026-12-16T04:00:00Z", location: "Vasuki", invite: true, status: "terbit" },
      { id: "s-plain", title: "Rapat biasa", invite: false, status: "terbit" },
    ],
    employees: [person("ayu", "Ayu Lestari"), person("budi", "Budi Santoso"), person("citra", "Citra Dewi"), person("bagus", "Pak Bagus", { department: "BOD" }), person("cos", "Chief of Staff", { department: "Corporate" }), person("luar", "Orang Luar"), person("keluar", "Agus Keluar", { active: false })],
    pw_roles: [{ employee_id: "bagus", role: "bod" }, { employee_id: "ayu", role: "peserta" }],
    pw_session_participants: [{ session_id: S, employee_id: "ayu" }, { session_id: S, employee_id: "budi" }, { session_id: S, employee_id: "citra" }, { session_id: S, employee_id: "keluar" }],
    pw_invite_seats: [],
  };
});

describe("denah duduk (admin)", () => {
  it("lists who may sit: the session's active people and the BOD and Executive Office, by name, each with the role they start with", async () => {
    const plan = await seatPlan(S);
    expect(plan.migrated).toBe(true);
    expect(plan.candidates.map(item => `${item.name}${item.suggested === "peserta" ? "" : ` (${item.suggested})`}`)).toEqual(["Ayu Lestari", "Budi Santoso", "Chief of Staff (eo)", "Citra Dewi", "Pak Bagus (bod)"]);
    expect(plan.session).toMatchObject({ id: S, place: "Vasuki" });
  });

  it("does not know a session that is not an invitation", async () => {
    await expect(seatPlan("s-plain")).rejects.toMatchObject({ status: 404 });
    await expect(saveSeat("s-plain", 0, "ayu", "peserta")).rejects.toMatchObject({ status: 404 });
  });

  it("seats a person in a chair with a role, and a BOD who is not in the session list too", async () => {
    await saveSeat(S, 3, "ayu", "hod");
    await saveSeat(S, 0, "bagus", "bod");
    expect(chairs()).toEqual(["0:bagus:bod", "3:ayu:hod"]);
  });

  it("moves a person who is seated again: one chair each, and whoever sat in the new chair makes way", async () => {
    await saveSeat(S, 1, "ayu", "hod");
    await saveSeat(S, 2, "budi", "peserta");
    const plan = await saveSeat(S, 2, "ayu", "hod");
    expect(chairs()).toEqual(["2:ayu:hod"]);
    expect(plan.seats).toEqual([{ seatNo: 2, employeeId: "ayu", role: "hod" }]);
  });

  it("changes only the role when the same person is saved in the same chair", async () => {
    await saveSeat(S, 4, "citra", "peserta");
    await saveSeat(S, 4, "citra", "sekretaris");
    expect(chairs()).toEqual(["4:citra:sekretaris"]);
  });

  it("empties a chair", async () => {
    await saveSeat(S, 4, "citra", "peserta");
    const plan = await saveSeat(S, 4, null, "peserta");
    expect(chairs()).toEqual([]);
    expect(plan.seats).toEqual([]);
  });

  it("refuses someone who is not in the session, an inactive person, and a chair that does not exist", async () => {
    await expect(saveSeat(S, 0, "luar", "peserta")).rejects.toMatchObject({ status: 400 });
    await expect(saveSeat(S, 0, "keluar", "peserta")).rejects.toMatchObject({ status: 400 });
    await expect(saveSeat(S, 32, "ayu", "peserta")).rejects.toMatchObject({ status: 400 });
    await expect(saveSeat(S, -1, "ayu", "peserta")).rejects.toMatchObject({ status: 400 });
    expect(chairs()).toEqual([]);
  });

  it("shows someone who was seated and then taken out of the session, marked, so the chair can be freed", async () => {
    await saveSeat(S, 1, "citra", "peserta");
    db.pw_session_participants = db.pw_session_participants.filter(row => row.employee_id !== "citra");
    const plan = await seatPlan(S);
    expect(plan.candidates.find(item => item.id === "citra")).toMatchObject({ name: "Citra Dewi", away: true });
    await saveSeat(S, 1, null, "peserta");
    expect(chairs()).toEqual([]);
  });

  it("\"Bagi otomatis\" seats everyone without a chair, BOD then Executive Office then by name, and leaves the chairs already set", async () => {
    await saveSeat(S, 0, "citra", "hod");
    const plan = await autoSeat(S);
    expect(chairs()).toEqual(["0:citra:hod", "1:bagus:bod", "2:cos:eo", "3:ayu:peserta", "4:budi:peserta"]);
    expect(plan.seats).toHaveLength(5);
    // asking again changes nothing
    await autoSeat(S);
    expect(chairs()).toHaveLength(5);
  });

  it("\"Kosongkan semua\" empties the session's plan and no other session's", async () => {
    await saveSeat(S, 0, "ayu", "peserta");
    db.pw_invite_seats.push({ session_id: "s-other", seat_no: 0, employee_id: "ayu", role: "peserta" });
    await clearSeats(S);
    expect(chairs()).toEqual([]);
    expect(db.pw_invite_seats).toHaveLength(1);
  });

  it("counts the chairs set per session, and knows whether a session has any", async () => {
    await saveSeat(S, 0, "ayu", "peserta");
    await saveSeat(S, 1, "budi", "peserta");
    expect((await seatCounts([S, "s-none"])).get(S)).toBe(2);
    expect((await seatCounts([S, "s-none"])).get("s-none")).toBeUndefined();
    expect(await hasSeats(S)).toBe(true);
    expect(await hasSeats("s-none")).toBe(false);
  });

  it("waits for the migration: the plan says so, saving says 503, and the participants' button stays away", async () => {
    seatsTableMissing = true;
    expect((await seatPlan(S)).migrated).toBe(false);
    await expect(saveSeat(S, 0, "ayu", "peserta")).rejects.toMatchObject({ status: 503, message: expect.stringContaining("202612150001") });
    await expect(autoSeat(S)).rejects.toMatchObject({ status: 503 });
    await expect(clearSeats(S)).rejects.toMatchObject({ status: 503 });
    expect(await hasSeats(S)).toBe(false);
    expect((await seatCounts([S])).size).toBe(0);
  });
});
