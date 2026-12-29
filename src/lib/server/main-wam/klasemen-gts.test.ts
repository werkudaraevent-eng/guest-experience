import { beforeEach, describe, expect, it, vi } from "vitest";
import { teamAverage } from "@/lib/main-wam/klasemen";
import { callsOf, fake, newRequest, type Query } from "./fake-db.test-helper";

/*
 * Guess the Spot in the Klasemen: a kelompok gets the average of all its members (owner, 26 Dec 2026),
 * also those who did not play. Made-up kelompok only.
 */

vi.mock("server-only", () => ({}));
vi.mock("react", async original => (await import("./fake-db.test-helper")).reactMock(original as () => Promise<typeof import("react")>));
vi.mock("../supabase/admin", async () => (await import("./fake-db.test-helper")).supabaseMock());
vi.mock("./demo", () => ({ demoOn: async () => false }));
const group = (id: string, number: number, size: number) => ({ id, number, name: id, sort: number, members: Array.from({ length: size }, (_, i) => ({ employeeId: `${id}-${i}`, coordinator: i === 0 })) });
const GROUPS = [group("sepuluh", 1, 10), group("sembilan", 2, 9), group("sebagian", 3, 10), group("kosong", 4, 9)];
vi.mock("./read", () => ({ listGroupsReal: async () => ({ data: GROUPS, migrated: true }) }));
vi.mock("./misi/read", () => ({ allMissions: async () => ({ data: [] }) }));
vi.mock("./people", () => ({ mainWamPeople: async () => new Map() }));

const { groupStandings, liveStandings } = await import("./klasemen");
/** The first `players` members each finish two levels: 110 + 90 = 200 points. */
const attempts = (id: string, players: number) => Array.from({ length: players }, () => [{ group_id: id, points: 110 }, { group_id: id, points: 90 }]).flat();
/** As PostgREST: at most 1,000 rows an answer. */
const capped = <T,>(q: Query, all: T[]) => { const [from, to] = (callsOf(q, "range")[0] ?? [0, 999]) as [number, number]; return { data: all.slice(from, Math.min(to + 1, from + 1000)) }; };
let extra: ReturnType<typeof attempts> = [];
let votes: Record<string, unknown>[] = [];
let adjustments: { group_id: string; source: string; points: number }[] = [];

beforeEach(() => {
  adjustments = [];
  extra = [];
  votes = [];
  newRequest();
  fake.answer = q => {
    if (q.table === "mw_gts_attempts") return capped(q, [...extra, ...attempts("sepuluh", 10), ...attempts("sembilan", 9), ...attempts("sebagian", 3)]);
    if (q.table === "mw_karaoke_votes") return capped(q, votes);
    if (q.table === "mw_group_point_adjustments") return { data: adjustments };
    return { data: [] };
  };
});
const gts = async () => Object.fromEntries((await groupStandings()).map(item => [item.id, item.scores.gts]));

describe("Guess the Spot points in the Klasemen", () => {
  it("weighs 9 and 10 people the same, and counts a member who did not play as 0", async () => {
    expect(await gts()).toEqual({ sepuluh: 200, sembilan: 200, sebagian: 60, kosong: 0 });
  });

  it("adds the panitia's adjustment after the average", async () => {
    adjustments = [{ group_id: "sembilan", source: "gts", points: 50 }];
    expect(await gts()).toMatchObject({ sembilan: 250, sepuluh: 200 });
  });

  it("loses nothing past 1,000 attempts", async () => {
    extra = attempts("kosong", 540);
    expect(await gts()).toEqual({ sepuluh: 200, sembilan: 200, sebagian: 60, kosong: (540 * 200) / 9 });
  });

  it("loses no Karaoke score past 1,000 votes", async () => {
    const vote = (team: string) => ({ battle_id: `tampil-${team}`, team_group_id: team, is_bod: false, vocal: 80, stage: 80, teamwork: 80 });
    votes = [...Array.from({ length: 1000 }, () => vote("sepuluh")), vote("sembilan")];
    const scores = Object.fromEntries((await liveStandings()).map(item => [item.id, item.scores.karaoke]));
    expect(scores.sembilan).toBeGreaterThan(0);
    expect(scores.sembilan).toBe(scores.sepuluh);
  });

  it("rounds, and gives 0 to a kelompok without members", () => {
    expect(teamAverage(1000, 9)).toBe(111);
    expect(teamAverage(100, 0)).toBe(0);
  });
});

describe("the count shared by everyone (shared-read.ts)", () => {
  const soon = () => newRequest(undefined, { soon: true });

  it("counts once for the phones that open within a few seconds, and Admin always counts again", async () => {
    await gts();
    extra = attempts("kosong", 9);
    soon();
    expect((await gts()).kosong).toBe(0);
    expect((await liveStandings()).find(item => item.id === "kosong")?.scores.gts).toBe(200);
    newRequest();
    expect((await gts()).kosong).toBe(200);
  });

  it("does not hand a failed read, counted as 0, to the next phone", async () => {
    const answer = fake.answer;
    fake.answer = q => q.table === "mw_group_point_adjustments" ? { data: null, error: { message: "timeout" } } : answer(q);
    adjustments = [{ group_id: "kosong", source: "gts", points: 50 }];
    expect((await gts()).kosong).toBe(0);
    fake.answer = answer;
    soon();
    expect((await gts()).kosong).toBe(50);
  });

  it("still counts once while a table waits for its migration", async () => {
    const answer = fake.answer;
    fake.answer = q => q.table === "mw_free_photos" ? { data: null, error: { code: "42P01", message: "relation does not exist" } } : answer(q);
    await gts();
    soon();
    await gts();
    expect(fake.queries.filter(q => q.table === "mw_free_photos")).toEqual([]);
  });
});
