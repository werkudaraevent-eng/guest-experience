import { beforeEach, expect, it, vi } from "vitest";

/*
 * At the venue everyone shares one Wi-Fi address, so the photo uploads of Night Bingo, Wahana and the kelompok are
 * counted per person: many people on one network all get through, one person over the limit does not. Made-up people.
 */
const state = vi.hoisted(() => ({ viewer: "", used: new Map<string, number>() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/server/main-wam/gate", async () => {
  const { allOpened } = await import("@/lib/server/main-wam/kunci.test-helper");
  return { requireMainWamApi: async () => ({ viewer: { id: state.viewer, roles: [] }, settings: { moduleConfig: allOpened() } }) };
});
vi.mock("@/lib/server/supabase/admin", () => ({
  createPrivilegedClient: () => ({
    rpc: async (_name: string, args: { p_key: string; p_limit: number }) => {
      const used = (state.used.get(args.p_key) ?? 0) + 1;
      state.used.set(args.p_key, used);
      return { data: used <= args.p_limit, error: null };
    },
  }),
}));
vi.mock("@/lib/server/main-wam/bingo", () => ({ startBingoPhoto: async () => ({}), confirmBingoPhoto: async () => ({ status: "sah" }) }));
vi.mock("@/lib/server/main-wam/wahana", () => ({ startWahanaPhoto: async () => ({}) }));
vi.mock("@/lib/server/main-wam/foto-bebas", () => ({ startFreePhoto: async () => ({}) }));
vi.mock("@/lib/server/main-wam/kelompok-foto", () => ({ startTeamPhoto: async () => ({}) }));

const ORIGIN = "https://journey.test";
const ID = "00000000-0000-4000-8000-000000000001";
const size = 200_000;
const TOKEN = `1700000000000.${"a".repeat(64)}`;
const key = `main-wam/bingo/${ID}.jpg`;
const request = (body: unknown) => new Request(`${ORIGIN}/api`, { method: "POST", headers: { "Content-Type": "application/json", Origin: ORIGIN, "x-vercel-forwarded-for": "203.0.113.7" }, body: JSON.stringify(body) });
const routes: [string, number, () => Promise<Response>][] = [
  ["bingo unggah", 60, async () => (await import("./bingo/foto/unggah/route")).POST(request({ cellId: ID, size }))],
  ["bingo kirim", 60, async () => (await import("./bingo/foto/kirim/route")).POST(request({ cellId: ID, size, key, token: TOKEN }))],
  ["wahana unggah", 60, async () => (await import("./wahana/[id]/foto/unggah/route")).POST(request({ size }), { params: Promise.resolve({ id: ID }) })],
  ["wahana lain unggah", 60, async () => (await import("./foto-bebas/[tempat]/unggah/route")).POST(request({ name: "Kora Kora", size }), { params: Promise.resolve({ tempat: "bns" }) })],
  ["kelompok unggah", 30, async () => (await import("./kelompok/foto/unggah/route")).POST(request({ size }))],
];

beforeEach(() => { state.used.clear(); vi.stubEnv("VERCEL", "1"); vi.stubEnv("RATE_LIMIT_SECRET", "r".repeat(40)); });

it.each(routes)("%s: 100 people on one Wi-Fi all get through, one person over the limit is stopped", async (_name, limit, post) => {
  for (let person = 1; person <= 100; person++) { state.viewer = `orang-${person}`; expect((await post()).status).toBe(200); }
  state.viewer = "orang-1";
  for (let more = 2; more <= limit; more++) expect((await post()).status).toBe(200);
  expect((await post()).status).toBe(429);
});
