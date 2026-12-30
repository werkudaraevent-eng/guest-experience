import { beforeEach, describe, expect, it, vi } from "vitest";
import { callsOf, fake, newRequest } from "./fake-db.test-helper";

/* Points given by hand, from the save to the Klasemen: once each, never next to the count they replace. Made-up kelompok. */

vi.mock("server-only", () => ({}));
vi.mock("react", async original => (await import("./fake-db.test-helper")).reactMock(original as () => Promise<typeof import("react")>));
vi.mock("../supabase/admin", async () => (await import("./fake-db.test-helper")).supabaseMock());
vi.mock("./demo", () => ({ demoOn: async () => false }));
const [A, B, C] = ["1", "2", "3"].map(n => `00000000-0000-4000-8000-00000000000${n}`);
const GROUPS = [A, B, C].map((id, i) => ({ id, number: i + 1, name: `Tim ${i + 1}`, sort: i, members: [{ employeeId: `p${i}`, coordinator: true }] }));
vi.mock("./read", () => ({ listGroupsReal: async () => ({ data: GROUPS, migrated: true }), allSessionsReal: async () => ({ data: [{ title: "Contoh Workshop" }], migrated: true }) }));
vi.mock("./misi/read", () => ({ allMissions: async () => ({ data: [] }) }));
vi.mock("./people", () => ({ mainWamPeople: async () => new Map() }));
const lock = vi.hoisted(() => ({ on: false }));
vi.mock("./kunci-skor", () => ({ awardState: async () => ({ migrated: true, lock: lock.on ? { snapshot: { groups: [] } } : null }) }));

const { liveStandings } = await import("./klasemen");
const { manualBoard, olympicsBoard, olympicsForAll, saveManual, saveOlympicsResult, saveOlympicsSetup } = await import("./nilai");

type Typed = { id: string; group_id: string; source: string; points: number; reason: string };
const settings = new Map<string, unknown>();
let typed = new Map<string, Typed>();
const juror = { session_id: "v", option_id: "o1", voter_id: "j", score: 5, is_bod: false, marks: null };
beforeEach(() => {
  settings.clear();
  typed = new Map();
  lock.on = false;
  newRequest(false);
  fake.answer = q => {
    const [upsert] = callsOf(q, "upsert");
    if (q.table === "pw_settings") {
      if (upsert) { const { key, value } = upsert[0] as { key: string; value: unknown }; settings.set(key, value); return { data: null }; }
      return { data: [...settings].map(([key, value]) => ({ key, value })) };
    }
    if (q.table === "mw_group_point_adjustments") {
      if (upsert) { for (const row of upsert[0] as Typed[]) typed.set(row.id, row); return { data: null }; }
      if (callsOf(q, "delete").length) { const [, reason] = callsOf(q, "eq")[0]; typed = new Map([...typed].filter(([, row]) => row.reason !== reason)); return { data: null }; }
      const [only] = callsOf(q, "in");
      return { data: [...typed.values()].filter(row => !only || (only[1] as string[]).includes(row.reason)) };
    }
    if (q.table === "mw_vote_sessions") return { data: [{ id: "v", title: "Contoh Workshop", status: "selesai", duration_min: 10, settings: { standings: true, coe: true } }] };
    if (q.table === "mw_vote_options") return { data: [{ id: "o1", session_id: "v", label: "Tim 1", sort: 0 }] };
    if (q.table === "mw_vote_ballots") return { data: [juror] };
    return { data: [] };
  };
});

const me = { viewer: { id: "panitia" } } as unknown as Parameters<typeof saveManual>[0];
const NOW = new Date("2027-01-07T07:00:00+07:00");
const points = async (key: "olympics" | "vote" | "adjustment") => (await liveStandings()).map(group => group.scores[key]);
const fill = async (...winners: [string | null, string | null, string | null][]) => { for (const [i, sportId] of ["renang", "basket", "badminton"].entries()) if (winners[i]) await saveOlympicsResult(me, { sportId, winners: winners[i] }, NOW); };

describe("Gelanggang Nusantara in the Klasemen", () => {
  it("counts once every sport is filled in, and follows a corrected juara", async () => {
    await fill([A, B, C], [A, B, C]);
    expect(await points("olympics")).toEqual([0, 0, 0]);
    await fill([A, B, C], [A, B, C], [A, B, C]);
    expect(await points("olympics")).toEqual([300, 200, 100]);
    await fill([C, B, A], [C, B, A], [C, B, A]);
    expect(await points("olympics")).toEqual([100, 200, 300]);
    expect(await points("adjustment")).toEqual([0, 0, 0]);
  });

  it("shows everyone each sport as soon as it is saved, with its medals and no Klasemen points", async () => {
    await fill([A, B, C]);
    const { now, ...results } = await olympicsForAll();
    expect(now).toBeGreaterThan(0);
    expect(results.table.map(row => [row.name, row.won, row.total])).toEqual([["Tim 1", [1, 0, 0], 3], ["Tim 2", [0, 1, 0], 2], ["Tim 3", [0, 0, 1], 1]]);
    expect(JSON.stringify(results)).not.toMatch(/points|300/);
    expect(results.sports.map(sport => [sport.id, sport.winners.map(won => won?.name ?? null)])).toEqual([
      ["badminton", [null, null, null]], ["basket", [null, null, null]], ["renang", ["Tim 1", "Tim 2", "Tim 3"]],
    ]);
    expect(await points("olympics")).toEqual([0, 0, 0]);
  });

  it("follows new points and a removed sport", async () => {
    await fill([A, B, C], [A, B, C]);
    const { sports } = await olympicsBoard();
    await saveOlympicsSetup({ points: [500, 300, 150], sports: sports.slice(1).map(({ id, name }) => ({ id, name })) }, NOW);
    expect(await points("olympics")).toEqual([500, 300, 150]);
    await expect(saveOlympicsResult(me, { sportId: "badminton", winners: [A, B, C] }, NOW)).rejects.toMatchObject({ status: 404 });
  });

  it("typed points stand in for the count, saved twice or not, and taking them away brings it back", async () => {
    await fill([A, B, C], [A, B, C], [A, B, C]);
    for (let i = 0; i < 2; i++) await saveManual(me, { key: "olympics", values: { [A]: 10, [B]: 0, [C]: 250 } }, NOW);
    expect(await points("olympics")).toEqual([10, 0, 250]);
    expect(await points("adjustment")).toEqual([0, 0, 0]);
    expect((await olympicsBoard()).manual).toBe(true);
    await saveManual(me, { key: "olympics", values: {} }, NOW);
    expect(await points("olympics")).toEqual([300, 200, 100]);
  });
});

describe("the Workshop's points", () => {
  it("come from the jury, or from what was typed, never both", async () => {
    expect(await points("vote")).toEqual([1000, 0, 0]);
    await saveManual(me, { key: "workshop", values: { [A]: 700, [B]: 600, [C]: 0 } }, NOW);
    expect(await points("vote")).toEqual([700, 600, 0]);
    expect(await points("olympics")).toEqual([0, 0, 0]);
    await saveManual(me, { key: "workshop", values: {} }, NOW);
    expect(await points("vote")).toEqual([1000, 0, 0]);
  });

  it("is named as in the rundown", async () => {
    expect((await manualBoard()).items.map(item => item.title)).toEqual(["Gelanggang Nusantara", "Contoh Workshop"]);
  });
});

it("refuses a kelompok left out, one that is not there, and any change while the scores are locked", async () => {
  await expect(saveManual(me, { key: "workshop", values: { [A]: 1, [B]: 2 } }, NOW)).rejects.toMatchObject({ status: 422 });
  await expect(saveOlympicsResult(me, { sportId: "renang", winners: ["00000000-0000-4000-8000-000000000009", null, null] }, NOW)).rejects.toMatchObject({ status: 404 });
  lock.on = true;
  await expect(saveManual(me, { key: "workshop", values: {} }, NOW)).rejects.toMatchObject({ status: 409 });
  await expect(fill([A, B, C])).rejects.toMatchObject({ status: 409 });
  await expect(saveOlympicsSetup({ points: [3, 2, 1], sports: [{ id: "x", name: "Lari" }] }, NOW)).rejects.toMatchObject({ status: 409 });
  expect([settings.size, typed.size]).toEqual([0, 0]);
});
