import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AssistantRequest, AssistantResult } from "../../ai/assistant";

/* Penilaian AI untuk satu posting Timeline: apa yang dikirim, apa yang disimpan, dan kapan poinnya ditahan. */

type Row = Record<string, unknown>;
const state = vi.hoisted(() => ({ photos: [] as Row[], checks: [] as Row[], missing: false, oldTable: false, saveError: null as { code: string } | null, enabled: true, answer: null as string | null, asked: [] as AssistantRequest[] }));
vi.mock("server-only", () => ({}));
vi.mock("../../ai/assistant", () => ({
  askAssistant: async (request: AssistantRequest): Promise<AssistantResult> => {
    state.asked.push(request);
    return state.answer === null ? { ok: false, reason: "mati", attempts: [] } : { ok: true, text: state.answer, provider: "anthropic", model: "contoh-model", ms: 1, attempts: [] };
  },
}));
vi.mock("../misi/ai-verifier", () => ({ loadAiPrompt: async () => ({ enabled: state.enabled, systemPrompt: "Nilai.", autoPassPct: 85, reviewPct: 50 }) }));
vi.mock("./storage", () => ({ viewAddress: async (key: string | null, size: string) => (key ? `https://contoh.test/${size}/${key}` : null) }));
vi.mock("../../supabase/admin", () => ({
  createPrivilegedClient: () => ({
    from: (table: string) => table === "mw_photos" ? {
      select: () => ({ eq: () => ({ eq: () => ({ order: () => ({ limit: async () => ({ data: state.photos, error: null }) }) }) }) }),
    } : {
      select: () => ({ limit: async () => (state.missing ? { data: null, error: { code: "PGRST205" } } : { data: [], error: null }) }),
      upsert: async (row: Row) => { if (state.oldTable && "has_face" in row) return { error: { code: "PGRST204", message: "Could not find the 'has_face' column" } }; if (!state.saveError) state.checks.push(row); return { error: state.saveError }; },
    },
  }),
}));
const { judgePost } = await import("./kualitas");

const photo = (id: string, minute: number, caption: string | null = null) => ({ id, caption, created_at: new Date(Date.UTC(2027, 0, 5, 3, minute)).toISOString(), file_key: `${id}.jpg`, thumb_key: `${id}-kecil.jpg` });
const post = { id: "f9", caption: "Seru!" };

beforeEach(() => {
  Object.assign(state, { photos: [photo("f9", 50, "Seru!")], checks: [], missing: false, oldTable: false, saveError: null, enabled: true, answer: '{"spam":5,"ai":2,"wajah":true,"alasan":"Foto kegiatan."}', asked: [] });
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
});

describe("judgePost", () => {
  it("keeps the verdict of an ordinary post, with whether there is a face", async () => {
    expect(await judgePost("p1", post)).toEqual({ verdict: "berkualitas", face: true });
    expect(state.checks).toMatchObject([{ id: "f9", verdict: "berkualitas", spam_score: 5, ai_score: 2, has_face: true, reason: "Foto kegiatan.", model: "contoh-model" }]);
  });
  it("still keeps the verdict before the column for a face is there", async () => {
    state.oldTable = true;
    expect(await judgePost("p1", post)).toEqual({ verdict: "berkualitas", face: true });
    expect(state.checks).toHaveLength(1);
    expect(state.checks[0]).not.toHaveProperty("has_face");
  });
  it.each([['{"spam":95,"ai":0,"alasan":"Sama."}', "spam"], ['{"spam":0,"ai":92,"alasan":"Ada tanda air."}', "ai"]])("holds the points of %s", async (answer, held) => {
    state.answer = answer;
    expect(await judgePost("p1", post)).toEqual({ verdict: held, face: null });
    expect(state.checks[0].verdict).toBe(held);
  });
  it("marks a doubt for the panitia", async () => {
    state.answer = '{"spam":0,"ai":75,"alasan":"Terasa halus."}';
    expect(await judgePost("p1", post)).toEqual({ verdict: "ragu", face: null });
    expect(state.checks[0].verdict).toBe("ragu");
  });
  it("shows the AI the whole picture and small copies of the person's last three posts of the day before it, newest first", async () => {
    state.photos = [photo("baru", 55), photo("f9", 50, "Seru!"), photo("f4", 40), photo("f3", 30), photo("f2", 20), photo("f1", 10)];
    await judgePost("p1", post);
    expect(state.asked[0].images?.map(image => String(image.data))).toEqual(["https://contoh.test/besar/f9.jpg", "https://contoh.test/kecil/f4-kecil.jpg", "https://contoh.test/kecil/f3-kecil.jpg", "https://contoh.test/kecil/f2-kecil.jpg"]);
    expect(state.asked[0].prompt).toContain("10 menit sebelumnya");
    state.photos = [photo("f9", 50), { ...photo("lama", 0), created_at: "2027-01-03T03:00:00.000Z" }];
    await judgePost("p1", post);
    expect(state.asked[1].images).toHaveLength(1);
  });
  it("never asks the AI before the migration, while it is switched off, or when the photo is gone", async () => {
    state.missing = true;
    expect(await judgePost("p1", post)).toBeNull();
    state.missing = false; state.enabled = false;
    expect(await judgePost("p1", post)).toBeNull();
    state.enabled = true; state.photos = [];
    expect(await judgePost("p1", post)).toBeNull();
    expect(state.asked).toEqual([]);
  });
  it("says nothing when the AI does not answer, answers without scores, or the verdict cannot be kept", async () => {
    state.answer = null;
    expect(await judgePost("p1", post)).toBeNull();
    state.answer = "Maaf.";
    expect(await judgePost("p1", post)).toBeNull();
    expect(state.checks).toEqual([]);
    state.answer = '{"spam":95,"ai":0,"alasan":"Sama."}'; state.saveError = { code: "23503" };
    expect(await judgePost("p1", post)).toBeNull();
  });
});
