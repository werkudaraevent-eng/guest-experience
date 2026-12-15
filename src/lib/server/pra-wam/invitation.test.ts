import { beforeEach, describe, expect, it, vi } from "vitest";
import { invitationFile, myInvitation, respondInvitation, seatingFor } from "./invitation";

/* The invitation's server half against a small in-memory stand-in for Supabase. */
type Row = Record<string, unknown>;
let db: Record<string, Row[]>;
function query(table: string) {
  const filters: ((row: Row) => boolean)[] = [];
  let upsert: Row | null = null;
  let single = false;
  let order: { key: string } | null = null;
  const run = () => {
    const rows = (db[table] ??= []);
    if (upsert) {
      const row = upsert;
      const at = rows.findIndex(item => item.session_id === row.session_id && item.employee_id === row.employee_id);
      if (at >= 0) rows[at] = row; else rows.push(row);
      return { data: null, error: null };
    }
    let found = rows.filter(row => filters.every(test => test(row)));
    if (order) { const key = order.key; found = [...found].sort((a, b) => String(a[key]).localeCompare(String(b[key]))); }
    return { data: single ? found[0] ?? null : found, error: null };
  };
  const builder = {
    select: () => builder,
    eq: (key: string, value: unknown) => { filters.push(row => row[key] === value); return builder; },
    in: (key: string, values: unknown[]) => { filters.push(row => values.includes(row[key])); return builder; },
    order: (key: string) => { order = { key }; return builder; },
    limit: () => builder,
    maybeSingle: () => { single = true; return builder; },
    upsert: (row: Row) => { upsert = row; return builder; },
    then: (resolve: (result: unknown) => unknown) => Promise.resolve(run()).then(resolve),
  };
  return builder;
}
vi.mock("../supabase/admin", () => ({ createPrivilegedClient: () => ({ from: query }) }));
// The questionnaire is its own module with its own tests (colleagues.test.ts): here it only says who has starters.
let formOpen = true;
const starterCalls: string[][] = [];
vi.mock("./questionnaire", () => ({ currentForm: async () => (formOpen ? { id: "form-1" } : null) }));
vi.mock("./colleagues", () => ({
  startersOf: async (_form: unknown, ids: string[]) => {
    starterCalls.push(ids);
    return new Map(ids.filter(id => id === "emp-ayu").map(id => [id, [{ label: "Suka dilakukan di luar kerja", lines: ["Mendaki gunung"] }]]));
  },
}));

const at = (day: number, hour: number, minute = 0) => new Date(Date.UTC(2026, 11, day, hour - 7, minute)).toISOString();
const session = (id: string, title: string, day: number, hour: number, extra: Row = {}) =>
  ({ id, title, starts_at: at(day, hour), ends_at: at(day, hour + 2), location: "Vasuki", invite: true, status: "terbit", ...extra });
const dewi = { id: "emp-dewi", name: "Dewi Contoh", roles: [] as never[] };
const now = new Date(at(14, 8));

beforeEach(() => {
  formOpen = true;
  starterCalls.length = 0;
  db = {
    pw_sessions: [
      session("s-sales", "Sales & Marketing × BOD", 16, 9),
      session("s-acc", "Accounting × BOD", 16, 13),
      session("s-draft", "Draf × BOD", 15, 9, { status: "draf" }),
      session("s-plain", "Rapat biasa", 15, 9, { invite: false }),
    ],
    pw_session_participants: [
      { session_id: "s-sales", employee_id: "emp-dewi" }, { session_id: "s-acc", employee_id: "emp-budi" },
      { session_id: "s-draft", employee_id: "emp-dewi" }, { session_id: "s-plain", employee_id: "emp-dewi" },
    ],
    pw_invite_rsvps: [],
  };
});

describe("undangan ITAMxBOD (server)", () => {
  it("gives a person only their own published invitation session, with its day and place in the line-up", async () => {
    const invitation = await myInvitation(dewi, "/figur/x.webp", now);
    expect(invitation).toMatchObject({ sessionId: "s-sales", department: "Sales & Marketing", dayNo: 1, sessionNo: 1, place: "Vasuki", silhouette: "/figur/x.webp", response: null });
  });

  it("gives the BOD no invitation, they are the hosts", async () => {
    db.pw_session_participants.push({ session_id: "s-acc", employee_id: "emp-bod" });
    expect(await myInvitation({ id: "emp-bod", name: "Pak Bos", roles: ["bod"] }, null, now)).toBeNull();
  });

  it("gives nothing to someone in no invitation session, or once theirs is over", async () => {
    expect(await myInvitation({ id: "emp-intern", name: "Magang", roles: [] }, null, now)).toBeNull();
    expect(await myInvitation(dewi, null, new Date(at(17, 8)))).toBeNull();
  });

  it("keeps the answer, replaces it when changed, and returns it with the invitation", async () => {
    await respondInvitation(dewi, "s-sales", "hadir");
    expect((await myInvitation(dewi, null, now))?.response).toBe("hadir");
    await respondInvitation(dewi, "s-sales", "izin");
    expect(db.pw_invite_rsvps).toHaveLength(1);
    expect((await myInvitation(dewi, null, now))?.response).toBe("izin");
  });

  it("refuses an answer for a session that is not theirs, not an invitation, or not published", async () => {
    await expect(respondInvitation(dewi, "s-acc", "hadir")).rejects.toMatchObject({ status: 404 });
    await expect(respondInvitation(dewi, "s-plain", "hadir")).rejects.toMatchObject({ status: 404 });
    await expect(respondInvitation(dewi, "s-draft", "hadir")).rejects.toMatchObject({ status: 404 });
    expect(db.pw_invite_rsvps).toHaveLength(0);
  });

  it("gives the calendar file only after \"hadir\"", async () => {
    await expect(invitationFile(dewi, "s-sales")).rejects.toMatchObject({ status: 409 });
    await respondInvitation(dewi, "s-sales", "hadir");
    const file = await invitationFile(dewi, "s-sales");
    expect(file.name).toBe("itamxbod-2026.ics");
    expect(file.body).toContain("UID:invite-s-sales@journey.werkudara.group");
    await expect(invitationFile({ id: "emp-budi" }, "s-sales")).rejects.toMatchObject({ status: 404 });
  });
});

describe("denah duduk ITAMxBOD (server)", () => {
  beforeEach(() => {
    db.employees = [
      { id: "emp-dewi", full_name: "Dewi Contoh", department: "Sales & Marketing", active: true },
      { id: "emp-ayu", full_name: "Ayu Lestari", department: "Sales & Marketing", active: true },
      { id: "emp-budi", full_name: "Budi Santoso", department: "Sales & Marketing", active: true },
      { id: "emp-keluar", full_name: "Agus Keluar", department: "Sales & Marketing", active: false },
      { id: "emp-bod", full_name: "Pak Bagus", department: "BOD", active: true },
    ];
    // The panitia's plan: Pak Bagus at the head, Ayu HOD, Dewi chair 3, a gap, Budi chair 5; Agus left the company.
    db.pw_invite_seats = [
      { session_id: "s-sales", seat_no: 0, employee_id: "emp-bod", role: "bod" },
      { session_id: "s-sales", seat_no: 1, employee_id: "emp-ayu", role: "hod" },
      { session_id: "s-sales", seat_no: 3, employee_id: "emp-dewi", role: "peserta" },
      { session_id: "s-sales", seat_no: 5, employee_id: "emp-budi", role: "sekretaris" },
      { session_id: "s-sales", seat_no: 6, employee_id: "emp-keluar", role: "peserta" },
      { session_id: "s-acc", seat_no: 0, employee_id: "emp-budi", role: "peserta" },
    ];
    db.pw_session_participants.push(
      { session_id: "s-sales", employee_id: "emp-ayu" }, { session_id: "s-sales", employee_id: "emp-budi" }, { session_id: "s-sales", employee_id: "emp-keluar" },
    );
  });

  it("is only for someone who answered \"hadir\"", async () => {
    await expect(seatingFor(dewi, "s-sales")).rejects.toMatchObject({ status: 409 });
    await respondInvitation(dewi, "s-sales", "izin");
    await expect(seatingFor(dewi, "s-sales")).rejects.toMatchObject({ status: 409 });
  });

  it("refuses a session that is not theirs, not an invitation, or not published", async () => {
    await expect(seatingFor({ id: "emp-intern" }, "s-sales")).rejects.toMatchObject({ status: 404 });
    for (const id of ["s-plain", "s-draft"]) await expect(seatingFor(dewi, id)).rejects.toMatchObject({ status: 404 });
  });

  it("says the panitia has not set the plan yet, instead of dealing chairs itself", async () => {
    db.pw_invite_seats = [];
    await respondInvitation(dewi, "s-sales", "hadir");
    await expect(seatingFor(dewi, "s-sales")).rejects.toMatchObject({ status: 409, message: expect.stringContaining("belum diatur panitia") });
  });

  it("returns the plan as the panitia set it: who sits in every chair, their role, empty chairs, and the person's own chair", async () => {
    await respondInvitation(dewi, "s-sales", "hadir");
    const seating = await seatingFor(dewi, "s-sales");
    expect(seating).toMatchObject({ sessionId: "s-sales", total: 6, mine: 3 });
    expect(seating.seats.map(seat => seat?.name ?? null)).toEqual(["Pak Bagus", "Ayu Lestari", null, "Dewi Contoh", null, "Budi Santoso"]);
    expect(seating.seats.map(seat => seat?.role ?? null)).toEqual(["bod", "hod", null, "peserta", null, "sekretaris"]);
    expect(seating.seats[1]?.department).toBe("Sales & Marketing");
  });

  it("reads the chair of another session as nobody's, and leaves out someone who left the company", async () => {
    await respondInvitation(dewi, "s-sales", "hadir");
    const seen = JSON.stringify(await seatingFor(dewi, "s-sales"));
    expect(seen).not.toContain("Agus");
    expect(seen).not.toContain("emp-");
  });

  it("gives mine as null when the person has no chair yet", async () => {
    db.pw_invite_seats = db.pw_invite_seats.filter(row => row.employee_id !== "emp-dewi");
    await respondInvitation(dewi, "s-sales", "hadir");
    expect((await seatingFor(dewi, "s-sales")).mine).toBeNull();
  });

  it("puts each seated person's MBTI from HR on their chair, null for someone with none or a type that is not four letters", async () => {
    db.pw_person_mbti = [
      { employee_id: "emp-ayu", mbti: "INFP" }, { employee_id: "emp-dewi", mbti: "ESTJ" },
      { employee_id: "emp-budi", mbti: "bukan" }, { employee_id: "emp-keluar", mbti: "ISTP" },
    ];
    await respondInvitation(dewi, "s-sales", "hadir");
    const seating = await seatingFor(dewi, "s-sales");
    expect(seating.seats.map(seat => seat?.mbti ?? null)).toEqual([null, "INFP", null, "ESTJ", null, null]);
    expect(JSON.stringify(seating)).not.toContain("ISTP");
  });

  it("still seats everyone, without any MBTI, while the table has no rows or does not exist yet", async () => {
    await respondInvitation(dewi, "s-sales", "hadir");
    const seating = await seatingFor(dewi, "s-sales");
    expect(seating.seats.filter(Boolean)).toHaveLength(4);
    expect(seating.seats.every(seat => !seat || seat.mbti === null)).toBe(true);
  });

  it("names conversation starters for the seated, asked once for the whole room", async () => {
    await respondInvitation(dewi, "s-sales", "hadir");
    const seating = await seatingFor(dewi, "s-sales");
    expect(seating.seats[1]?.starters).toEqual([{ label: "Suka dilakukan di luar kerja", lines: ["Mendaki gunung"] }]);
    expect(seating.seats[5]?.starters).toEqual([]);
    expect(starterCalls).toHaveLength(1);
    expect([...starterCalls[0]].sort()).toEqual(["emp-ayu", "emp-bod", "emp-budi", "emp-dewi"]);
  });

  it("still shows names, without starters, when the questionnaire is not open", async () => {
    formOpen = false;
    await respondInvitation(dewi, "s-sales", "hadir");
    const seating = await seatingFor(dewi, "s-sales");
    expect(seating.seats.filter(Boolean)).toHaveLength(4);
    expect(seating.seats.every(seat => !seat || seat.starters.length === 0)).toBe(true);
    expect(starterCalls).toHaveLength(0);
  });

  it("offers the seating button only once the panitia has seated the session", async () => {
    expect((await myInvitation(dewi, null, now))?.seatsReady).toBe(true);
    db.pw_invite_seats = db.pw_invite_seats.filter(row => row.session_id !== "s-sales");
    expect((await myInvitation(dewi, null, now))?.seatsReady).toBe(false);
  });
});
