import { beforeEach, describe, expect, it, vi } from "vitest";
import { allOpened } from "@/lib/server/main-wam/kunci.test-helper";
import { defaultSettings } from "@/lib/main-wam/settings";
import type { MainWamSettings, MainWamViewer } from "@/lib/main-wam/types";

/*
 * Who reaches Guess the Spot's APIs, through the real gate: nobody signed in → 401. The participant's
 * API serves anyone signed in (the server itself refuses someone outside a kelompok); the panitia's
 * Buka/Tutup API is 404 for a participant and a BOD, one answer for "not for you". Bad input → 422,
 * another site → 403, and nothing reaches the database then. The work itself is mocked; points are
 * never taken from the body. Names are invented.
 */

const state = vi.hoisted(() => ({ settings: null as unknown as MainWamSettings, viewer: null as MainWamViewer | null, calls: [] as [string, unknown][] }));

vi.mock("@/lib/pra-wam/session-token", () => ({ praWamSecret: () => "x".repeat(40) }));
vi.mock("@/lib/server/main-wam/settings", () => ({ readMainWamSettings: async () => state.settings }));
vi.mock("@/lib/server/main-wam/viewer", () => ({ mainWamViewer: async () => state.viewer, testsMainWam: async () => false }));
vi.mock("@/lib/server/pra-wam/session", () => ({ currentMember: async () => state.viewer }));
vi.mock("@/lib/server/main-wam/gts", () => ({
  loadGts: async () => { state.calls.push(["loadGts", null]); return { sample: false, migrated: true, group: null, canPlay: true, points: 0, sessions: [] }; },
  playGts: async (_context: unknown, input: unknown) => { state.calls.push(["playGts", input]); return { attempt: { started: true, done: false, guessed: null, correct: false, points: 0, answer: null }, durationSec: null, message: "" }; },
  loadGtsControl: async () => { state.calls.push(["loadGtsControl", null]); return { sample: false, migrated: true, sessions: [] }; },
  controlGts: async (input: unknown) => { state.calls.push(["controlGts", input]); return { view: { sample: false, migrated: true, sessions: [] }, message: "" }; },
}));

const ID = "11111111-1111-4111-8111-111111111111";
const ORIGIN = "https://journey.test";
const req = (method: string, body?: unknown, origin = ORIGIN) => new Request(`${ORIGIN}/api/x`, {
  method, headers: { origin, "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body),
});
const person = (roles: MainWamViewer["roles"]): MainWamViewer => ({ id: "22222222-2222-4222-8222-222222222222", name: "Laras", fullName: "Laras Contoh", department: "CoE", photo: null, roles, tester: roles.length > 0, group: null, room: null });

async function routes() {
  const [play, control] = await Promise.all([import("./route"), import("../kelola/gts/route")]);
  return {
    view: () => play.GET(),
    start: () => play.POST(req("POST", { action: "mulai", sessionId: ID, level: 1 })),
    guess: () => play.POST(req("POST", { action: "tebak", sessionId: ID, level: 1, guess: "Taman Kenanga" })),
    controlView: () => control.GET(),
    open: () => control.PUT(req("PUT", { id: ID, action: "buka" })),
  };
}
type Name = keyof Awaited<ReturnType<typeof routes>>;
async function statuses() {
  const all = await routes();
  const out = {} as Record<Name, number>;
  for (const name of Object.keys(all) as Name[]) out[name] = (await all[name]()).status;
  return out;
}

beforeEach(() => {
  state.settings = { ...defaultSettings(), migrated: true, mode: "semua", moduleConfig: { ...defaultSettings().moduleConfig, ...allOpened() } };
  state.viewer = person([]);
  state.calls = [];
});

describe("Guess the Spot APIs", () => {
  it("ask to sign in first", async () => {
    state.viewer = null;
    expect(Object.values(await statuses()).every(status => status === 401)).toBe(true);
    expect(state.calls).toEqual([]);
  });

  it("let a participant play but not open or close a session (404, not 403)", async () => {
    expect(await statuses()).toEqual({ view: 200, start: 200, guess: 200, controlView: 404, open: 404 });
    expect(state.calls.map(([name]) => name)).toEqual(["loadGts", "playGts", "playGts"]);
  });

  it("keep the panitia's controls from a BOD too", async () => {
    state.viewer = person(["bod"]);
    const out = await statuses();
    expect([out.controlView, out.open]).toEqual([404, 404]);
  });

  it("serve the panitia's controls to Panitia WAM", async () => {
    state.viewer = person(["panitia"]);
    expect(await statuses()).toEqual({ view: 200, start: 200, guess: 200, controlView: 200, open: 200 });
    expect(state.calls.at(-1)).toEqual(["controlGts", { id: ID, action: "buka" }]);
  });

  it("serve them to a Navigator WAM (an intern), who runs the games on the ground", async () => {
    state.viewer = { ...person([]), position: "Intern Event" };
    const out = await statuses();
    expect([out.controlView, out.open]).toEqual([200, 200]);
  });

  it("refuse points sent by the phone, unknown actions, bad ids and another site, and save nothing", async () => {
    state.viewer = person(["panitia"]);
    const play = await import("./route");
    const control = await import("../kelola/gts/route");
    expect((await play.POST(req("POST", { action: "tebak", sessionId: ID, level: 1, guess: "Taman Kenanga", points: 999 }))).status).toBe(422);
    expect((await play.POST(req("POST", { action: "tebak", sessionId: ID, level: 1, guess: "x", durationSec: 1 }))).status).toBe(422);
    expect((await play.POST(req("POST", { action: "menang", sessionId: ID, level: 1 }))).status).toBe(422);
    expect((await play.POST(req("POST", { action: "mulai", sessionId: "bukan-uuid", level: 1 }))).status).toBe(422);
    expect((await play.POST(req("POST", { action: "mulai", sessionId: ID, level: 6 }))).status).toBe(422);
    expect((await play.POST(req("POST", { action: "mulai", sessionId: ID, level: 1 }, "https://lain.example"))).status).toBe(403);
    expect((await control.PUT(req("PUT", { id: ID, action: "hapus" }))).status).toBe(422);
    expect((await control.PUT(req("PUT", { id: ID, action: "buka" }, "https://lain.example"))).status).toBe(403);
    expect(state.calls).toEqual([]);
  });
});
