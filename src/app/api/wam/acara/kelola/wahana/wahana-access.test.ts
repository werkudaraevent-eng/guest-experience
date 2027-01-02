import { beforeEach, describe, expect, it, vi } from "vitest";
import { allOpened } from "@/lib/server/main-wam/kunci.test-helper";
import { defaultSettings } from "@/lib/main-wam/settings";
import type { MainWamSettings, MainWamViewer } from "@/lib/main-wam/types";

/*
 * Who reaches Wahana's review API, through the real gate: nobody signed in → 401; a participant or a BOD → 404 (the
 * tool does not exist for them), panitia → 200. Another site → 403, input outside the schema → 422, and nothing is
 * decided. The participant's APIs answer a signed-in person and refuse another site. The work itself is mocked.
 */

const state = vi.hoisted(() => ({ settings: null as unknown as MainWamSettings, viewer: null as MainWamViewer | null, calls: [] as string[] }));

vi.mock("@/lib/pra-wam/session-token", () => ({ praWamSecret: () => "x".repeat(40) }));
vi.mock("@/lib/server/main-wam/settings", () => ({ readMainWamSettings: async () => state.settings }));
vi.mock("@/lib/server/main-wam/viewer", () => ({ mainWamViewer: async () => state.viewer, testsMainWam: async () => false }));
vi.mock("@/lib/server/pra-wam/session", () => ({ currentMember: async () => state.viewer }));
vi.mock("@/lib/server/http", async original => ({ ...(await original<typeof import("@/lib/server/http")>()), enforceRateLimit: async () => undefined, enforcePersonRateLimit: async () => undefined }));
const record = (name: string, value: unknown = {}) => async () => { state.calls.push(name); return value; };
vi.mock("@/lib/server/main-wam/wahana", () => ({
  wahanaControlView: record("wahanaControlView", { sample: false, ready: true, rides: [], queue: [] }),
  approvedWahana: record("approvedWahana", []),
  wahanaControl: record("wahanaControl", { sample: false, ready: true, rides: [], queue: [] }),
  wahanaView: record("wahanaView", { sample: false, rides: [] }),
  claimWahanaSlot: record("claimWahanaSlot", { sample: false, rides: [] }),
  startWahanaPhoto: record("startWahanaPhoto", { key: "k", uploadUrl: "u", token: "t" }),
  confirmWahanaPhoto: record("confirmWahanaPhoto", { sample: false, rides: [], sent: { status: "ditinjau", note: "" } }),
}));

const ID = "11111111-1111-4111-8111-111111111111";
const ORIGIN = "https://journey.test";
const req = (method: string, body?: unknown, origin = ORIGIN) => new Request(`${ORIGIN}/api/x`, {
  method, headers: { origin, "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body),
});
const p = (id: string) => ({ params: Promise.resolve({ id }) });
const person = (roles: MainWamViewer["roles"]): MainWamViewer => ({ id: "22222222-2222-4222-8222-222222222222", name: "Kirana", fullName: "Kirana Contoh", department: "CoE", photo: null, roles, tester: roles.length > 0, group: null, room: null });
const review = { action: "tinjau", submissionId: ID, status: "sah" };

beforeEach(() => {
  state.settings = { ...defaultSettings(), migrated: true, mode: "semua", moduleConfig: { ...defaultSettings().moduleConfig, ...allOpened() } };
  state.viewer = person([]);
  state.calls = [];
});

async function control() {
  const route = await import("./route");
  return { read: (query = "") => route.GET(new Request(`${ORIGIN}/api/x${query}`)), decide: (body: unknown = review, origin?: string) => route.POST(req("POST", body, origin)) };
}

describe("Wahana's review API (panitia)", () => {
  it("asks to sign in first", async () => {
    state.viewer = null;
    const api = await control();
    expect((await api.read()).status).toBe(401);
    expect((await api.decide()).status).toBe(401);
    expect(state.calls).toEqual([]);
  });

  it("does not exist for a participant or a BOD (404, not 403)", async () => {
    const api = await control();
    for (const roles of [[], ["bod"]] as MainWamViewer["roles"][]) {
      state.viewer = person(roles);
      expect((await api.read()).status).toBe(404);
      expect((await api.read("?status=sah")).status).toBe(404);
      expect((await api.decide()).status).toBe(404);
    }
    expect(state.calls).toEqual([]);
  });

  it("serves panitia: reads the queue and decides", async () => {
    state.viewer = person(["panitia"]);
    const api = await control();
    expect((await api.read()).status).toBe(200);
    expect((await api.decide()).status).toBe(200);
    expect((await api.decide({ action: "aktif", rideId: ID, active: false })).status).toBe(200);
    expect((await api.read("?status=sah")).status).toBe(200);
    expect((await api.decide({ action: "batal", submissionId: ID })).status).toBe(200);
    expect(state.calls).toEqual(["wahanaControlView", "wahanaControl", "wahanaControl", "approvedWahana", "wahanaControl"]);
  });

  it("refuses another site and input outside the schema, and decides nothing", async () => {
    state.viewer = person(["panitia"]);
    const api = await control();
    expect((await api.decide(review, "https://lain.example")).status).toBe(403);
    expect((await api.decide({ ...review, status: "ditinjau" })).status).toBe(422);
    expect((await api.decide({ ...review, submissionId: "bukan-uuid" })).status).toBe(422);
    expect((await api.decide({ ...review, groupId: ID })).status).toBe(422);
    expect(state.calls).toEqual([]);
  });
});

describe("Wahana's participant APIs", () => {
  it("ask to sign in first, then serve a signed-in person", async () => {
    const [list, slot, start, keep] = await Promise.all([
      import("../../wahana/route"), import("../../wahana/[id]/slot/route"), import("../../wahana/[id]/foto/unggah/route"), import("../../wahana/[id]/foto/simpan/route"),
    ]);
    const all = () => Promise.all([
      list.GET(), slot.POST(req("POST"), p(ID)), start.POST(req("POST", { size: 5000 }), p(ID)),
      keep.POST(req("POST", { size: 5000, key: "k", token: `1767000000.${"a".repeat(64)}` }), p(ID)),
    ]);
    state.viewer = null;
    expect((await all()).map(r => r.status)).toEqual([401, 401, 401, 401]);
    state.viewer = person([]);
    expect((await all()).map(r => r.status)).toEqual([200, 200, 200, 200]);
    expect((await slot.POST(req("POST", undefined, "https://lain.example"), p(ID))).status).toBe(403);
    expect((await slot.POST(req("POST"), p("bukan-uuid"))).status).toBe(422);
    expect((await start.POST(req("POST", { size: 5_000_000 }), p(ID))).status).toBe(422);
  });
});
