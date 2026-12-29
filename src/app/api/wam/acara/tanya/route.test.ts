import { beforeEach, describe, expect, it, vi } from "vitest";

/*
 * POST /api/wam/acara/tanya (Tanya Moxy): signed in to Main WAM or refused, read-only (Mode demo may ask), each
 * question counted for the network and the person, a bad body refused before any model call, and a 503 with the
 * reason when Moxy cannot answer. Fake people only.
 */
const state = vi.hoisted(() => ({
  signedIn: true,
  gateOptions: [] as unknown[],
  limits: [] as [string, number][],
  answer: { ok: true, answer: "Kumpul 05.30.", tools: ["perjalananku"] } as { ok: true; answer: string; tools: string[] } | { ok: false; reason: string },
  asked: [] as unknown[],
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/server/main-wam/gate", () => ({
  requireMainWamApi: async (options?: unknown) => {
    state.gateOptions.push(options);
    if (!state.signedIn) throw new (await import("@/lib/server/config")).ServiceError(401, "Sesi berakhir. Masuk kembali sebelum melanjutkan.");
    return { viewer: { id: "peserta-contoh", roles: [] }, settings: {} };
  },
}));
vi.mock("@/lib/server/http", async () => ({ ...(await vi.importActual<typeof import("@/lib/server/http")>("@/lib/server/http")), enforceRateLimit: async (_request: Request, scope: string, limit: number) => { state.limits.push([scope, limit]); }, enforcePersonRateLimit: async (scope: string, person: string, limit: number) => { state.limits.push([`${scope}:${person}`, limit]); } }));
vi.mock("@/lib/server/ai/tugas/tanya-wam", () => ({ tanyaWam: async (_context: unknown, input: unknown) => { state.asked.push(input); return state.answer; } }));

const ORIGIN = "https://journey.test";
const post = (body: unknown) => import("./route").then(route => route.POST(new Request(`${ORIGIN}/api/wam/acara/tanya`, { method: "POST", headers: { "Content-Type": "application/json", Origin: ORIGIN }, body: JSON.stringify(body) })));
const json = async (response: Response) => (await response.json()) as { ok: boolean; message?: string; data?: { answer: string } };
const valid = { question: "Jam berapa kumpul?", history: [{ role: "user", text: "Halo" }, { role: "assistant", text: "Halo juga." }] };

beforeEach(() => { state.signedIn = true; state.gateOptions = []; state.limits = []; state.asked = []; state.answer = { ok: true, answer: "Kumpul 05.30.", tools: ["perjalananku"] }; });

describe("POST /api/wam/acara/tanya", () => {
  it("answers with the text only (no tool names), counted for the network and the person, as a read-only request", async () => {
    const response = await post(valid);
    expect(response.status).toBe(200);
    expect((await json(response)).data).toEqual({ answer: "Kumpul 05.30." });
    expect(state.limits).toEqual([["main-wam-tanya:peserta-contoh", 20], ["main-wam-tanya", 600]]);
    expect(state.asked).toEqual([valid]);
    expect(state.gateOptions).toEqual([{ readOnly: true }]);
  });

  it("refuses without sign-in before any limit is spent or the model asked", async () => {
    state.signedIn = false;
    expect((await post(valid)).status).toBe(401);
    expect(state.limits).toEqual([]);
    expect(state.asked).toEqual([]);
  });

  it("refuses a question that is too short or too long, a history over 2 turns, and unknown fields", async () => {
    for (const body of [
      { question: "a" },
      { question: "x".repeat(501) },
      { question: "Halo?", history: Array.from({ length: 5 }, () => ({ role: "user", text: "lagi" })) },
      { question: "Halo?", history: [], tools: ["semua"] },
    ]) {
      const response = await post(body);
      expect(response.status).toBeGreaterThanOrEqual(400);
      expect(response.status).toBeLessThan(500);
    }
    expect(state.asked).toEqual([]);
  });

  it("is a 503 with Moxy's sentence when AI is off or not set up", async () => {
    state.answer = { ok: false, reason: "Tanya Moxy sedang dimatikan panitia." };
    const response = await post(valid);
    expect(response.status).toBe(503);
    expect((await json(response)).message).toBe("Tanya Moxy sedang dimatikan panitia.");
  });
});
