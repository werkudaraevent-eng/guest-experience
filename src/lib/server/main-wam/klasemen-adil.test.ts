import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { memberShares, scoreParts, standingTotal } from "@/lib/main-wam/klasemen";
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

const { cardStandings, detailedStandings, groupStandings } = await import("./klasemen");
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
let tables: Record<string, Record<string, unknown>[]> = {};
/** The one row of mw_award_night_state. */
let award: Record<string, unknown> | null = null;

beforeEach(() => {
  newRequest();
  tables = {}; award = null;
  fake.answer = q => {
    if (q.table === "mw_award_night_state") return { data: award };
    if (q.table !== "mw_point_entries") return { data: tables[q.table] ?? [] };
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

describe("why a total is what it is", () => {
  const mixed: Entry[] = [
    { employee_id: "sembilan-0", points: 100, kind: "misi", mission_id: "bersama" },
    { employee_id: "sembilan-0", points: 50, kind: "misi", mission_id: "sendiri" },
    { employee_id: "sembilan-1", points: 20, kind: "momen", mission_id: null },
    { employee_id: "sembilan-1", points: 5, kind: "instan", mission_id: null },
  ];
  const games = () => {
    tables = {
      mw_gts_attempts: [{ group_id: "sembilan", employee_id: "sembilan-1", points: 400 }, { group_id: "sembilan", employee_id: "pindah", points: 90 }],
      mw_group_point_adjustments: [{ group_id: "sembilan", source: "gts", points: 7 }, { group_id: "sembilan", source: "lain", points: -3 }],
    };
  };

  it("adds up to the total, with each member's own points and those of someone who left", async () => {
    entries = mixed; games();
    const nine = (await detailedStandings()).find(item => item.id === "sembilan")!;
    const parts = scoreParts(nine.scores, nine.detail!);
    expect(parts.together).toMatchObject({ misi: 100, bingo: 0 });
    expect(parts.own).toEqual([{ key: "gts", sum: 490, points: 54 }, { key: "misi", sum: 50, points: 6 }, { key: "momen", sum: 25, points: 3 }, { key: "karbon", sum: 0, points: 0 }]);
    expect(parts.adjustment).toBe(4);
    expect(100 + 54 + 6 + 3 + 4).toBe(standingTotal(nine));
    const shares = memberShares(nine.members, nine.detail!)!;
    // The Misi kelompok is the kelompok's, not the sender's.
    expect(shares.rows.slice(0, 2)).toMatchObject([{ id: "sembilan-1", points: 425, share: 425 / 9 }, { id: "sembilan-0", points: 50 }]);
    expect(shares.rows).toHaveLength(9);
    expect(shares.former).toEqual({ points: 90, share: 10 });
  });

  it("stays out of groupStandings, which other screens hand to the phone", async () => {
    entries = mixed; games();
    expect(JSON.stringify(await groupStandings())).not.toMatch(/detail|people|sums/);
  });

  it("follows the lock: the parts kept with it, and none for a lock from before", async () => {
    const { snapshotOf } = await import("@/lib/main-wam/award-night");
    entries = mixed; games();
    const before = await detailedStandings();
    award = { scores_locked_at: "2027-01-07T12:00:00Z", scores_locked_by: "Admin", screen: "kosong", scores_snapshot: JSON.parse(JSON.stringify(snapshotOf(before, []))) };
    entries = everyone(3); newRequest();
    const nine = (await detailedStandings()).find(item => item.id === "sembilan")!;
    expect(nine.detail).toEqual(before.find(item => item.id === "sembilan")!.detail);
    const old = award.scores_snapshot as { groups: { detail?: unknown }[] };
    for (const item of old.groups) delete item.detail;
    newRequest();
    const plain = (await detailedStandings()).find(item => item.id === "sembilan")!;
    expect(plain.detail).toBeUndefined();
    expect(standingTotal(plain)).toBe(standingTotal(nine));
  });
});

describe("the count on Beranda and Misi (cardStandings)", () => {
  const momenOf = (list: { id: string; scores: { momen: number } }[]) => list.find(item => item.id === "sembilan")!.scores.momen;
  afterEach(() => { vi.useRealTimers(); });

  it("may be 30 seconds old and takes the Klasemen page's count; that page still asks again after 5", async () => {
    vi.useFakeTimers({ toFake: ["Date"] }); // the made-up database answers on a real timer
    entries = everyone(0);
    const before = momenOf(await groupStandings());
    entries = everyone(3);
    vi.advanceTimersByTime(29_000); newRequest(undefined, { soon: true });
    expect(momenOf(await cardStandings())).toBe(before);
    // Only the lock is read again.
    expect(fake.queries.map(q => q.table)).toEqual(["mw_award_night_state"]);
    expect(JSON.stringify(await cardStandings())).not.toMatch(/detail|people|sums/);
    expect(momenOf(await groupStandings())).toBe(before + 60);
    newRequest(undefined, { soon: true });
    expect(momenOf(await cardStandings())).toBe(before + 60);
  });

  it("counts again once the count is 30 seconds old", async () => {
    vi.useFakeTimers({ toFake: ["Date"] }); // the made-up database answers on a real timer
    entries = everyone(0);
    const before = momenOf(await cardStandings());
    entries = everyone(3);
    vi.advanceTimersByTime(30_000); newRequest(undefined, { soon: true });
    expect(momenOf(await cardStandings())).toBe(before + 60);
  });

  it("shows locked scores at once, however fresh the count is", async () => {
    const { snapshotOf } = await import("@/lib/main-wam/award-night");
    entries = everyone(0);
    const locked = await detailedStandings();
    entries = everyone(3); newRequest();
    const open = momenOf(await cardStandings());
    award = { scores_locked_at: "2027-01-07T12:00:00Z", scores_locked_by: "Admin", screen: "kosong", scores_snapshot: JSON.parse(JSON.stringify(snapshotOf(locked, []))) };
    newRequest(undefined, { soon: true });
    expect(momenOf(await cardStandings())).toBe(open - 60);
  });
});
