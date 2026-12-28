import { beforeEach, describe, expect, it, vi } from "vitest";

/* Meja Award Night on the server: what Detail sesi gets (soft before the migration, nothing for Navigator WAM), and the admin's load and deal. Fake data only. */

type Answer = { data: unknown; error: { code?: string; message?: string } | null };
const state = {
  answers: {} as Record<string, Answer>,
  rpc: [] as { name: string; args: Record<string, unknown> }[],
  writes: [] as { table: string; op: string; value?: unknown }[],
};

function chain(table: string) {
  const answer = () => state.answers[table] ?? { data: [], error: null };
  const self: Record<string, unknown> = {};
  for (const name of ["select", "order", "limit", "eq", "in", "gte"]) self[name] = () => self;
  for (const op of ["insert", "update", "upsert", "delete"]) self[op] = (value?: unknown) => { state.writes.push({ table, op, value }); return self; };
  self.then = (resolve: (value: Answer) => unknown, reject?: (error: unknown) => unknown) => Promise.resolve(answer()).then(resolve, reject);
  return self;
}

vi.mock("../config", () => ({ isSupabaseConfigured: () => true, ServiceError: class ServiceError extends Error { constructor(public status: number, message: string) { super(message); } } }));
vi.mock("./admin/common", () => ({
  db: () => ({ from: (table: string) => chain(table), rpc: (name: string, args: Record<string, unknown>) => { state.rpc.push({ name, args }); return Promise.resolve({ data: 1, error: null }); } }),
  adminFail: (error: { message?: string }) => { throw new Error(error.message ?? "fail"); },
  adminWaiting: () => new Error("WAITING"),
}));
vi.mock("./people", () => ({
  mainWamPeople: async () => new Map([
    ["u-rani", { id: "u-rani", name: "Rani Ayu", fullName: "Rani Ayu Lestari", department: "Finance", active: true, photo: null }],
    ["u-budi", { id: "u-budi", name: "Budi", fullName: "Budi Santoso", department: "Ops", active: true, photo: null }],
    ["u-sari", { id: "u-sari", name: "Sari", fullName: "Sari Dewi", department: "HR", active: true, photo: null }],
    ["u-bos", { id: "u-bos", name: "Agus", fullName: "Agus Wira", department: "BOD", active: true, photo: null }],
    ["u-nav", { id: "u-nav", name: "Yogi", fullName: "Yogi Intern", department: "Ops", active: true, photo: null }],
  ]),
  mainWamEventPeople: async () => ({ accounts: ["u-bos", "u-budi", "u-nav", "u-rani", "u-sari"], bod: new Set(["u-bos"]), panitia: new Set() }),
}));
vi.mock("./read", () => ({
  listGroupsReal: async () => ({ migrated: true, data: [{ id: "g1", number: 1, name: "OPUS", sort: 1, members: [{ employeeId: "u-rani", coordinator: false }, { employeeId: "u-budi", coordinator: false }] }] }),
}));

const { myAwardPlan, loadAwardAdmin, saveAward } = await import("./meja-award");

beforeEach(() => {
  state.answers = {
    mw_award_tables: { data: [{ number: 1, label: "BOD", zone: "depan", sort: 1 }, { number: 2, label: "OPUS", zone: "umum", sort: 2 }], error: null },
    mw_award_seats: { data: [{ employee_id: "u-bos", table_number: 1, seat: 1 }, { employee_id: "u-rani", table_number: 2, seat: 1 }, { employee_id: "u-budi", table_number: 2, seat: 2 }], error: null },
    employees: { data: [{ id: "u-nav", position: "Intern" }, { id: "u-rani", position: "Staff" }], error: null },
  };
  state.rpc = [];
  state.writes = [];
});

describe("myAwardPlan (Detail sesi)", () => {
  it("gives the guest their table and seat, and the first names at their table only", async () => {
    const plan = await myAwardPlan({ id: "u-budi", position: "Staff" });
    expect(plan?.mine).toEqual({ table: 2, seat: 2, label: "OPUS", zone: "umum" });
    expect(plan?.mates).toEqual([{ name: "Rani", seat: 1, me: false }, { name: "Budi", seat: 2, me: true }]);
    expect(JSON.stringify(plan)).not.toContain("Agus");
  });

  it("is nothing for Navigator WAM, before the migration, or when the database fails", async () => {
    expect(await myAwardPlan({ id: "u-nav", position: "Intern" })).toBeNull();
    state.answers.mw_award_tables = { data: null, error: { code: "42P01", message: 'relation "public.mw_award_tables" does not exist' } };
    expect(await myAwardPlan({ id: "u-budi", position: "Staff" })).toBeNull();
    state.answers.mw_award_tables = { data: null, error: { code: "57014", message: "timeout" } };
    expect(await myAwardPlan({ id: "u-budi", position: "Staff" })).toBeNull();
  });
});

describe("Admin WAM 2026: Meja Award Night", () => {
  it("lists tables with full names by seat, and the guests without a table, without Navigator WAM", async () => {
    const data = await loadAwardAdmin();
    expect(data.migrated).toBe(true);
    expect(data.guests).toBe(4);
    expect(data.tables[1].seats.map(seat => [seat.seat, seat.name, seat.group])).toEqual([[1, "Rani Ayu Lestari", "OPUS"], [2, "Budi Santoso", "OPUS"]]);
    expect(data.unseated.map(person => person.employeeId)).toEqual(["u-sari"]);
  });

  it("says it waits before the migration", async () => {
    state.answers.mw_award_seats = { data: null, error: { code: "42P01", message: 'relation "public.mw_award_seats" does not exist' } };
    expect((await loadAwardAdmin()).migrated).toBe(false);
  });

  it("Bagikan otomatis replaces the whole plan in one call: the BOD's own table in front, then one per kelompok", async () => {
    const message = await saveAward({ action: "bagikan" }, "u-admin");
    expect(state.rpc).toHaveLength(1);
    const { p_tables: tables, p_seats: seats, p_by: by } = state.rpc[0].args as { p_tables: { number: number; zone: string; label: string }[]; p_seats: { employeeId: string; table: number }[]; p_by: string };
    expect(by).toBe("u-admin");
    expect(tables[0]).toMatchObject({ number: 1, label: "BOD", zone: "depan" });
    expect(tables[1]).toMatchObject({ number: 2, label: "OPUS", zone: "umum" });
    expect(seats.filter(seat => seat.table === 1).map(seat => seat.employeeId)).toEqual(["u-bos"]);
    expect(seats.map(seat => seat.employeeId)).toContain("u-bos");
    expect(seats.map(seat => seat.employeeId)).not.toContain("u-nav");
    expect(seats).toHaveLength(4);
    expect(message).toContain("4 tamu");
  });

  it("refuses to put a guest without a table on a taken seat, and swaps two seated guests", async () => {
    await expect(saveAward({ action: "pindah", employeeId: "u-sari", table: 2, seat: 1 }, null)).rejects.toThrow("Kursi itu sudah terisi");
    const message = await saveAward({ action: "pindah", employeeId: "u-bos", table: 2, seat: 1 }, null);
    expect(message).toContain("ditukar");
    expect(state.writes.map(write => [write.table, write.op])).toEqual([["mw_award_seats", "delete"], ["mw_award_seats", "upsert"], ["mw_award_seats", "insert"]]);
    expect(state.writes[2].value).toMatchObject({ employee_id: "u-rani", table_number: 1, seat: 1 });
  });
});
