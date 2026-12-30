import { beforeEach, describe, expect, it, vi } from "vitest";
import { standingTotal } from "@/lib/main-wam/klasemen";
import { fake, newRequest } from "./fake-db.test-helper";

/*
 * Night Bingo in the Klasemen: squares plus the bonus of lines (100) and the full board (500), the same total the
 * kelompok reads on its board (owner, 26 Dec 2026). Made-up kelompok only.
 */

vi.mock("server-only", () => ({}));
vi.mock("react", async original => (await import("./fake-db.test-helper")).reactMock(original as () => Promise<typeof import("react")>));
vi.mock("../supabase/admin", async () => (await import("./fake-db.test-helper")).supabaseMock());
vi.mock("./demo", () => ({ demoOn: async () => false }));
const GROUPS = ["penuh", "garis", "kotak", "kosong"].map((id, i) => ({ id, number: i + 1, name: id, sort: i, members: [{ employeeId: `${id}-0`, coordinator: true }] }));
vi.mock("./read", () => ({ listGroupsReal: async () => ({ data: GROUPS, migrated: true }) }));
vi.mock("./misi/read", () => ({ allMissions: async () => ({ data: [] }) }));
vi.mock("./people", () => ({ mainWamPeople: async () => new Map() }));

const votes = vi.hoisted(() => ({ points: new Map<string, number>() }));
vi.mock("./vote", () => ({ voteStandings: async () => votes.points }));

const { groupStandings, practiceStandings } = await import("./klasemen");
const cells = Array.from({ length: 16 }, (_, i) => ({ id: `c${i}`, row_idx: Math.floor(i / 4), col_idx: i % 4, points: 100 }));
const sah = (group: string, squares: number[]) => squares.map(i => ({ group_id: group, cell_id: `c${i}` }));
let practices: { game: string; started_at: string; ends_at: string }[] = [];
let adjustments: { group_id: string; source: string; points: number }[] = [];

beforeEach(() => {
  adjustments = [];
  practices = [];
  newRequest();
  fake.answer = q => {
    if (q.table === "mw_bingo_cells") return { data: cells };
    if (q.table === "mw_bingo_submissions") return { data: [...sah("penuh", cells.map((_, i) => i)), ...sah("garis", [0, 1, 2, 3, 3]), ...sah("kotak", [0, 1, 2])] };
    if (q.table === "mw_latihan") return { data: practices };
    if (q.table === "mw_group_point_adjustments") return { data: adjustments };
    return { data: [] };
  };
});
const bingo = async () => Object.fromEntries((await groupStandings()).map(item => [item.id, item.scores.bingo]));

describe("Night Bingo points in the Klasemen", () => {
  it("adds 100 a line and 500 for the full board, and counts a square with two sah photos once", async () => {
    expect(await bingo()).toEqual({ penuh: 1600 + 10 * 100 + 500, garis: 400 + 100, kotak: 300, kosong: 0 });
  });

  it("adds rides outside the list to their own game: 50 each, once a ride, at most five a place", async () => {
    const boardOnly = fake.answer;
    const ride = (group_id: string, venue: string, ride_key: string) => ({ group_id, venue, ride_key });
    fake.answer = q => (q.table === "mw_free_photos" ? { data: [ride("kotak", "bns", "a"), ride("kotak", "bns", "a"), ride("kotak", "bns", "b"), ..."abcdef".split("").map(key => ride("garis", "jtp1", key))] } : boardOnly(q));
    const scores = Object.fromEntries((await groupStandings()).map(item => [item.id, item.scores]));
    expect([scores.kotak.bingo, scores.kotak.wahana, scores.garis.bingo, scores.garis.wahana]).toEqual([300 + 100, 0, 500, 250]);
  });

  it("counts nothing of a practice, except for its own recap", async () => {
    // Over but not wiped yet: still nobody's points.
    practices = [{ game: "night-bingo", started_at: "2020-01-01T00:00:00Z", ends_at: "2020-01-01T01:00:00Z" }];
    adjustments = [{ group_id: "garis", source: "bingo", points: 30 }];
    expect(await bingo()).toEqual({ penuh: 0, garis: 30, kotak: 0, kosong: 0 });
    expect((await practiceStandings()).find(item => item.id === "kotak")!.scores.bingo).toBe(300);
  });

  it("adds the panitia's adjustment on top", async () => {
    adjustments = [{ group_id: "garis", source: "bingo", points: -50 }];
    expect(await bingo()).toMatchObject({ garis: 450 });
  });
});

it("adds a judged vote's points as their own row and to the total", async () => {
  votes.points = new Map([["kotak", 640]]);
  const kotak = (await groupStandings()).find(item => item.id === "kotak")!;
  expect(kotak.scores).toMatchObject({ bingo: 300, vote: 640 });
  expect(standingTotal(kotak)).toBe(940);
  votes.points = new Map();
});
