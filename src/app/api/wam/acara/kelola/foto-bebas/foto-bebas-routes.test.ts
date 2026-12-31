import { beforeEach, expect, it, vi } from "vitest";
import { allOpened } from "@/lib/server/main-wam/kunci.test-helper";
import { defaultSettings } from "@/lib/main-wam/settings";
import type { MainWamSettings, MainWamViewer } from "@/lib/main-wam/types";

/* Who reaches the photos of rides outside the list, through the real gate. The work itself is mocked. */
const state = vi.hoisted(() => ({ settings: null as unknown as MainWamSettings, viewer: null as MainWamViewer | null, calls: [] as string[] }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/pra-wam/session-token", () => ({ praWamSecret: () => "x".repeat(40) }));
vi.mock("@/lib/server/main-wam/settings", () => ({ readMainWamSettings: async () => state.settings }));
vi.mock("@/lib/server/main-wam/viewer", () => ({ mainWamViewer: async () => state.viewer, testsMainWam: async () => false }));
vi.mock("@/lib/server/pra-wam/session", () => ({ currentMember: async () => state.viewer }));
vi.mock("@/lib/server/http", async original => ({ ...(await original<typeof import("@/lib/server/http")>()), enforceRateLimit: async () => undefined, enforcePersonRateLimit: async () => undefined }));
vi.mock("@/lib/server/main-wam/panitia/common", async original => ({ ...(await original<typeof import("@/lib/server/main-wam/panitia/common")>()), limitPerPerson: async () => undefined }));
vi.mock("@/lib/server/main-wam/foto-bebas", () => Object.fromEntries(["freeView", "startFreePhoto", "confirmFreePhoto", "freeQueue", "reviewFreePhoto"].map(name => [name, async () => { state.calls.push(name); return {}; }])));

const ID = "11111111-1111-4111-8111-111111111111", ORIGIN = "https://journey.test";
const req = (body: unknown = {}, origin = ORIGIN) => new Request(`${ORIGIN}/api/x`, { method: "POST", headers: { origin, "content-type": "application/json" }, body: JSON.stringify(body) });
const at = (tempat = "bns") => ({ params: Promise.resolve({ tempat }) });
const person = (roles: MainWamViewer["roles"]): MainWamViewer => ({ id: "22222222-2222-4222-8222-222222222222", name: "Kirana", fullName: "Kirana Contoh", department: "CoE", photo: null, roles, tester: roles.length > 0, group: null, room: null });
const [mine, start, keep, queue] = await Promise.all([
  import("../../foto-bebas/[tempat]/route"), import("../../foto-bebas/[tempat]/unggah/route"), import("../../foto-bebas/[tempat]/kirim/route"), import("./[tempat]/route"),
]);
const photo = { name: "Kora Kora", size: 5000 }, sent = { ...photo, key: "k", token: `1767000000.${"a".repeat(64)}` }, sah = { id: ID, status: "sah" };
beforeEach(() => { state.settings = { ...defaultSettings(), migrated: true, mode: "semua", moduleConfig: { ...defaultSettings().moduleConfig, ...allOpened() } }; state.viewer = person([]); state.calls = []; });

it("asks everyone to sign in first", async () => {
  state.viewer = null;
  const answers = await Promise.all([mine.GET(req(), at()), start.POST(req(photo), at()), keep.POST(req(sent), at()), queue.GET(req(), at()), queue.POST(req(sah), at())]);
  expect(answers.map(answer => answer.status)).toEqual([401, 401, 401, 401, 401]);
});

it("serves a participant their own photos; the queue does not exist for them or a BOD", async () => {
  expect((await Promise.all([mine.GET(req(), at()), start.POST(req(photo), at()), keep.POST(req(sent), at("jtp1"))])).map(answer => answer.status)).toEqual([200, 200, 200]);
  state.calls = [];
  for (const roles of [[], ["bod"]] as MainWamViewer["roles"][]) {
    state.viewer = person(roles);
    expect([(await queue.GET(req(), at())).status, (await queue.POST(req(sah), at())).status]).toEqual([404, 404]);
  }
  expect(state.calls).toEqual([]);
});

it("lets the panitia decide, and asks for a reason to reject", async () => {
  state.viewer = person(["panitia"]);
  expect([(await queue.GET(req(), at())).status, (await queue.POST(req(sah), at())).status]).toEqual([200, 200]);
  expect((await queue.POST(req({ id: ID, status: "ditolak" }), at())).status).toBe(422);
  expect((await queue.POST(req({ id: ID, status: "ditinjau" }), at())).status).toBe(200);
  expect(state.calls).toEqual(["freeQueue", "reviewFreePhoto", "reviewFreePhoto"]);
});

it("refuses another site, another place, and a photo that is too big or without a name", async () => {
  expect((await start.POST(req(photo, "https://lain.test"), at())).status).toBe(403);
  expect((await start.POST(req(photo), at("lain"))).status).toBe(404);
  expect((await start.POST(req({ ...photo, size: 5_000_000 }), at())).status).toBe(422);
  expect((await start.POST(req({ ...photo, name: " " }), at())).status).toBe(422);
  expect(state.calls).toEqual([]);
});
