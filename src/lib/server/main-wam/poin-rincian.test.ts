import { beforeEach, describe, expect, it, vi } from "vitest";
import { defaultSettings } from "@/lib/main-wam/settings";
import type { MainWamViewer } from "@/lib/main-wam/types";

/*
 * Rincian poin, without a database: the person who sent the proof of a Misi kelompok gets the same even share as the
 * rest of the kelompok, never the whole mission, and the total is the number the Misi page shows (one calculation).
 */

const ME = "22222222-2222-4222-8222-222222222222";
const state = vi.hoisted(() => ({ rows: {} as Record<string, Record<string, unknown>[]>, errors: {} as Record<string, { code: string; message: string }> }));

function chain(table: string) {
  const equal: [string, unknown][] = [];
  let single = false;
  const proxy: unknown = new Proxy({}, {
    get(_target, prop) {
      if (prop === "then") {
        return (resolve: (value: unknown) => void, reject: (error: unknown) => void) => {
          const rows = (state.rows[table] ?? []).filter(row => equal.every(([column, value]) => row[column] === value));
          return Promise.resolve({ data: single ? rows[0] ?? null : rows, error: state.errors[table] ?? null }).then(resolve, reject);
        };
      }
      return (...args: unknown[]) => {
        if (prop === "eq") equal.push([String(args[0]), args[1]]);
        if (prop === "maybeSingle") single = true;
        return proxy;
      };
    },
  });
  return proxy;
}
vi.mock("../supabase/admin", () => ({ createPrivilegedClient: () => ({ from: chain }) }));
vi.mock("../config", async () => ({ ...(await vi.importActual<typeof import("../config")>("../config")), isSupabaseConfigured: () => true }));
vi.mock("./demo", () => ({ demoOn: async () => false }));
vi.mock("./read", () => ({ allSessions: async () => ({ data: [], migrated: true }) }));
vi.mock("./people", () => ({ mainWamAttendees: async () => [ME, "a", "b", "c"], mainWamPeople: async () => new Map() }));

const { pointHistory } = await import("./poin");
const { loadMisi } = await import("./misi/read");

const mission = (id: string, title: string, extra: Record<string, unknown> = {}) => ({ id, title, description: "", kind: "foto", points: 100, place_name: "", latitude: null, longitude: null, radius_m: null, session_id: null, credit: "panitia", review: false, opens_at: null, closes_at: null, sort: 1, active: true, ...extra });
const entry = (id: string, kind: string, points: number, extra: Record<string, unknown> = {}) => ({ id, employee_id: ME, kind, points, note: null, mission_id: null, created_at: "2027-01-05T10:00:00+07:00", ...extra });

beforeEach(() => {
  state.errors = {};
  state.rows = {
    mw_missions: [mission("m1", "Tugu apel", { points: 60 }), mission("km1", "Foto kelompok lengkap", { scope: "kelompok" })],
    mw_group_members: [ME, "a", "b", "c"].map(id => ({ employee_id: id, group_id: "g1" })),
    mw_point_entries: [
      entry("e1", "misi", 60, { mission_id: "m1" }), entry("e2", "misi", 100, { mission_id: "km1" }), entry("e3", "momen", 20), entry("e4", "gratitude", 35),
      entry("e5", "karbon", 30), entry("e8", "interaksi", 12), entry("e9", "instan", 5), entry("e6", "manual", 10, { note: "Bantu registrasi" }), entry("e7", "misi", 60, { employee_id: "a", mission_id: "m1" }),
    ],
  };
});

describe("pointHistory", () => {
  it("gives the sender of a Misi kelompok the even share, not the whole mission, and the parts add up to the total", async () => {
    const mine = await pointHistory(ME);
    expect(mine.parts).toEqual({ mandiri: 60, share: 25, momen: 72, karbon: 30, manual: 10 });
    expect(mine.total).toBe(197);
    expect(Object.values(mine.parts).reduce((sum, points) => sum + points, 0)).toBe(mine.total);
    expect(mine.rows.map(row => row.label)).toEqual(["Tugu apel", "Posting Momen", "Bonus gratitude", "Jejak karbon", "Reaksi dan komentar", "Posting Instan", "Bantu registrasi"]);
  });

  it("gives a groupmate who sent nothing the same share", async () => {
    expect(await pointHistory("b")).toMatchObject({ rows: [], total: 25, parts: { mandiri: 0, share: 25 } });
  });

  it("is the same total as the Misi page", async () => {
    const viewer: MainWamViewer = { id: ME, name: "Rani", fullName: "Rani Contoh", department: "CoE", photo: null, roles: [], tester: false, group: null, room: null };
    const misi = await loadMisi({ viewer, settings: defaultSettings() }, new Date("2027-01-05T12:00:00+07:00"));
    expect((await pointHistory(ME)).total).toBe(misi.points);
  });

  it("before the ledger's migration: nothing, and it says so", async () => {
    state.errors.mw_point_entries = { code: "42P01", message: 'relation "public.mw_point_entries" does not exist' };
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    expect(await pointHistory(ME)).toMatchObject({ rows: [], total: 0, migrated: false });
    warn.mockRestore();
  });
});
