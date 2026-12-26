import { beforeEach, describe, expect, it, vi } from "vitest";
import { gtsTeamPoints } from "@/lib/main-wam/gts";
import { fake, newRequest } from "./fake-db.test-helper";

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

const { groupStandings } = await import("./klasemen");
/** The first `players` members each finish two levels: 110 + 90 = 200 points. */
const attempts = (id: string, players: number) => Array.from({ length: players }, () => [{ group_id: id, points: 110 }, { group_id: id, points: 90 }]).flat();
let adjustments: { group_id: string; source: string; points: number }[] = [];

beforeEach(() => {
  adjustments = [];
  newRequest();
  fake.answer = q => {
    if (q.table === "mw_gts_attempts") return { data: [...attempts("sepuluh", 10), ...attempts("sembilan", 9), ...attempts("sebagian", 3)] };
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

  it("rounds, and gives 0 to a kelompok without members", () => {
    expect(gtsTeamPoints(1000, 9)).toBe(111);
    expect(gtsTeamPoints(100, 0)).toBe(0);
  });
});
