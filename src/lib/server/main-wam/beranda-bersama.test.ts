import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { callsOf, fake, newRequest, type Answer, type Query } from "./fake-db.test-helper";
import type { MainWamContext } from "./gate";

/*
 * What Beranda no longer asks the database for on every visit (KONTRAK "Pembacaan bersama dan prefetch"): the next person within
 * the time reads the shared answer, who saves or opens the page itself reads it now, and a read that failed is never kept.
 */

vi.mock("server-only", () => ({}));
vi.mock("react", async original => (await import("./fake-db.test-helper")).reactMock(original as () => Promise<typeof import("react")>));
vi.mock("../supabase/admin", async () => (await import("./fake-db.test-helper")).supabaseMock());
vi.mock("../config", async original => ({ ...(await original<typeof import("../config")>()), isSupabaseConfigured: () => true }));
vi.mock("./notes", () => ({ sendMainWamNote: vi.fn(), trySendMainWamNote: vi.fn(), sendMainWamNoteDetailed: vi.fn(), mainWamAudience: vi.fn(), forReader: async (_: string, list: unknown) => list }));

const { gatherCarbon } = await import("./panitia/carbon");
const { shownExtras } = await import("./panitia/carbon-extra");
const { mySpecialCards } = await import("./kiriman");
const { openDueGames } = await import("./gts");
const { mealsForHome, mealsForMe, setMeals } = await import("./makan");
const { readChecklists, realChecklists } = await import("./ceklis/data");
const { frameScheduleVersion, sharedScheduleVersion } = await import("./peserta/version");

const settings = { migrated: true, mode: "semua", sampleRundown: false, event: { startDate: "2027-01-05", endDate: "2027-01-08" }, carbon: {}, moduleConfig: {} } as unknown as MainWamContext["settings"];
const context = { viewer: { id: "p1" }, settings } as unknown as MainWamContext;
let rows: Record<string, unknown[]>;
let broken: string | null;
const answer = (q: Query): Answer => (q.table === broken ? { error: { code: "57014", message: "timeout" } } : { data: rows[q.table] ?? [] });
const asked = (table: string) => fake.queries.filter(q => q.table === table).length;
/** The next person, `ms` after the last. */
const next = (ms = 1_000) => { vi.setSystemTime(Date.now() + ms); newRequest(true, { soon: true }); };

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(new Date("2027-01-02T10:00:00Z"));
  newRequest(); fake.answer = answer; broken = null;
  rows = { mw_trip_seats: [{ trip_id: "t1", employee_id: "p1" }], pw_accounts: [{ employee_id: "p1" }] };
});
afterEach(() => vi.useRealTimers());

describe("Jejak karbon's card", () => {
  it("counts from facts everyone shares for a minute; the page itself reads them now", async () => {
    await gatherCarbon(settings, { card: true });
    expect(asked("mw_trip_seats")).toBe(1);
    rows.mw_trip_seats = [];
    next(50_000);
    expect((await gatherCarbon(settings, { card: true })).seats).toHaveLength(1);
    expect([asked("mw_trip_seats"), asked("mw_trips"), asked("pw_accounts"), asked("pw_roles")]).toEqual([0, 0, 0, 0]);
    expect((await gatherCarbon(settings)).seats).toHaveLength(0);
    next(11_000);
    expect((await gatherCarbon(settings, { card: true })).seats).toHaveLength(0);
  });

  it("a part that could not be read is not kept for the next person", async () => {
    broken = "mw_trip_seats";
    expect((await gatherCarbon(settings, { card: true })).seats).toEqual([]);
    broken = null; next();
    expect((await gatherCarbon(settings, { card: true })).seats).toHaveLength(1);
    broken = "pw_settings";
    await expect(shownExtras.within(0)).rejects.toThrow();
    broken = null;
    expect((await shownExtras()).storage).toBe("ok");
  });
});

describe("what waits for its time", () => {
  it("is asked once for everyone while nothing is due, and goes on to the sessions when one is", async () => {
    await Promise.all([mySpecialCards("p1"), openDueGames()]);
    next();
    await Promise.all([mySpecialCards("p2"), openDueGames()]);
    expect([asked("mw_special_sends"), asked("mw_gts_sessions"), asked("mw_special_recipients")]).toEqual([0, 0, 1]);
    rows.mw_gts_sessions = [{ id: "g1", title: "Kereta", status: "belum", auto_open_at: "2027-01-02T09:59:00Z" }];
    next(5_000);
    await openDueGames();
    // One is due: the sessions themselves are read, to open it.
    expect(fake.queries.filter(q => q.table === "mw_gts_sessions" && callsOf(q, "select").some(call => String(call[0]).includes("title")))).toHaveLength(1);
  });

  it("is looked up as before when asking once failed", async () => {
    broken = "mw_special_sends";
    await mySpecialCards("p1");
    expect(asked("mw_special_sends")).toBe(2);
  });
});

describe("the meal vote and the checklists", () => {
  it("Beranda shares the vote, who chooses reads it now, and Admin's change shows at once", async () => {
    const vote = { active: true, closes_at: "2027-01-03T10:00:00+00:00", menu: null, menu_version: 0 };
    rows.mw_meal_vote = [vote]; rows.mw_groups = [{ id: "k1", number: 1, name: "Tim", mw_group_members: [{ employee_id: "p1", coordinator: false }] }];
    rows.mw_group_members = [{ employee_id: "p1" }]; rows.admin_settings = [{ main_wam_shown: true }];
    expect(await mealsForHome(context)).not.toBeNull();
    next();
    expect(await mealsForHome(context)).not.toBeNull();
    expect([asked("mw_meal_vote"), asked("mw_groups"), asked("admin_settings"), asked("mw_group_members"), asked("mw_meal_picks")]).toEqual([0, 0, 0, 0, 1]);
    rows.mw_meal_vote = [{ ...vote, active: false }];
    expect(await mealsForMe(context)).toBeNull();
    expect(await mealsForHome(context)).not.toBeNull();
    await setMeals(settings, { active: false });
    expect(await mealsForHome(context)).toBeNull();
  });

  it("the app shares the checklists; Admin and who ticks read them now", async () => {
    await readChecklists();
    next();
    await readChecklists();
    expect(asked("mw_checklist_items")).toBe(0);
    await realChecklists();
    expect(asked("mw_checklist_items")).toBe(1);
  });
});

describe("the word beside a screen", () => {
  it("is the one the open phones just asked for, at most half a minute old; the phones' own is never older than 5 seconds", async () => {
    const before = await sharedScheduleVersion();
    rows.mw_trips = [{ updated_at: "2027-01-02T10:00:01Z" }];
    next(20_000);
    expect(await frameScheduleVersion()).toBe(before);
    expect(asked("mw_trips")).toBe(0);
    const after = await sharedScheduleVersion();
    expect(after).not.toBe(before);
    expect(await frameScheduleVersion()).toBe(after);
  });
});
