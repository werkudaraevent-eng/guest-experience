import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ServiceError } from "../../config";
import { linkToStore } from "@/lib/main-wam/note-link";
import { mainWamPath } from "@/lib/routes";

/*
 * The schedule's version word (what an open app asks every 30 seconds): it moves when a published session or a travel step is
 * saved, a published one is added or taken away; not for a draft. Behind the gate like every Main WAM API.
 */

type Answer = { data: { updated_at: string }[] | null; count: number | null; error: { message?: string; code?: string } | null };
let sessions: Answer, trips: Answer;
let gather: { id: string; mw_gather_points: { name: string } }[] = [];
let vote: { data: { id: string; closes_at: string }[] | null; error: Answer["error"] };
const seen: { table: string; ops: [string, unknown[]][] }[] = [];
function from(table: string) {
  const call = { table, ops: [] as [string, unknown[]][] };
  seen.push(call);
  const chain: Record<string | symbol, unknown> = new Proxy({}, {
    get(_t, prop) {
      if (prop === "then") return (resolve: (value: unknown) => void) => resolve(table === "mw_sessions" ? sessions : table === "mw_vote_sessions" ? vote : table === "mw_trips" ? trips : table === "mw_gather_runs" ? { data: gather, error: null } : { data: null, count: null, error: null });
      return (...args: unknown[]) => { call.ops.push([String(prop), args]); return chain; };
    },
  });
  return chain;
}
vi.mock("../../supabase/admin", () => ({ createPrivilegedClient: () => ({ from }) }));
vi.mock("../../config", async importOriginal => ({ ...(await importOriginal<typeof import("../../config")>()), isSupabaseConfigured: () => true }));
let gate: "masuk" | "login" | "tutup" = "masuk";
vi.mock("@/lib/server/main-wam/gate", () => ({
  requireMainWamApi: async () => {
    if (gate === "login") throw new ServiceError(401, "Sesi berakhir. Masuk kembali sebelum melanjutkan.");
    if (gate === "tutup") throw new ServiceError(404, "Halaman tidak ditemukan.");
    return {};
  },
}));

const { scheduleVersion } = await import("./version");
const route = await import("@/app/api/wam/acara/agenda/versi/route");

const ok = (count: number, at: string): Answer => ({ data: [{ updated_at: at }], count, error: null });
beforeEach(() => { seen.length = 0; gather = []; gate = "masuk"; vote = { data: [], error: null }; sessions = ok(40, "2027-01-05T01:00:00+00:00"); trips = ok(6, "2026-12-01T00:00:00+00:00"); });

describe("scheduleVersion", () => {
  it("changes when a session is saved, added or taken away, or a travel step is saved", async () => {
    const base = await scheduleVersion();
    sessions = ok(40, "2027-01-05T03:00:00+00:00");
    const saved = await scheduleVersion();
    expect(saved).not.toBe(base);
    sessions = ok(41, "2027-01-05T03:00:00+00:00");
    expect(await scheduleVersion()).not.toBe(saved);
    sessions = ok(40, "2027-01-05T01:00:00+00:00");
    trips = ok(6, "2027-01-04T09:00:00+00:00");
    expect(await scheduleVersion()).not.toBe(base);
    trips = ok(6, "2026-12-01T00:00:00+00:00");
    expect(await scheduleVersion()).toBe(base); // nothing changed: the same word
  });

  it("leaves drafts out (the admin's draft is not the participants' news) and reads only the newest row", async () => {
    await scheduleVersion();
    const call = seen.find(item => item.table === "mw_sessions")!;
    expect(call.ops).toContainEqual(["neq", ["status", "draf"]]);
    expect(call.ops).toContainEqual(["limit", [1]]);
  });

  it("changes when the panitia opens a Vote umum and again when it is over; a vote that cannot be read says nothing", async () => {
    const base = await scheduleVersion();
    vote = { data: [{ id: "v1", closes_at: "2027-01-06T13:10:00+00:00" }], error: null };
    expect(await scheduleVersion()).not.toBe(base);
    vote = { data: null, error: { message: "boom", code: "XX000" } };
    expect(await scheduleVersion()).toBe(base);
  });

  it("changes when the panitia turns a titik kumpul on and again when it is over, so a phone already open starts and stops", async () => {
    const base = await scheduleVersion();
    gather = [{ id: "k1", mw_gather_points: { name: "Stasiun Contoh" } }];
    expect(await scheduleVersion()).not.toBe(base);
    gather = [];
    expect(await scheduleVersion()).toBe(base);
  });

  it("a table that does not exist yet is just 'nothing'; any other failure is an error (the phone ignores it)", async () => {
    trips = { data: null, count: null, error: { message: "relation \"public.mw_trips\" does not exist", code: "42P01" } };
    expect(await scheduleVersion()).toMatch(/^s40@[^|]*\|-\|/);
    sessions = { data: null, count: null, error: { message: "boom", code: "XX000" } };
    await expect(scheduleVersion()).rejects.toBeTruthy();
  });
});

describe("GET /api/wam/acara/agenda/versi", () => {
  it("answers the word to someone signed in, 401 without a session and 404 when Main WAM is not on for them", async () => {
    const response = await route.GET();
    expect(response.status).toBe(200);
    expect((await response.json()).data.version).toMatch(/^s40@.*\|t6@/);
    for (const [state, status] of [["login", 401], ["tutup", 404]] as const) {
      gate = state;
      seen.length = 0;
      expect((await route.GET()).status).toBe(status);
      expect(seen).toHaveLength(0); // nothing read before the gate says yes
    }
  });
});

/*
 * A note's link is checked by the database (mw_notes.link, migration 202611200001, relaxed by 202612060002): the original check
 * accepts only /wam/acara, the address before 21 Nov 2026, while the app's own addresses start with /wam2026. A database that
 * still has the ORIGINAL check refused every note with a link (Jadwal berubah, Absen, Kuis…): no bell, no phone. So the app writes
 * the link in the form EVERY version of the check accepts (note-link.ts) and reads it back as /wam2026; the relaxed check also
 * accepts the new form. Both checks are read from the migrations themselves, so neither can drift from what the test says.
 */
describe("mw_notes.link check vs the app's addresses (audit jadwal berubah, risk 1)", () => {
  const folder = join(process.cwd(), "supabase/migrations/wam-2026");
  /** Every version of the check in the folder, oldest first: the SQL's own pattern as a RegExp. */
  const checks = () => {
    const found: { file: string; pattern: RegExp }[] = [];
    for (const name of readdirSync(folder).sort()) {
      const sql = readFileSync(join(folder, name), "utf8");
      const match = /check\s*\(\s*link = '' or link ~ '([^']+)'\s*\)/.exec(sql);
      if (match) found.push({ file: name, pattern: new RegExp(match[1]) });
    }
    return found;
  };
  const links = [mainWamPath.session("11111111-1111-4111-8111-111111111111"), mainWamPath.notifications, mainWamPath.missions, mainWamPath.home, `${mainWamPath.notifications}#kabar-1`];

  it("every address the app writes passes EVERY version of the check, the original one included", () => {
    const all = checks();
    expect(all.map(item => item.file)).toEqual(["202611200001_main_wam_settings_rundown.sql", "202612060002_main_wam_note_link.sql"]);
    for (const { file, pattern } of all) for (const link of links) expect(pattern.test(linkToStore(link)), `${file}: ${link}`).toBe(true);
  });

  it("the relaxed check accepts the app's own address as it is, and still refuses what is not Main WAM", () => {
    const relaxed = checks().at(-1)!.pattern;
    for (const link of links) expect(relaxed.test(link), link).toBe(true);
    for (const link of ["/wam/book", "/wam2026x", "/wamxyz", "https://example.com/wam2026"]) expect(relaxed.test(link), link).toBe(false);
  });
});
