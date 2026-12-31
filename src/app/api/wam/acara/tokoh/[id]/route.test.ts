import { beforeEach, expect, it, vi } from "vitest";

/* Kartu tokoh → one profile: signed in only, 404 for whoever has no card, and the view as loadColleague gives it. */

const state = vi.hoisted(() => ({ signedIn: true, view: null as object | null, limits: [] as string[] }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/server/main-wam/gate", async () => {
  const { ServiceError } = await import("@/lib/server/config");
  return { requireMainWamApi: async () => { if (!state.signedIn) throw new ServiceError(401, "Masuk dulu."); return { viewer: { id: "me" } }; } };
});
vi.mock("@/lib/server/main-wam/modul/rate", () => ({ limitPerson: async (scope: string) => { state.limits.push(scope); } }));
vi.mock("@/lib/server/main-wam/peserta/roommate", () => ({ loadColleague: async () => state.view }));
const { GET } = await import("./route");
const get = () => GET(new Request("https://journey.test/api/wam/acara/tokoh/a"), { params: Promise.resolve({ id: "a" }) });
beforeEach(() => { state.signedIn = true; state.view = null; state.limits = []; });

it("401 without a session, 404 without a card, 200 with the view", async () => {
  state.signedIn = false;
  expect((await get()).status).toBe(401);
  state.signedIn = true;
  expect((await get()).status).toBe(404);
  state.view = { person: { name: "Contoh" } };
  const response = await get();
  expect(response.status).toBe(200);
  expect((await response.json() as { data: unknown }).data).toEqual({ view: state.view });
  expect(state.limits).toEqual(["tokoh", "tokoh"]);
});
