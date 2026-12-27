import { beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_POINT_RULES } from "@/lib/main-wam/poin";

/*
 * Points for reactions and comments (migration 202612270020), without a database: before the migration the older rules
 * still read and save and nothing is promised for a reaction; after it, saving works everyone's points out again.
 * What a reaction earns is the database's own (tests/backend/main-wam-poin-interaksi-check.sql).
 */

vi.mock("server-only", () => ({}));
const state = vi.hoisted(() => ({ ready: true, refreshFails: false, saved: [] as Record<string, unknown>[], refreshed: [] as unknown[] }));
const missing = { code: "42703", message: "column mw_point_rules.reaction_points does not exist" };
const OLD = { momen_points: 25, momen_cooldown_min: 60, gratitude_min: 10, gratitude_max: 50, karbon_points: 30 };
vi.mock("react", async original => ({ ...(await original<typeof import("react")>()), cache: <T,>(read: T) => read }));
vi.mock("../supabase/admin", () => ({
  createPrivilegedClient: () => ({
    from: () => ({
      select: (columns: string) => ({ eq: () => ({ maybeSingle: async () => {
        if (!columns.includes("reaction_points")) return { data: OLD, error: null };
        return state.ready ? { data: { ...OLD, reaction_points: 3, comment_points: 6, interaction_daily_max: 24 }, error: null } : { data: null, error: missing };
      } }) }),
      upsert: async (row: Record<string, unknown>) => {
        if (!state.ready && "reaction_points" in row) return { error: missing };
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

const { readPointRules, savePointRules } = await import("./poin");
const rules = { ...DEFAULT_POINT_RULES, reactionPoints: 1 };

beforeEach(() => { state.ready = true; state.refreshFails = false; state.saved = []; state.refreshed = []; });

describe("after the migration", () => {
  it("reads the numbers Admin set", async () => {
    expect(await readPointRules()).toMatchObject({ interaction: true, rules: { momenPoints: 25, reactionPoints: 3, commentPoints: 6, interactionDailyMax: 24 } });
  });

  it("works everyone's points out again when the numbers change", async () => {
    expect(await savePointRules(rules)).toEqual({ rules, migrated: true, interaction: true });
    expect(state.saved[0]).toMatchObject({ reaction_points: 1, comment_points: 5, interaction_daily_max: 30 });
    expect(state.refreshed).toEqual([null]);
  });

  it("says so when they could not be worked out again", async () => {
    state.refreshFails = true;
    vi.spyOn(console, "error").mockImplementationOnce(() => undefined);
    await expect(savePointRules(rules)).rejects.toMatchObject({ status: 500, message: expect.stringContaining("belum dihitung ulang") });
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
