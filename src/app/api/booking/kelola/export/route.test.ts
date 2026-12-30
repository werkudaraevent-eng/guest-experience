import { beforeEach, describe, expect, it, vi } from "vitest";
import type { OfficeBooking } from "@/lib/booking/rules";
import type { PraWamRole } from "@/lib/pra-wam/roles";
import { bookingApi } from "@/lib/routes";

/* Kelola → Semua booking as Excel: who may take it, and that it holds what the page lists. Made-up people. */
const state = vi.hoisted(() => ({ roles: null as string[] | null, asked: [] as string[][], bookings: [] as unknown[] }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/server/pra-wam/session", async () => {
  const { ServiceError } = await import("@/lib/server/config");
  return { requireApiMember: async () => {
    if (!state.roles) throw new ServiceError(401, "Sesi berakhir. Masuk kembali sebelum melanjutkan.");
    return { id: "p1", roles: state.roles };
  } };
});
vi.mock("@/lib/server/booking/bookings", async () => {
  const { ServiceError } = await import("@/lib/server/config");
  const { managesFacilities } = await import("@/lib/pra-wam/roles");
  return {
    requireFacilityManager: (who: { roles: PraWamRole[] }) => { if (!managesFacilities(who)) throw new ServiceError(403, "Hanya bagian administrasi."); },
    officeRange: async (from: string, to: string) => { state.asked.push([from, to]); return { rooms: [{ id: "r1", name: "Ruang Satu" }, { id: "r2", name: "Ruang Dua" }], bookings: state.bookings }; },
  };
});
const { GET } = await import("./route");
const { readXlsx } = await import("@/lib/server/xlsx");

const person = (id: string, name: string) => ({ id, name, fullName: `${name} Contoh`, department: "GA" });
const booking = (id: string, extra: Partial<OfficeBooking> = {}): OfficeBooking => ({
  id, roomId: "r1", title: `Rapat ${id}`, description: "", startsAt: "2026-12-30T02:00:00Z", endsAt: "2026-12-30T03:30:00Z", bookedBy: person("a", "Ayu"),
  participants: [person("b", "Budi")], source: "kantor", audience: "internal", externalNote: "", mine: false, ...extra,
});
const get = (filters = {}, headers: Record<string, string> = {}) => GET(new Request(`https://journey.test${bookingApi.manageExport(filters)}`, { headers }));
const rows = async (response: Response) => readXlsx(Buffer.from(await response.arrayBuffer()))[0].rows;

beforeEach(() => {
  state.roles = ["ga"]; state.asked = [];
  state.bookings = [
    booking("satu"),
    booking("dua", { roomId: "r2", audience: "eksternal", externalNote: "=PT Contoh", createdBy: "Citra Contoh" }),
    booking("tiga", { source: "wam", roomId: "luar", place: "Kafe Contoh" }),
    booking("sesi", { isSession: true, participants: null }),
  ];
});

describe("Unduh Excel", () => {
  it("is only for Admin Booking and Admin WAM, from this site", async () => {
    state.roles = null; expect((await get()).status).toBe(401);
    for (const roles of [[], ["panitia"], ["bod"]]) { state.roles = roles; expect((await get()).status).toBe(403); }
    expect(state.asked).toEqual([]);
    for (const roles of [["ga"], ["admin"]]) { state.roles = roles; expect((await get()).status).toBe(200); }
    expect((await get({}, { "sec-fetch-site": "cross-site" })).status).toBe(403);
  });
  it("writes one row per booking, without WAM sessions, in WIB", async () => {
    const response = await get({ dari: "2026-12-30", sampai: "2027-01-05" });
    expect(response.headers.get("content-disposition")).toContain("booking-ruangan-2026-12-30_2027-01-05.xlsx");
    const [head, ...body] = await rows(response);
    expect(head).toHaveLength(14);
    expect(body).toEqual([
      ["2026-12-30", "Rabu", "09.00", "10.30", "90", "Ruang Satu", "Rapat satu", "Ayu Contoh", "GA", "2", "Internal", "", "Ayu Contoh", "Booking Ruangan"],
      ["2026-12-30", "Rabu", "09.00", "10.30", "90", "Ruang Dua", "Rapat dua", "Ayu Contoh", "GA", "2", "Eksternal", "=PT Contoh", "Citra Contoh", "Booking Ruangan"],
      ["2026-12-30", "Rabu", "09.00", "10.30", "90", "Kafe Contoh · di luar kantor", "Rapat tiga", "Ayu Contoh", "GA", "2", "Internal", "", "Ayu Contoh", "WAM"],
    ]);
  });
  it("follows the page's filter", async () => {
    const titles = async (filters: object) => (await rows(await get(filters))).slice(1).map(row => row[6]);
    expect(await titles({ ruang: "r2" })).toEqual(["Rapat dua"]);
    expect(await titles({ untuk: "internal" })).toEqual(["Rapat satu", "Rapat tiga"]);
    expect(await titles({ q: "pt contoh" })).toEqual(["Rapat dua"]);
  });
  it("keeps to six weeks and survives a date that does not exist", async () => {
    await get({ dari: "2026-11-01", sampai: "2026-12-31" });
    expect(state.asked.at(-1)).toEqual(["2026-11-01", "2026-12-12"]);
    expect((await get({ dari: "2026-99-99" })).status).toBe(200);
  });
});
