import { beforeEach, describe, expect, it, vi } from "vitest";
import { CARBON_FACTORS } from "@/lib/main-wam/panitia/carbon";

/*
 * Admin WAM 2026 → Jejak karbon against a stand-in database: the module switch, the total and its basis, each
 * leg with a missing km flagged, and participation counted from row keys only (Navigator WAM left out of the
 * participants, entries a Navigator filled counted apart). Nothing throws to the page.
 */
type Call = { table: string; args: unknown[]; filters: [string, unknown][] };
const db = vi.hoisted(() => ({
  calls: [] as Call[],
  answer: (() => ({ data: [], error: null })) as (call: Call) => { data: unknown; error: unknown },
}));
const state = vi.hoisted(() => ({
  modules: { karbon: true } as Record<string, boolean>,
  settingsFail: false,
  gatherFail: false,
  trips: [] as Record<string, unknown>[],
  seats: [] as { tripId: string; employeeId: string }[],
  accounts: [] as string[],
}));

function builder(table: string) {
  const call: Call = { table, args: [], filters: [] };
  const chain: Record<string, unknown> = {};
  chain.select = (...args: unknown[]) => { call.args = args; return chain; };
  for (const name of ["eq", "like"]) chain[name] = (column: string, value: unknown) => { call.filters.push([`${name}:${column}`, value]); return chain; };
  for (const name of ["order", "limit", "range"]) chain[name] = () => chain;
  chain.then = (resolve: (value: unknown) => void) => { db.calls.push(call); resolve(db.answer(call)); };
  return chain;
}
vi.mock("../../supabase/admin", () => ({ createPrivilegedClient: () => ({ from: builder }) }));
vi.mock("../settings", () => ({
  mainWamSettingsState: async () => {
    if (state.settingsFail) throw new Error("down");
    return { modules: state.modules, sampleRundown: false, carbon: { listrikKwh: null, airM3: null, lpgKg: null, sampahKg: null, final: false } };
  },
}));
vi.mock("../people", () => ({ mainWamEventPeople: async () => ({ accounts: state.accounts, bod: new Set(), panitia: new Set() }) }));
vi.mock("../panitia/carbon", () => ({
  gatherCarbon: async () => {
    if (state.gatherFail) throw new Error("down");
    return {
      people: 10, nights: 3, trips: state.trips, seats: state.seats, sessions: [], extras: [{ id: "a", input: { kind: "sampah", note: "", kg: 10 }, by: A, at: "2027-01-05T10:00:00Z" }],
      result: { kg: 2000, tonnes: 2, parts: { perjalanan: 1000, hotel: 600, makan: 400 }, hotelFrom: "perkiraan", empty: false, basis: { people: 10, rooms: 5, nights: 3, roomNights: 15, portions: 40, trainLegs: 1, busLegs: 1 } },
    };
  },
  seatsPerTrip: (rows: { tripId: string }[]) => {
    const out = new Map<string, number>();
    for (const row of rows) out.set(row.tripId, (out.get(row.tripId) ?? 0) + 1);
    return out;
  },
}));

const { loadCarbonAdmin } = await import("./carbon");
const { carbonAnswerRowKey } = await import("../peserta/carbon-answer");

const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";
const C = "33333333-3333-4333-8333-333333333333";
const NAV = "44444444-4444-4444-8444-444444444444";

beforeEach(() => {
  db.calls = [];
  state.modules = { karbon: true };
  state.settingsFail = false;
  state.gatherFail = false;
  state.accounts = [A, B, C, NAV];
  state.trips = [
    { id: "t1", title: "Kereta berangkat", kind: "kereta", direction: "berangkat", distanceKm: 300, vehicles: null },
    { id: "t2", title: "Bus ke hotel", kind: "bus", direction: "berangkat", distanceKm: 20, vehicles: 2 },
    { id: "t3", title: "Kereta pulang", kind: "kereta", direction: "pulang", distanceKm: null, vehicles: null },
    { id: "t4", title: "Kumpul di stasiun", kind: "kumpul", direction: "berangkat", distanceKm: null, vehicles: null },
  ];
  state.seats = [{ tripId: "t1", employeeId: A }, { tripId: "t1", employeeId: B }];
  db.answer = call => {
    if (call.table === "employees") return { data: [{ id: A, position: "Event Executive" }, { id: NAV, position: "Intern" }], error: null };
    if (call.table === "pw_settings") return {
      data: [
        { key: carbonAnswerRowKey(A), filled_by: null },
        { key: carbonAnswerRowKey(B), filled_by: NAV },
        { key: carbonAnswerRowKey(NAV), filled_by: null },
        { key: "mwc_bukan-kunci", filled_by: null },
      ],
      error: null,
    };
    return { data: [], error: null };
  };
});

describe("loadCarbonAdmin", () => {
  it("reads the switch, the total, each leg and the counts", async () => {
    const data = await loadCarbonAdmin();
    expect(data.moduleOn).toBe(true);
    expect(data.partial).toBe(false);
    expect(data.total).toEqual({ kg: 2000, tonnes: 2, parts: { perjalanan: 1000, hotel: 600, makan: 400 }, hotelFrom: "perkiraan" });
    expect(data.basis).toMatchObject({ rooms: 5, nights: 3, roomNights: 15 });
    expect(data.trips.map(trip => trip.id)).toEqual(["t1", "t2", "t3"]);
    expect(data.otherSteps).toBe(1);
    const [train, bus, back] = data.trips;
    expect(train).toMatchObject({ km: 300, passengers: 2, passengersFrom: "kursi", missingKm: false });
    expect(train.kg).toBeCloseTo(300 * 2 * CARBON_FACTORS.keretaPerPenumpangKm);
    expect(bus).toMatchObject({ km: 20, buses: 2, missingKm: false });
    expect(bus.kg).toBeCloseTo(20 * 2 * CARBON_FACTORS.busPerBusKm);
    expect(back).toMatchObject({ km: null, passengers: 10, passengersFrom: "semua", missingKm: true, kg: 0 });
    // The Navigator is not a participant; their own row is not counted.
    expect(data.participation).toEqual({ total: 3, filled: 2, byNavigator: 1, storage: "ok" });
    // Only the key and the filledBy field are asked for, never the answer.
    const read = db.calls.find(call => call.table === "pw_settings")!;
    expect(read.args).toEqual(["key,filled_by:value->>filledBy"]);
    expect(read.filters).toContainEqual(["like:key", "mwc_%"]);
  });

  it("says when the module is off and keeps counting", async () => {
    state.modules = { karbon: false };
    const data = await loadCarbonAdmin();
    expect(data.moduleOn).toBe(false);
    expect(data.total?.kg).toBe(2000);
  });

  it("waits for the storage when pw_settings is not there", async () => {
    const answer = db.answer;
    db.answer = call => (call.table === "pw_settings" ? { data: null, error: { code: "42P01", message: "relation pw_settings does not exist" } } : answer(call));
    const data = await loadCarbonAdmin();
    expect(data.participation).toEqual({ total: 3, filled: 0, byNavigator: 0, storage: "waiting" });
    expect(data.partial).toBe(false);
  });

  it("never throws: a part that fails is left empty and marked partial", async () => {
    state.gatherFail = true;
    const answer = db.answer;
    db.answer = call => (call.table === "employees" ? { data: null, error: { code: "XX000", message: "down" } } : answer(call));
    const data = await loadCarbonAdmin();
    expect(data).toMatchObject({ total: null, trips: [], participation: null, partial: true, moduleOn: true });

    state.settingsFail = true;
    expect(await loadCarbonAdmin()).toMatchObject({ moduleOn: false, total: null, partial: true });
  });
});
