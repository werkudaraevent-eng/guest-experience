import { beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_POINT_RULES } from "@/lib/main-wam/poin";

/*
 * Points for reactions and comments (migration 202612270020), without a database: before the migration the older rules
 * still read and save and nothing is promised for a reaction; after it, saving works everyone's points out again.
 * What a reaction earns is the database's own (tests/backend/main-wam-poin-interaksi-check.sql).
 */

vi.mock("server-only", () => ({}));
const state = vi.hoisted(() => ({ ready: true, instan: true, fair: true, today: [] as { points: number }[], since: "", entries: [] as Record<string, unknown>[], refreshFails: false, saved: [] as Record<string, unknown>[], refreshed: [] as unknown[] }));
const missing = { code: "42703", message: "column mw_point_rules.reaction_points does not exist" };
const OLD = { momen_points: 25, momen_cooldown_min: 60, gratitude_min: 10, gratitude_max: 50, karbon_points: 30 };
vi.mock("react", async original => ({ ...(await original<typeof import("react")>()), cache: <T,>(read: T) => read }));
vi.mock("../supabase/admin", () => ({
  createPrivilegedClient: () => ({
    from: (table: string) => table === "mw_point_entries" ? {
      select: () => ({ eq: () => ({ eq: () => ({ gte: async (_column: string, since: string) => { state.since = since; return { data: state.today, error: null }; } }) }) }),
      insert: async (row: Record<string, unknown>) => { state.entries.push(row); return { error: null }; },
    } : ({
      select: (columns: string) => ({ eq: () => ({ maybeSingle: async () => {
        if (columns.includes("momen_people_points")) return state.ready && state.instan && state.fair ? { data: { ...OLD, reaction_points: 3, comment_points: 6, interaction_daily_max: 24, instan_points: 4, instan_daily_max: 10, momen_people_points: 40, momen_doubt_points: 7, interaction_half_until: 50 }, error: null } : { data: null, error: missing };
        if (columns.includes("instan_points") && !(state.ready && state.instan)) return { data: null, error: missing };
        if (columns.includes("instan_points")) return { data: { ...OLD, reaction_points: 3, comment_points: 6, interaction_daily_max: 24, instan_points: 4, instan_daily_max: 10 }, error: null };
        if (!columns.includes("reaction_points")) return { data: OLD, error: null };
        return state.ready ? { data: { ...OLD, reaction_points: 3, comment_points: 6, interaction_daily_max: 24 }, error: null } : { data: null, error: missing };
      } }) }),
      upsert: async (row: Record<string, unknown>) => {
        if ((!state.ready && "reaction_points" in row) || (!state.instan && "instan_points" in row) || (!state.fair && "momen_people_points" in row)) return { error: missing };
        state.saved.push(row);
        return { error: null };
      },
    }),
    rpc: async (_name: string, args: { p_person: unknown }) => {
      state.refreshed.push(args.p_person);
      return { error: state.refreshFails ? { code: "XX000", message: "gagal" } : null };
    },
  }),
}));

const { awardInstan, readPointRules, savePointRules } = await import("./poin");
const rules = { ...DEFAULT_POINT_RULES, reactionPoints: 1 };

beforeEach(() => { state.ready = true; state.instan = true; state.fair = true; state.today = []; state.entries = []; state.refreshFails = false; state.saved = []; state.refreshed = []; });

describe("after the migration", () => {
  it("reads the numbers Admin set", async () => {
    expect(await readPointRules()).toMatchObject({ interaction: true, rules: { momenPoints: 25, reactionPoints: 3, commentPoints: 6, interactionDailyMax: 24 } });
  });

  it("works everyone's points out again when the numbers change", async () => {
    expect(await savePointRules(rules)).toEqual({ rules, migrated: true, interaction: true, instan: true, fair: true });
    expect(state.saved[0]).toMatchObject({ reaction_points: 1, comment_points: 5, interaction_daily_max: 30, momen_people_points: 30, momen_doubt_points: 5, interaction_half_until: 90 });
    expect(state.refreshed).toEqual([null]);
  });

  it("says so when they could not be worked out again", async () => {
    state.refreshFails = true;
    vi.spyOn(console, "error").mockImplementationOnce(() => undefined);
    await expect(savePointRules(rules)).rejects.toMatchObject({ status: 500, message: expect.stringContaining("belum dihitung ulang") });
  });
});

describe("points for an Instan (migration 202612280030)", () => {
  const award = () => awardInstan("sari", "foto-1", new Date("2027-01-05T18:30:00Z"));

  it("gives the numbers Admin set, up to the day's cap in WIB", async () => {
    await award();
    expect(state.entries).toEqual([expect.objectContaining({ employee_id: "sari", kind: "instan", ref: "foto-1", points: 4 })]);
    // 01.30 WIB on 6 January: the day began at 17.00 UTC.
    expect(state.since).toBe("2027-01-05T17:00:00.000Z");
    state.today = [{ points: 4 }, { points: 4 }];
    await award();
    expect(state.entries[1]).toMatchObject({ points: 2 });
    state.today.push({ points: 2 });
    await award();
    expect(state.entries).toHaveLength(2);
  });

  it("gives and promises nothing before it, and leaves the other numbers as they are", async () => {
    state.instan = false;
    await award();
    expect(state.entries).toEqual([]);
    expect(await readPointRules()).toMatchObject({ interaction: true, instan: false, rules: { reactionPoints: 3, instanPoints: 0, instanDailyMax: 0 } });
    expect(await savePointRules(rules)).toMatchObject({ interaction: true, instan: false, rules: { reactionPoints: 1, instanPoints: 0 } });
    expect(state.saved[0]).not.toHaveProperty("instan_points");
  });
});

describe("before migration 202612310030", () => {
  it("keeps the other numbers and promises no more for a face, no less for a doubt, and the old cap of a day", async () => {
    expect(await readPointRules()).toMatchObject({ fair: true, rules: { momenPeoplePoints: 40, momenDoubtPoints: 7, interactionHalfUntil: 50 } });
    state.fair = false;
    expect(await readPointRules()).toMatchObject({ fair: false, instan: true, rules: { momenPoints: 25, momenPeoplePoints: 25, momenDoubtPoints: 25, interactionHalfUntil: 0, instanPoints: 4 } });
    expect(await savePointRules(rules)).toMatchObject({ fair: false, instan: true, rules: { momenPeoplePoints: 20 } });
    expect(state.saved[0]).not.toHaveProperty("momen_people_points");
  });
});

describe("before the migration", () => {
  beforeEach(() => { state.ready = false; });

  it("keeps the older rules as Admin set them and promises nothing for a reaction or a comment", async () => {
    expect(await readPointRules()).toMatchObject({ migrated: true, interaction: false, rules: { momenPoints: 25, reactionPoints: 0, commentPoints: 0, interactionDailyMax: 0 } });
  });

  it("still saves the older rules", async () => {
    expect(await savePointRules(rules)).toMatchObject({ migrated: true, interaction: false, rules: { momenPoints: 20, reactionPoints: 0 } });
    expect(state.saved).toHaveLength(1);
    expect(state.saved[0]).not.toHaveProperty("reaction_points");
    expect(state.refreshed).toEqual([]);
  });
});
