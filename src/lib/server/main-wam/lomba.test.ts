import { beforeEach, describe, expect, it, vi } from "vitest";
import { boutSchema, type BoutInput } from "@/lib/main-wam/nilai";
import { callsOf, fake, newRequest } from "./fake-db.test-helper";

/* The matches of Gelanggang Nusantara: what a phone at the court may save, and what everyone gets. Made-up kelompok. */

vi.mock("server-only", () => ({}));
vi.mock("react", async original => (await import("./fake-db.test-helper")).reactMock(original as () => Promise<typeof import("react")>));
vi.mock("../supabase/admin", async () => (await import("./fake-db.test-helper")).supabaseMock());
const [A, B, C, D, E, F] = Array.from({ length: 6 }, (_, at) => `00000000-0000-4000-8000-00000000000${at + 1}`);
vi.mock("./read", () => ({ listGroupsReal: async () => ({ data: [A, B, C, D, E, F].map((id, at) => ({ id, number: at + 1, name: `Tim ${at + 1}` })) }), allSessionsReal: async () => ({ data: [] }) }));
const lock = vi.hoisted(() => ({ on: false }));
vi.mock("./kunci-skor", () => ({ awardState: async () => ({ lock: lock.on ? {} : null }) }));

const { olympicsBoard, olympicsForAll, saveBout, saveOlympicsResult, savePools } = await import("./nilai");

const rows = new Map<string, unknown>();
/** Runs once, between what a save reads and what it writes: another phone at the same moment. */
let between: (() => void) | null = null;
beforeEach(() => {
  rows.clear(); lock.on = false; between = null; newRequest(false);
  fake.answer = query => {
    if (query.table !== "pw_settings") return { data: [] };
    const [insert] = callsOf(query, "insert"), [update] = callsOf(query, "update"), [upsert] = callsOf(query, "upsert");
    const eq = Object.fromEntries(callsOf(query, "eq") as [string, string][]);
    if (insert || update) { between?.(); between = null; }
    if (upsert) { const { key, value } = upsert[0] as { key: string; value: unknown }; rows.set(key, value); return { data: null }; }
    if (insert) { const { key, value } = insert[0] as { key: string; value: unknown }; if (rows.has(key)) return { error: { code: "23505" } }; rows.set(key, value); return { data: null }; }
    if (update) { if (String((rows.get(eq.key) as { rev: number }).rev) !== eq["value->>rev"]) return { data: [] }; rows.set(eq.key, (update[0] as { value: unknown }).value); return { data: [{ key: eq.key }] }; }
    return { data: [...rows].filter(([key]) => !eq.key || key === eq.key).map(([key, value]) => ({ key, value })) };
  };
});

const me = { viewer: { id: "intern" } } as unknown as Parameters<typeof saveBout>[0];
const NOW = new Date("2027-01-07T06:10:00+07:00");
const draw = (sportId = "badminton") => savePools(me, { sportId, pools: [[A, B, C], [D, E, F]] }, NOW);
const save = (input: Partial<BoutInput>) => saveBout(me, { sportId: "badminton", slot: "a1", rev: 0, device: "hp-lapangan-1", teams: [A, B], marks: [0, 0], elapsed: 0, running: true, done: false, ...input }, NOW);

describe("a match kept at the court", () => {
  it("needs the draw first, which stands once a match has begun", async () => {
    await expect(save({})).rejects.toMatchObject({ status: 409 });
    await draw();
    expect(await save({})).toEqual({ rev: 1, teams: [A, B], marks: [0, 0], elapsed: 0, at: NOW.getTime(), done: false });
    await expect(draw()).rejects.toMatchObject({ status: 409 });
    await save({ rev: 1, teams: [], marks: [], running: false });
    await draw();
  });

  it("goes on from the save it knows; another phone's is not overwritten, its own lost answer is", async () => {
    await draw();
    await save({ marks: [1, 0] });
    await save({ rev: 1, marks: [2, 0] });
    await expect(save({ rev: 1, marks: [1, 1], device: "hp-lapangan-2" })).rejects.toMatchObject({ status: 409 });
    expect((await save({ rev: 1, marks: [3, 0] })).rev).toBe(3);
    await save({ rev: 3, marks: [3, 1], device: "hp-lapangan-2" });
    await expect(save({ rev: 3, marks: [4, 0] })).rejects.toMatchObject({ status: 409 });
    expect((await olympicsBoard()).sports[0].play?.bouts.a1?.marks).toEqual([3, 1]);
  });

  it("takes only who won, without points, and counts it", async () => {
    await draw();
    const won = { marks: [null, null], order: [B, A], running: false, done: true };
    expect(await save(won)).toMatchObject({ rev: 1, order: [B, A], done: true });
    expect((await olympicsForAll()).sports[0].play?.bouts.a1).toMatchObject({ order: [B, A] });
    await expect(save({ ...won, rev: 1, order: [B] })).rejects.toMatchObject({ status: 422 });
    // Points later take its place.
    expect(await save({ rev: 1, marks: [9, 15], running: false, done: true })).not.toHaveProperty("order");
    expect(boutSchema.safeParse({ sportId: "badminton", slot: "a1", rev: 0, device: "hp-lapangan-1", teams: [A, B], elapsed: 0, ...won, order: [C, A] }).success).toBe(false);
    expect(boutSchema.safeParse({ sportId: "badminton", slot: "a1", rev: 0, device: "hp-lapangan-1", teams: [A, B], elapsed: 0, ...won, marks: [1, 2] }).success).toBe(false);
  });

  it("lets only one of two saves at the same moment through", async () => {
    await draw();
    between = () => rows.set("mwo_laga_badminton_a1", { rev: 1 });
    await expect(save({})).rejects.toMatchObject({ status: 409 });
    rows.delete("mwo_laga_badminton_a1");
    await save({});
    between = () => rows.set("mwo_laga_badminton_a1", { rev: 2 });
    await expect(save({ rev: 1, marks: [5, 0] })).rejects.toMatchObject({ status: 409 });
  });

  it("refuses the wrong teams, a draw at the end, an unknown match and any save while the scores are locked", async () => {
    await draw();
    await expect(save({ teams: [A, D] })).rejects.toMatchObject({ status: 409 });
    await expect(save({ marks: [7, 7], running: false, done: true })).rejects.toMatchObject({ status: 422 });
    await expect(save({ marks: [100, 7] })).rejects.toMatchObject({ status: 422 });
    await expect(save({ slot: "r" })).rejects.toMatchObject({ status: 404 });
    await expect(save({ sportId: "voli" })).rejects.toMatchObject({ status: 404 });
    lock.on = true;
    await expect(save({})).rejects.toMatchObject({ status: 409 });
    expect(rows.has("mwo_laga_badminton_a1")).toBe(false);
  });

  it("has one race in renang for every kelompok, without a draw", async () => {
    const all = [A, B, C, D, E, F], race = { sportId: "renang", slot: "r" as const, teams: all, running: false, done: true };
    await expect(draw("renang")).rejects.toMatchObject({ status: 409 });
    await expect(save({ ...race, teams: [A, B, C], marks: [1, 2, 3] })).rejects.toMatchObject({ status: 409 });
    await save({ ...race, marks: [41_000, 39_500, null, 40_000, 45_000, 38_000] });
    const winners = async () => (await olympicsForAll()).sports.find(sport => sport.id === "renang")!.winners.map(group => group?.number ?? null);
    expect(await winners()).toEqual([6, 2, 4]);
    await save({ ...race, rev: 1, marks: all.map(() => null), order: [C, A, E] });
    expect(await winners()).toEqual([3, 1, 5]);
    expect(boutSchema.safeParse({ ...race, rev: 0, device: "hp-lapangan-1", elapsed: 0, marks: all.map(() => null), order: [C, A, E] }).success).toBe(true);
  });

  it("gives the juara, which everyone sees at once, and which a corrected score still changes", async () => {
    await draw();
    const over = { running: false, done: true };
    await save({ slot: "f", teams: [A, D], marks: [15, 9], ...over });
    await save({ slot: "p3", teams: [B, E], marks: [3, 15], ...over });
    const winners = async () => (await olympicsForAll()).sports[0].winners.map(group => group?.number ?? null);
    expect(await winners()).toEqual([1, 4, 5]);
    // Saved by hand without a change: still the count of the matches.
    await saveOlympicsResult(me, { sportId: "badminton", winners: [A, D, E] }, NOW);
    await save({ slot: "f", rev: 1, teams: [A, D], marks: [14, 15], ...over });
    expect(await winners()).toEqual([4, 1, 5]);
    await saveOlympicsResult(me, { sportId: "badminton", winners: [C, D, E] }, NOW);
    expect(await winners()).toEqual([3, 4, 5]);
    expect(JSON.stringify(await olympicsForAll())).not.toMatch(/hp-lapangan|intern/);
  });

  it("is one read for all the phones that follow it", async () => {
    await draw();
    newRequest(false);
    await Promise.all(Array.from({ length: 20 }, () => olympicsForAll()));
    expect(fake.queries.length).toBe(1);
  });
});
