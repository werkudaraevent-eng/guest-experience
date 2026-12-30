import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AssistantRequest, AssistantResult } from "../ai/assistant";

/* Bonus rasa syukur di status Momen: jawaban AI yang terpotong tetap terbaca, dan yang gagal meninggalkan log. */

const state = vi.hoisted(() => ({ entries: [] as { kind: string; points: number; ref: string }[], text: "", asked: [] as { maxOutputTokens?: number }[], photos: [] as { id: string; created_at: string }[] }));
vi.mock("../ai/assistant", () => ({
  askAssistant: async (request: AssistantRequest): Promise<AssistantResult> => {
    state.asked.push(request);
    return { ok: true, text: state.text, provider: "anthropic", model: "m", ms: 1, attempts: [] };
  },
}));
vi.mock("@/lib/server/main-wam/misi/ai-verifier", () => ({ loadAiPrompt: async () => ({ enabled: true, systemPrompt: "Nilai.", reviewPct: 50 }) }));
vi.mock("server-only", () => ({}));
vi.mock("react", async original => ({ ...(await original<typeof import("react")>()), cache: <T,>(read: T) => read }));
vi.mock("../supabase/admin", () => ({
  createPrivilegedClient: () => ({
    from: (table: string) => table === "mw_point_entries" ? {
      select: () => ({ eq: () => ({ eq: () => ({ order: () => ({ limit: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }) }) }) }),
      insert: async (row: { kind: string; points: number; ref: string }) => { state.entries.push(row); return { error: null }; },
    } : table === "mw_photos" ? {
      select: () => ({ eq: () => ({ eq: () => ({ order: () => ({ limit: async () => ({ data: state.photos, error: null }) }) }) }) }),
    } : {
      select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { momen_points: 20, momen_cooldown_min: 60, gratitude_min: 10, gratitude_max: 50, karbon_points: 30 }, error: null }) }) }),
    },
  }),
}));

const { awardMomenPost } = await import("./poin");
const post = { id: "foto-1", caption: "Alhamdulillah, terima kasih tim" };
const bonus = () => state.entries.find(entry => entry.kind === "gratitude")?.points ?? null;

beforeEach(() => { state.entries = []; state.asked = []; state.photos = []; });

describe("bonus rasa syukur", () => {
  it("gives the bonus for a complete answer, with room for the model to think before it answers", async () => {
    state.text = '{"skor":100,"alasan":"Tulus dan jelas."}';
    await awardMomenPost("p1", post);
    expect(bonus()).toBe(50);
    expect(state.asked[0].maxOutputTokens).toBeGreaterThanOrEqual(1_000);
  });
  it("still reads the score when the reason is cut off", async () => {
    state.text = '```json\n{"skor": 75, "alasan": "Status ini menunjukkan rasa';
    await awardMomenPost("p1", post);
    expect(bonus()).toBe(30);
  });
  it("gives no bonus below the threshold", async () => {
    state.text = '{"skor":20,"alasan":"Tidak ada."}';
    await awardMomenPost("p1", post);
    expect(state.entries.map(entry => entry.kind)).toEqual(["momen"]);
  });
  it("logs the score, not the status, when it is below the threshold", async () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => undefined);
    state.text = '{"skor":45,"alasan":"Singkat."}';
    await awardMomenPost("p1", post);
    expect(bonus()).toBeNull();
    expect(JSON.stringify(info.mock.calls)).toContain("45");
    expect(JSON.stringify(info.mock.calls)).not.toContain("Alhamdulillah");
    info.mockRestore();
  });
  it("leaves a log without the status when the answer has no score", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    state.text = "Maaf, tidak bisa.";
    await awardMomenPost("p1", post);
    expect(bonus()).toBeNull();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(warn.mock.calls)).not.toContain("Alhamdulillah");
    warn.mockRestore();
  });
});

describe("posting beruntun", () => {
  const photo = (id: string, second: number) => ({ id, created_at: new Date(Date.UTC(2027, 0, 5, 3, 0, second)).toISOString() });
  beforeEach(() => { state.text = '{"skor":100,"alasan":"Tulus."}'; vi.spyOn(console, "info").mockImplementation(() => undefined); });

  it("gives the first two posts in a minute the bonus, also when the third is already there", async () => {
    state.photos = [photo("foto-1", 0), photo("foto-2", 20), photo("foto-3", 40)];
    await awardMomenPost("p1", { ...post, id: "foto-1" });
    await awardMomenPost("p1", { ...post, id: "foto-2" });
    expect(state.entries.filter(entry => entry.kind === "gratitude").map(entry => entry.ref)).toEqual(["foto-1", "foto-2"]);
  });
  it("gives the third within a minute no bonus and never asks the AI; the post's own points stay as they were", async () => {
    state.photos = [photo("foto-1", 0), photo("foto-2", 20), photo("foto-3", 60)];
    await awardMomenPost("p1", { ...post, id: "foto-3" });
    expect(state.asked).toEqual([]);
    expect(state.entries.map(entry => entry.kind)).toEqual(["momen"]);
  });
  it("gives the bonus again once the posts are more than a minute apart", async () => {
    state.photos = [photo("foto-1", 0), photo("foto-2", 20), photo("foto-3", 61)];
    await awardMomenPost("p1", { ...post, id: "foto-3" });
    expect(bonus()).toBe(50);
  });
});
