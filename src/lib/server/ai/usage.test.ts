import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ rows: [] as Record<string, unknown>[], error: null as { code?: string; message?: string } | null, data: null as unknown }));
vi.mock("server-only", () => ({}));
vi.mock("../config", async () => ({ ...(await vi.importActual<typeof import("../config")>("../config")), rateLimitSecret: () => "rahasia-contoh" }));
vi.mock("../supabase/admin", () => ({ createPrivilegedClient: () => ({
  from: () => ({ insert: async (row: Record<string, unknown>) => { state.rows.push(row); return { error: state.error }; } }),
  rpc: async () => ({ data: state.data, error: state.error }),
}) }));

const { askerHash, readAiUsage, saveAiUsage } = await import("./usage");
const PERSON = "11111111-1111-4111-8111-111111111111";
beforeEach(() => { state.rows = []; state.error = null; state.data = null; });

describe("saveAiUsage", () => {
  it("writes counts and a hash, never who asked", async () => {
    await saveAiUsage({ task: "moxy", personId: PERSON, answered: true, model: "claude-sonnet-5-5", tokens: { input: 900, cacheRead: 5, cacheWrite: 6, output: 40 } });
    expect(state.rows).toEqual([{ task: "moxy", asker: askerHash(PERSON), answered: true, model: "claude-sonnet-5-5", input_tokens: 900, cache_read_tokens: 5, cache_write_tokens: 6, output_tokens: 40 }]);
    expect(JSON.stringify(state.rows)).not.toContain(PERSON);
    expect(state.rows[0].asker).toMatch(/^[0-9a-f]{64}$/);
  });
  it("keeps no asker for a task that does not count people", async () => {
    await saveAiUsage({ task: "momen_kualitas", answered: true, model: "claude-sonnet-5-5", tokens: null });
    expect(state.rows[0]).toMatchObject({ task: "momen_kualitas", asker: null, input_tokens: 0, output_tokens: 0 });
  });
  it("never throws, before the migration or when the database refuses", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    for (const error of [{ code: "PGRST205" }, { code: "23514" }]) {
      state.error = error;
      await expect(saveAiUsage({ task: "moxy", personId: PERSON, answered: false, model: null, tokens: null })).resolves.toBeUndefined();
    }
  });
});

describe("readAiUsage", () => {
  it("says it waits before the migration", async () => {
    state.error = { code: "PGRST202" };
    expect(await readAiUsage()).toMatchObject({ migrated: false, calls: 0 });
  });
  it("reads the database's summary", async () => {
    state.data = { people: 1, tasks: [{ task: "moxy", calls: 2, failed: 1, models: [] }], days: [{ day: "2027-01-05", calls: 2, failed: 1, models: [] }] };
    expect(await readAiUsage()).toMatchObject({ migrated: true, people: 1, calls: 2, failed: 1 });
  });
});
