import { beforeEach, expect, it, vi } from "vitest";
import { fake, fakeClient } from "./main-wam/fake-db.test-helper";

vi.mock("server-only", () => ({}));
vi.mock("./supabase/admin", () => ({ createPrivilegedClient: () => fakeClient() }));
vi.mock("./main-wam/settings", () => ({ readMainWamSettings: async () => ({ event: { endDate: "2027-01-08" } }) }));
vi.mock("./pra-wam/questionnaire", () => ({ currentForm: async () => ({ id: "form" }) }));
vi.mock("./pra-wam/stay", () => ({ stayMissing: (error: { message?: string }) => /cq_stay/.test(error.message ?? "") }));
import { employeePlacements } from "./employee-placements";

const before = new Date("2026-12-28T03:00:00Z");
const tables: Record<string, unknown[]> = {
  cq_stay_members: [{ room_id: "r" }], cq_stay_rooms: [{ name: "Kamar 90" }],
  mw_award_seats: [{ table_number: 9, seat: 2 }],
  mw_trip_seats: [{ trip_id: "t", seat: "Gerbong X · Kursi 1A" }], mw_trips: [{ id: "t", title: "Kereta contoh" }],
  mw_group_members: [{ group_id: "g" }], mw_groups: [{ name: "Contoh" }],
};
beforeEach(() => { fake.queries = []; fake.answer = query => ({ data: tables[query.table] ?? [] }); });

it("names the room, table, seats and group, each with the page that lets it go", async () => {
  expect(await employeePlacements("p", before)).toEqual([
    { label: "Kamar 90", href: "/admin/wam/kuesioner/kamar" },
    { label: "Meja 9 Awarding Night, kursi 2", href: "/admin/wam2026/meja-award-night" },
    { label: "Kereta contoh, Gerbong X · Kursi 1A", href: "/admin/wam2026/perjalanan" },
    { label: "Kelompok Contoh", href: "/admin/wam2026/kelompok" },
  ]);
});
it("is empty for someone placed nowhere, and once the event is over", async () => {
  fake.answer = () => ({ data: [] });
  expect(await employeePlacements("p", before)).toEqual([]);
  fake.answer = query => ({ data: tables[query.table] ?? [] });
  expect(await employeePlacements("p", new Date("2027-01-09T00:00:00Z"))).toEqual([]);
});
it("leaves out a table that waits for its migration, but never hides another failure", async () => {
  fake.answer = query => query.table === "mw_award_seats" ? { error: { code: "42P01", message: "relation mw_award_seats does not exist" } } : { data: tables[query.table] ?? [] };
  expect((await employeePlacements("p", before)).map(place => place.label)).not.toContain("Meja 9 Awarding Night, kursi 2");
  fake.answer = query => query.table === "mw_award_seats" ? { error: { code: "08006", message: "connection failure" } } : { data: tables[query.table] ?? [] };
  await expect(employeePlacements("p", before)).rejects.toThrow();
});
