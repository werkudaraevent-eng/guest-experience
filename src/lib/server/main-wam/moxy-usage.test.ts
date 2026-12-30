import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ rows: [] as Record<string, unknown>[], error: null as { code?: string; message?: string } | null, data: null as unknown }));
vi.mock("server-only", () => ({}));
vi.mock("../config", async () => ({ ...(await vi.importActual<typeof import("../config")>("../config")), rateLimitSecret: () => "rahasia-contoh" }));
vi.mock("../supabase/admin", () => ({ createPrivilegedClient: () => ({
  from: () => ({ insert: async (row: Record<string, unknown>) => { state.rows.push(row); return { error: state.error }; } }),
  rpc: async () => ({ data: state.data, error: state.error }),
}) }));

const { askerHash, readMoxyUsage, saveMoxyQuestion } = await import("./moxy-usage");
const PERSON = "11111111-1111-4111-8111-111111111111";
beforeEach(() => { state.rows = []; state.error = null; state.data = null; });

describe("saveMoxyQuestion", () => {
  it("writes counts and a hash, never who asked", async () => {
    await saveMoxyQuestion({ personId: PERSON, answered: true, model: "claude-sonnet-5-5", tokens: { input: 900, cacheRead: 5, cacheWrite: 6, output: 40 } });
    expect(state.rows).toEqual([{ asker: askerHash(PERSON), answered: true, model: "claude-sonnet-5-5", input_tokens: 900, cache_read_tokens: 5, cache_write_tokens: 6, output_tokens: 40 }]);
    expect(JSON.stringify(state.rows)).not.toContain(PERSON);
    expect(state.rows[0].asker).toMatch(/^[0-9a-f]{64}$/);
  });
  it("never throws, before the migration or when the database refuses", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    for (const error of [{ code: "PGRST205" }, { code: "23514" }]) {
      state.error = error;
      await expect(saveMoxyQuestion({ personId: PERSON, answered: false, model: null, tokens: null })).resolves.toBeUndefined();
    }
  });
});

describe("readMoxyUsage", () => {
  it("says it waits before the migration", async () => {
    state.error = { code: "PGRST202" };
    expect(await readMoxyUsage()).toMatchObject({ migrated: false, questions: 0 });
  });
  it("reads the database's summary", async () => {
    state.data = { people: 1, days: [{ day: "2027-01-05", questions: 2, people: 1, failed: 1, models: [] }] };
    expect(await readMoxyUsage()).toMatchObject({ migrated: true, people: 1, questions: 2, failed: 1 });
  });
});
