import { describe, expect, it, vi } from "vitest";
import { APICallError } from "ai";
import { askAssistant, testProvider, type AssistantRequest, type ModelRequest } from "./assistant";
import { failureNote } from "./providers";
import type { AiCredentials } from "./store";

const credentials = (provider: AiCredentials["provider"], model = `${provider}-model`): AiCredentials => ({ provider, apiKey: `key-of-${provider}`, model, effort: "low", baseUrl: "", label: "" });
const apiError = (statusCode: number) => new APICallError({ message: "boom key-of-anthropic", url: "https://api.example/v1", requestBodyValues: {}, statusCode, responseBody: "{\"error\":\"key-of-anthropic invalid\"}", isRetryable: false });
const request: AssistantRequest = { task: "moxy", instructions: "Baca angka langkah.", prompt: "Berapa langkahnya?" };
let tick = 0;
const clock = () => (tick += 100);

describe("askAssistant", () => {
  it("answers from the first provider that works, after the ones that fail", async () => {
    const call = vi.fn(async (item: AiCredentials) => {
      if (item.provider === "anthropic") throw apiError(429);
      return { text: " 8.214 " };
    });
    const result = await askAssistant(request, { providers: async () => [credentials("anthropic"), credentials("google"), credentials("openai")], call, clock });
    expect(result).toMatchObject({ ok: true, text: "8.214", provider: "google", model: "google-model" });
    expect(call).toHaveBeenCalledTimes(2);
    expect(result.attempts.map(item => [item.provider, item.ok])).toEqual([["anthropic", false], ["google", true]]);
    expect(result.attempts[0].note).toMatch(/Kuota/);
  });
  it("says it is not able when every provider fails or none is ready, without a key in any note", async () => {
    const failed = await askAssistant(request, { providers: async () => [credentials("anthropic"), credentials("openai")], call: async () => { throw apiError(401); }, clock });
    expect(failed).toMatchObject({ ok: false, reason: "Semua penyedia AI gagal menjawab." });
    expect(JSON.stringify(failed)).not.toContain("key-of-");
    const none = await askAssistant(request, { providers: async () => [], call: vi.fn(), clock });
    expect(none).toMatchObject({ ok: false, attempts: [] });
    expect(none.ok || none.reason).toMatch(/Belum ada penyedia/);
  });
  it("counts an empty answer as a failure and goes on, keeping what it used", async () => {
    const spent = { input: 900, cacheRead: 0, cacheWrite: 0, output: 40 };
    const result = await askAssistant(request, { providers: async () => [credentials("anthropic"), credentials("google")], call: async item => item.provider === "anthropic" ? { text: "  ", tokens: spent } : { text: "ok" }, clock });
    expect(result).toMatchObject({ ok: true, provider: "google" });
    expect(result.attempts[0].note).toMatch(/kosong/);
    expect(result.attempts[0].tokens).toEqual(spent);
  });
  it("counts every call once, answered or not, and never what was in it", async () => {
    const record = vi.fn(async () => undefined);
    const spent = { input: 900, cacheRead: 0, cacheWrite: 0, output: 40 };
    const both = async () => [credentials("anthropic"), credentials("google")];
    await askAssistant({ ...request, personId: "orang-1" }, { providers: both, call: async item => { if (item.provider === "anthropic") throw apiError(429); return { text: "ok", tokens: spent }; }, clock, record });
    await askAssistant({ ...request, task: "night_bingo" }, { providers: both, call: async () => { throw apiError(500); }, clock, record });
    await askAssistant({ ...request, task: "nilai_nama" }, { providers: async () => [], call: vi.fn(), clock, record });
    expect(record.mock.calls).toEqual([
      [{ task: "moxy", personId: "orang-1", answered: true, model: "google-model", tokens: spent }],
      [{ task: "night_bingo", personId: undefined, answered: false, model: "google-model", tokens: null }],
      [{ task: "nilai_nama", personId: undefined, answered: false, model: null, tokens: null }],
    ]);
  });
});

describe("failureNote", () => {
  it("names the kind and status only, never the provider's body", () => {
    expect(failureNote(apiError(401))).toBe("Kunci ditolak penyedia (401). Periksa atau ganti kuncinya.");
    expect(failureNote(apiError(404))).toMatch(/Model tidak ditemukan/);
    expect(failureNote(apiError(503))).toMatch(/Server penyedia/);
    expect(failureNote(Object.assign(new Error("x"), { name: "TimeoutError" }))).toMatch(/Waktu habis/);
    expect(failureNote(new Error("key-of-anthropic leaked"))).toBe("Penyedia tidak bisa dihubungi.");
  });
});

describe("testProvider", () => {
  const record = vi.fn(async () => undefined);
  it("reports that the model reads photos when it names the colour, and saves the result", async () => {
    const call = vi.fn(async (_item: AiCredentials, req: ModelRequest) => { expect(req.images).toHaveLength(1); return { text: "Merah" }; });
    const result = await testProvider("anthropic", { credentials: async () => credentials("anthropic"), call, clock, record });
    expect(result.ok).toBe(true);
    expect(result.note).toMatch(/^Tersambung dan bisa membaca gambar · \d,\d dtk$/);
    expect(record).toHaveBeenCalledWith("anthropic", result);
  });
  it("tries text only when the photo is refused, and says the model cannot read photos", async () => {
    const call = vi.fn(async (_item: AiCredentials, req: ModelRequest) => { if (req.images) throw apiError(400); return { text: "OK" }; });
    const result = await testProvider("compatible", { credentials: async () => ({ ...credentials("compatible", "deepseek-chat"), baseUrl: "https://api.deepseek.com" }), call, clock, record });
    expect(call).toHaveBeenCalledTimes(2);
    expect(result).toMatchObject({ ok: true });
    expect(result.note).toMatch(/tidak bisa membaca gambar/);
  });
  it("fails once on a refused key, without a second try", async () => {
    const call = vi.fn(async () => { throw apiError(401); });
    const result = await testProvider("openai", { credentials: async () => credentials("openai"), call, clock, record });
    expect(call).toHaveBeenCalledTimes(1);
    expect(result).toEqual({ ok: false, note: "Kunci ditolak penyedia (401). Periksa atau ganti kuncinya." });
  });
  it("asks for a model or an address first", async () => {
    await expect(testProvider("openai", { credentials: async () => credentials("openai", ""), call: vi.fn(), clock, record })).rejects.toThrow(/Pilih model/);
    await expect(testProvider("compatible", { credentials: async () => credentials("compatible"), call: vi.fn(), clock, record })).rejects.toThrow(/alamat API/);
  });
});
