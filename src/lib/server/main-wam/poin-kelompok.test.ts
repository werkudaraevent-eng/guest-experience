import { beforeEach, expect, it, vi } from "vitest";
import { DEFAULT_MODULES } from "@/lib/main-wam/settings";
import { fake, newRequest } from "./fake-db.test-helper";

/* The numbers on Poin kelompok come from the tables the Klasemen counts from. */

vi.mock("server-only", () => ({}));
vi.mock("react", async original => (await import("./fake-db.test-helper")).reactMock(original as () => Promise<typeof import("react")>));
vi.mock("../supabase/admin", async () => (await import("./fake-db.test-helper")).supabaseMock());
vi.mock("./demo", () => ({ demoOn: async () => false }));
const mission = (scope: string, points: number, active = true) => ({ scope, points, active });
vi.mock("./misi/read", () => ({ allMissions: async () => ({ data: [mission("kelompok", 40), mission("kelompok", 200), mission("mandiri", 60), mission("mandiri", 900, false)] }) }));
const vote = (title: string, standings: boolean) => ({ title, status: "menunggu", opensAt: null, closesAt: null, settings: { standings } });
let votes = [vote("Dihitung", true), vote("Tidak dihitung", false)];
vi.mock("./vote", () => ({ readSessions: async () => ({ sessions: votes }) }));

const { teamPointSources } = await import("./poin-kelompok");
const modules = { ...DEFAULT_MODULES, misi: true, karbon: true };
let karaoke: Record<string, unknown> = {};
const slot = (session_id: string, spot_id: string | null) => ({ session_id, spot_id, points_fast: 80, guess_bonus: 30 });

beforeEach(() => {
  newRequest();
  karaoke = { include_standings: true, bod_weight_pct: 60 };
  fake.answer = q => {
    if (q.table === "mw_bingo_cells") return { data: Array.from({ length: 16 }, (_, i) => ({ points: i ? 100 : 75 })) };
    if (q.table === "mw_wahana_rides") return { data: [{ points: 100 }, { points: 300 }] };
    if (q.table === "mw_karaoke_state") return { data: karaoke };
    if (q.table === "mw_gts_sessions") return { data: [{ id: "s", title: "Sesi 1" }, { id: "p", title: "Sesi 2" }] };
    if (q.table === "mw_gts_slots") return { data: [slot("s", "a"), slot("s", "b"), slot("p", "x"), slot("p", "y"), slot("p", null)] };
    if (q.table === "mw_gts_spots") return { data: [{ id: "x" }, { id: "y" }] };
    return { data: [] };
  };
});

it("reads the points of each source", async () => {
  expect(await teamPointSources(modules)).toMatchObject({
    bingo: { cell: { min: 75, max: 100 }, line: 100, full: 500, max: 1575 + 1000 + 500 },
    rides: { min: 100, max: 300 },
    karaoke: { max: 1000, bodWeight: 60 },
    votes: [{ title: "Dihitung", max: 1000 }],
    missionTeam: { min: 40, max: 200 },
    missionOwn: { min: 60, max: 60 },
    // A slot without a colleague is not played; the first clue is worth 100.
    train: [{ title: "Guess the Spot", max: 220 }, { title: "Guess the Person", max: 200 }],
  });
});

it("leaves out Karaoke outside the Klasemen, and the missions and Jejak karbon while their module is off", async () => {
  karaoke = { include_standings: false, bod_weight_pct: 60 };
  expect(await teamPointSources({ ...modules, misi: false, karbon: false })).toMatchObject({ karaoke: null, missionTeam: null, missionOwn: null, karbon: 0 });
});

it("does not name the Workshop's vote while the spill is closed", async () => {
  votes = [vote("Dihitung", true), vote("Contoh Workshop", true)];
  expect((await teamPointSources(modules, { texts: {} })).votes).toEqual([{ title: "Dihitung", max: 1000 }]);
  expect((await teamPointSources(modules, undefined)).votes).toHaveLength(2);
});
