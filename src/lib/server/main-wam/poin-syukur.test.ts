import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AssistantRequest, AssistantResult } from "../ai/assistant";

/* Bonus rasa syukur di status Momen: jawaban AI yang terpotong tetap terbaca, dan yang gagal meninggalkan log. */

const state = vi.hoisted(() => ({ entries: [] as { kind: string; points: number; ref: string; note?: string; created_at?: string }[], text: "", asked: [] as { maxOutputTokens?: number }[], photos: [] as { id: string; created_at: string }[], last: {} as Record<string, string | undefined>, whileJudging: null as (() => void) | null, look: null as { verdict: "berkualitas" | "ragu" | "spam" | "ai"; face: boolean | null } | null, fair: true, kept: [] as Record<string, unknown>[], recent: null as { ref: string; created_at: string; note?: string }[] | null, judged: [] as unknown[] }));
vi.mock("../ai/assistant", () => ({
  askAssistant: async (request: AssistantRequest): Promise<AssistantResult> => {
    state.asked.push(request);
    state.whileJudging?.();
    return { ok: true, text: state.text, provider: "anthropic", model: "m", ms: 1, attempts: [] };
  },
}));
vi.mock("@/lib/server/main-wam/misi/ai-verifier", () => ({ loadAiPrompt: async () => ({ enabled: true, systemPrompt: "Nilai.", reviewPct: 50 }) }));
vi.mock("server-only", () => ({}));
vi.mock("./momen/kualitas", () => ({ judgePost: async (_owner: string, post: unknown) => { state.judged.push(post); return state.look; } }));
vi.mock("react", async original => ({ ...(await original<typeof import("react")>()), cache: <T,>(read: T) => read }));
vi.mock("../supabase/admin", () => ({
  createPrivilegedClient: () => ({
    from: (table: string) => table === "mw_point_entries" ? {
      select: () => ({
        eq: () => ({ eq: (_column: string, kind: string) => ({ order: () => ({ limit: async () => ({ data: state.recent ?? (state.last[kind] ? [{ ref: "lama", note: "", created_at: state.last[kind] }] : []), error: null }) }) }) }),
        in: () => ({ eq: async (_column: string, ref: string) => ({ data: state.entries.filter(entry => entry.ref === ref), error: null }) }),
      }),
      insert: async (row: { kind: string; points: number; ref: string; note?: string }) => { state.entries.push(row); return { error: null }; },
      update: () => ({ in: () => ({ eq: async () => ({ error: null }) }) }),
    } : table === "mw_photos" ? {
      select: () => ({ eq: () => ({ eq: () => ({ order: () => ({ limit: async () => ({ data: state.photos, error: null }) }) }) }) }),
    } : table === "mw_post_checks" ? {
      update: (values: Record<string, unknown>) => ({ eq: async (_column: string, id: string) => { state.kept.push({ id, ...values }); return { error: null }; } }),
    } : {
      select: (columns: string) => ({ eq: () => ({ maybeSingle: async () => (!state.fair && columns.includes("momen_people_points") ? { data: null, error: { code: "42703", message: "column mw_point_rules.momen_people_points does not exist" } }
        : { data: { momen_points: 20, momen_cooldown_min: 60, gratitude_min: 10, gratitude_max: 50, karbon_points: 30 }, error: null }) }) }),
    },
  }),
}));

const { awardMomenPost, momenPointsNow } = await import("./poin");
const post = { id: "foto-1", caption: "Alhamdulillah, terima kasih tim" };
const bonus = () => state.entries.find(entry => entry.kind === "gratitude")?.points ?? null;

beforeEach(() => { state.entries = []; state.asked = []; state.photos = []; state.last = {}; state.whileJudging = null; state.look = null; state.fair = true; state.kept = []; state.recent = null; state.judged = []; });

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

describe("jeda bonus syukur", () => {
  const now = new Date("2027-01-05T10:00:00+07:00");
  beforeEach(() => { state.text = '{"skor":100,"alasan":"Tulus."}'; vi.spyOn(console, "info").mockImplementation(() => undefined); });

  it("gives no second bonus within the pause, and never asks the AI", async () => {
    state.last.gratitude = "2027-01-05T09:00:01+07:00";
    await awardMomenPost("p1", post, now);
    expect(bonus()).toBeNull();
    expect(state.asked).toEqual([]);
  });
  it("gives the bonus again once the pause has passed", async () => {
    state.last.gratitude = "2027-01-05T09:00:00+07:00";
    await awardMomenPost("p1", post, now);
    expect(bonus()).toBe(50);
  });
  it("is a pause of its own: a post without points of its own still gets the bonus", async () => {
    state.last.momen = "2027-01-05T09:50:00+07:00";
    await awardMomenPost("p1", post, now);
    expect(state.entries.map(entry => entry.kind)).toEqual(["gratitude"]);
  });
  it("pays once when another post got the bonus while the AI was still reading this one", async () => {
    state.whileJudging = () => { state.last.gratitude = "2027-01-05T10:00:01+07:00"; };
    await awardMomenPost("p1", post, now);
    expect(state.asked).toHaveLength(1);
    expect(bonus()).toBeNull();
  });
  it("tells the camera when the bonus comes back", async () => {
    state.last.gratitude = "2027-01-05T09:30:00+07:00";
    expect(await momenPointsNow("p1", now)).toMatchObject({ points: 20, nextAt: null, bonusNextAt: "2027-01-05T03:30:00.000Z" });
    state.last = {};
    expect((await momenPointsNow("p1", now)).bonusNextAt).toBeNull();
  });
});

describe("posting beruntun", () => {
  const photo = (id: string, minute: number, second = 0) => ({ id, created_at: new Date(Date.UTC(2027, 0, 5, 3, minute, second)).toISOString() });
  beforeEach(() => { state.text = '{"skor":100,"alasan":"Tulus."}'; vi.spyOn(console, "info").mockImplementation(() => undefined); });

  it("does not hold the first two posts in ten minutes, also when the third is already there", async () => {
    state.photos = [photo("foto-1", 0), photo("foto-2", 4), photo("foto-3", 8)];
    await awardMomenPost("p1", { ...post, id: "foto-1" });
    await awardMomenPost("p1", { ...post, id: "foto-2" });
    expect(state.entries.filter(entry => entry.kind === "gratitude").map(entry => entry.ref)).toEqual(["foto-1", "foto-2"]);
  });
  it("gives the third within ten minutes no bonus and never asks the AI; the post's own points stay as they were", async () => {
    state.photos = [photo("foto-1", 0), photo("foto-2", 4), photo("foto-3", 10)];
    await awardMomenPost("p1", { ...post, id: "foto-3" });
    expect(state.asked).toEqual([]);
    expect(state.entries.map(entry => entry.kind)).toEqual(["momen"]);
  });
  it("gives the bonus again once the posts are more than ten minutes apart", async () => {
    state.photos = [photo("foto-1", 0), photo("foto-2", 4), photo("foto-3", 10, 1)];
    await awardMomenPost("p1", { ...post, id: "foto-3" });
    expect(bonus()).toBe(50);
  });
});

describe("posting spam atau buatan AI", () => {
  const now = new Date("2027-01-05T10:00:00+07:00");
  beforeEach(() => { state.text = '{"skor":100,"alasan":"Tulus."}'; });

  it("takes back everything the post earned, with the reason for Rincian poin", async () => {
    state.look = { verdict: "spam", face: false };
    await awardMomenPost("p1", post, now);
    expect(state.entries.map(entry => [entry.kind, entry.points, entry.ref])).toEqual(expect.arrayContaining([["momen", 20, "foto-1"], ["gratitude", 50, "foto-1"], ["momen", -20, "ditarik:foto-1"], ["gratitude", -50, "ditarik:foto-1"]]));
    expect(state.entries.filter(entry => entry.points < 0).map(entry => entry.note)).toEqual(["Terdeteksi sebagai spam", "Terdeteksi sebagai spam"]);
    expect(state.entries.reduce((sum, entry) => sum + entry.points, 0)).toBe(0);
  });
  it("leaves the points of any other post alone, and judges one without a caption too", async () => {
    await awardMomenPost("p1", { id: "foto-1", caption: null }, now);
    expect(state.judged).toHaveLength(1);
    expect(state.entries.map(entry => entry.points)).toEqual([20]);
  });
  it("does not use up the pause: the next real post earns its points", async () => {
    state.recent = [{ ref: "ditarik:s", note: "Terdeteksi buatan AI", created_at: "2027-01-05T09:58:00+07:00" }, { ref: "s", note: "Posting Momen", created_at: "2027-01-05T09:58:00+07:00" }];
    expect((await momenPointsNow("p1", now)).points).toBe(20);
    // Hidden by the panitia is another matter: that post's pause stays.
    state.recent[0].note = "Postingan disembunyikan panitia";
    expect((await momenPointsNow("p1", now)).points).toBe(0);
  });
});

describe("poin mengikuti kualitas", () => {
  const now = new Date("2027-01-05T10:00:00+07:00");
  const at = (time: string) => `2027-01-05T${time}:00+07:00`;
  const good = { verdict: "berkualitas" as const, face: true }, doubt = { verdict: "ragu" as const, face: true };
  const earned = () => state.entries.map(entry => [entry.kind, entry.points]);
  const plain = { id: "foto-1", caption: null };
  beforeEach(() => { state.text = '{"skor":100,"alasan":"Tulus."}'; vi.spyOn(console, "info").mockImplementation(() => undefined); });

  it("gives a good post with a face more, one without the ordinary points, and a doubted one little", async () => {
    for (const look of [good, { ...good, face: false }, doubt]) { state.look = look; await awardMomenPost("p1", plain, now); }
    expect(earned()).toEqual([["momen", 30], ["momen", 20], ["momen", 5]]);
  });
  it("gives the ordinary points when the AI does not answer", async () => {
    await awardMomenPost("p1", plain, now);
    expect(earned()).toEqual([["momen", 20]]);
  });
  it("gives a doubted post its full points before the migration", async () => {
    state.fair = false; state.look = doubt;
    await awardMomenPost("p1", post, now);
    expect(earned()).toEqual([["momen", 20], ["gratitude", 50]]);
  });
  it("keeps the bonus of a doubted post apart until the panitia have looked", async () => {
    state.look = doubt;
    await awardMomenPost("p1", post, now);
    expect(earned()).toEqual([["momen", 5]]);
    expect(state.kept).toEqual([{ id: "foto-1", bonus_points: 50 }]);
  });
  it("does not let a doubted post use up the pause of a good one, nor many doubted posts add up", async () => {
    state.look = doubt;
    await awardMomenPost("p1", plain, now);
    const { note } = state.entries[0];
    state.entries = [];
    state.recent = [{ ref: "ragu", note, created_at: at("09:50") }];
    await awardMomenPost("p1", plain, now);
    expect(earned()).toEqual([]);
    expect((await momenPointsNow("p1", now)).points).toBe(20);
    state.look = good;
    await awardMomenPost("p1", plain, now);
    expect(earned()).toEqual([["momen", 30]]);
    // Also once panitia hid that doubted post.
    state.recent.unshift({ ref: "ditarik:ragu", note: "Postingan disembunyikan panitia", created_at: at("09:50") });
    expect((await momenPointsNow("p1", now)).points).toBe(20);
  });
  it("counts the pause from when the post was kept, however long the AI took", async () => {
    await awardMomenPost("p1", plain, now);
    expect(state.entries[0].created_at).toBe(now.toISOString());
  });
  it("pays one of two posts sent together: the pause is asked again after the AI answered", async () => {
    state.whileJudging = () => { state.last.momen = at("10:00"); };
    await awardMomenPost("p1", post, now);
    expect(earned()).toEqual([["gratitude", 50]]);
  });
});
