import { beforeEach, describe, expect, it, vi } from "vitest";
import { standingTotal } from "@/lib/main-wam/klasemen";
import { callsOf, fake, newRequest } from "./fake-db.test-helper";

/*
 * The Klasemen is fair to a kelompok of 9 and of 10 (owner, 26 Dec 2026): what members earn alone counts as the
 * average of all members, what the kelompok does together counts once and in full. Made-up kelompok only.
 */

vi.mock("server-only", () => ({}));
vi.mock("react", async original => (await import("./fake-db.test-helper")).reactMock(original as () => Promise<typeof import("react")>));
vi.mock("../supabase/admin", async () => (await import("./fake-db.test-helper")).supabaseMock());
vi.mock("./demo", () => ({ demoOn: async () => false }));
const group = (id: string, number: number, size: number) => ({ id, number, name: id, sort: number, members: Array.from({ length: size }, (_, i) => ({ employeeId: `${id}-${i}`, coordinator: i === 0 })) });
const GROUPS = [group("sepuluh", 1, 10), group("sembilan", 2, 9)];
vi.mock("./read", () => ({ listGroupsReal: async () => ({ data: GROUPS, migrated: true }) }));
vi.mock("./misi/read", () => ({ allMissions: async () => ({ data: [{ id: "bersama", scope: "kelompok" }, { id: "sendiri", scope: "mandiri" }] }) }));
vi.mock("./people", () => ({ mainWamPeople: async () => new Map() }));

const { groupStandings } = await import("./klasemen");
type Entry = { employee_id: string; points: number; kind: string; mission_id: string | null };
/** Everyone does the same: `posts` Momen of 20, one gratitude bonus of 30, 12 for reactions and comments, 5 for an Instan, Jejak karbon 30 and a Misi mandiri of 50. */
const everyone = (posts: number): Entry[] => GROUPS.flatMap(item => item.members.flatMap(({ employeeId: employee_id }) => [
  ...Array.from({ length: posts }, () => ({ employee_id, points: 20, kind: "momen", mission_id: null })),
  { employee_id, points: 30, kind: "gratitude", mission_id: null },
  { employee_id, points: 12, kind: "interaksi", mission_id: null },
  { employee_id, points: 5, kind: "instan", mission_id: null },
  { employee_id, points: 30, kind: "karbon", mission_id: null },
  { employee_id, points: 50, kind: "misi", mission_id: "sendiri" },
]));
let entries: Entry[] = [];

beforeEach(() => {
  newRequest();
  fake.answer = q => {
    if (q.table !== "mw_point_entries") return { data: [] };
    // As PostgREST: at most 1,000 rows an answer.
    const [from, to] = (callsOf(q, "range")[0] ?? [0, 999]) as [number, number];
    return { data: entries.slice(from, Math.min(to + 1, from + 1000)) };
  };
});
const standings = async () => Object.fromEntries((await groupStandings()).map(item => [item.id, item]));

describe("a kelompok of 9 and of 10 in the Klasemen", () => {
  it("get the same points when every member does the same", async () => {
    entries = everyone(3);
    const { sepuluh, sembilan } = await standings();
    expect(sepuluh.scores).toMatchObject({ misi: 50, momen: 107, karbon: 30 });
    expect(sembilan.scores).toEqual(sepuluh.scores);
  });

  it("count a member who did nothing as 0, and a Misi kelompok once and in full", async () => {
    entries = [
      { employee_id: "sepuluh-0", points: 50, kind: "misi", mission_id: "sendiri" },
      { employee_id: "sembilan-0", points: 100, kind: "misi", mission_id: "bersama" },
      { employee_id: "sembilan-1", points: 100, kind: "misi", mission_id: "bersama" },
    ];
    const { sepuluh, sembilan } = await standings();
    expect([sepuluh.scores.misi, sembilan.scores.misi]).toEqual([5, 100]);
  });

  it("lose nothing past 1,000 rows of points", async () => {
    entries = everyone(100);
    expect(entries.length).toBeGreaterThan(1900);
    const { sepuluh, sembilan } = await standings();
    expect(sepuluh.scores.momen).toBe(100 * 20 + 30 + 12 + 5);
    expect(standingTotal(sembilan)).toBe(standingTotal(sepuluh));
  });
});
