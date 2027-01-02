import { beforeEach, describe, expect, it, vi } from "vitest";

const ai = vi.hoisted(() => ({ asked: [] as Record<string, unknown>[], answer: { ok: false } as Record<string, unknown>, prompt: null as Record<string, unknown> | null }));
vi.mock("../../ai/assistant", () => ({
  askAssistant: async (input: Record<string, unknown>) => { ai.asked.push(input); return ai.answer; },
}));
vi.mock("../../supabase/admin", () => ({ createPrivilegedClient: () => ({ from: () => {
  const chain: Record<string, unknown> = {};
  for (const name of ["select", "eq", "limit", "order"]) chain[name] = () => chain;
  chain.maybeSingle = async () => ({ data: ai.prompt, error: null });
  return chain;
} }) }));

import { aiVerifier, detectsByVerifier, manualVerifier, registerVerifier, runVerifier, selectedProvider, verifierFor, type VerifierInput } from "./verifier";

/*
 * The verifier's plug-in point: the AI looks first unless the configuration says "manual", which always doubts
 * (every proof waits for a person); another provider is chosen by name; a provider that breaks or answers
 * nonsense is a doubt, never a verdict.
 */

const input: VerifierInput = {
  misi: { id: "m", title: "Foto plank", description: "" }, aturan: [{ type: "foto_langsung" }], foto: { key: "main-wam/misi/x.jpg", address: async () => null },
  lokasi: { latitude: -7.88, longitude: 112.52, accuracyM: 12, distanceM: 20 }, tag: [], waktu: "2027-01-05T10:00:00+07:00",
};

describe("the verifier", () => {
  it("is the AI by default; 'manual' switches it off and always doubts, so the proof goes to the review queue", async () => {
    expect(selectedProvider({})).toBe("ai");
    expect(selectedProvider({ MISI_VERIFIER: "manual" })).toBe("manual");
    expect(await manualVerifier.verify(input)).toEqual({ putusan: "ragu", alasan: ["Menunggu tinjauan panitia."] });
    expect(await runVerifier(input, "manual")).toEqual({ provider: "manual", result: { putusan: "ragu", alasan: ["Menunggu tinjauan panitia."] } });
  });

  it("picks a provider by name from the configuration; an unknown name is manual", () => {
    registerVerifier({ name: "uji-ai", verify: async () => ({ putusan: "lolos", alasan: [], skor: 0.93 }) });
    expect(selectedProvider({ MISI_VERIFIER: "uji-ai" })).toBe("uji-ai");
    expect(selectedProvider({ MISI_VERIFIER: " UJI-AI " })).toBe("uji-ai");
    expect(selectedProvider({ MISI_VERIFIER: "tidak-ada" })).toBe("manual");
    expect(selectedProvider({ MISI_VERIFIER: "" })).toBe("ai");
    expect(verifierFor("tidak-ada").name).toBe("manual");
  });

  it("hands the provider the whole input and keeps its verdict, reasons and score", async () => {
    const seen = vi.fn(async (given: VerifierInput) => { void given; return { putusan: "gagal" as const, alasan: ["Bukan plank."], skor: 0.12 }; });
    registerVerifier({ name: "uji-lihat", verify: seen });
    expect(await runVerifier(input, "uji-lihat")).toEqual({ provider: "uji-lihat", result: { putusan: "gagal", alasan: ["Bukan plank."], skor: 0.12 } });
    expect(seen).toHaveBeenCalledWith(input);
  });

  it("doubts when a provider throws or answers nonsense", async () => {
    registerVerifier({ name: "uji-mati", verify: async () => { throw new Error("timeout"); } });
    registerVerifier({ name: "uji-aneh", verify: async () => ({ putusan: "mungkin" }) as never });
    for (const name of ["uji-mati", "uji-aneh"]) {
      const answer = await runVerifier(input, name);
      expect(answer.provider).toBe(name);
      expect(answer.result.putusan).toBe("ragu");
      expect(answer.result.alasan.length).toBeGreaterThan(0);
    }
  });

  it("does not send more Momen photos by itself because the AI is the default: only a verifier asked for by name does", () => {
    expect(detectsByVerifier({})).toBe(false);
    expect(detectsByVerifier({ MISI_VERIFIER: "manual" })).toBe(false);
    expect(detectsByVerifier({ MISI_VERIFIER: "tidak-ada" })).toBe(false);
    expect(detectsByVerifier({ MISI_VERIFIER: "ai" })).toBe(true);
  });
});

describe("the AI's look at a mission photo", () => {
  const given: VerifierInput = {
    ...input, foto: { key: "main-wam/misi/x.jpg", address: async () => "https://r2.example/x.jpg" },
    aturan: [{ type: "foto_langsung" }, { type: "pose", label: "Formasi", text: "Minimal 7 orang membentuk huruf W." }],
    tag: [{ id: "a", name: "Contoh Alif", department: "Finance", bod: false }],
  };
  const says = (skor: number) => ({ ok: true, text: JSON.stringify({ putusan: "lolos", skor, alasan: ["Contoh alasan."] }) });
  beforeEach(() => { ai.asked = []; ai.answer = says(95); ai.prompt = null; });

  it("sure is lolos, in between is a doubt for the panitia, low is gagal", async () => {
    expect((await aiVerifier.verify(given)).putusan).toBe("lolos");
    ai.answer = says(70);
    expect((await aiVerifier.verify(given)).putusan).toBe("ragu");
    ai.answer = { ok: true, text: JSON.stringify({ putusan: "gagal", skor: 20, alasan: ["Hanya 2 orang."] }) };
    expect(await aiVerifier.verify(given)).toMatchObject({ putusan: "gagal", alasan: ["Hanya 2 orang."] });
  });

  it("is told what the photo must show, and never who is in it or where it was taken", async () => {
    await aiVerifier.verify(given);
    const prompt = String(ai.asked[0].prompt);
    expect(prompt).toContain("Minimal 7 orang membentuk huruf W.");
    expect(prompt).not.toContain("Contoh Alif");
    expect(prompt).not.toContain("112.52");
  });

  it("doubts when the AI does not answer, answers nonsense, has no photo, or is switched off in Admin", async () => {
    ai.answer = { ok: false };
    expect((await aiVerifier.verify(given)).putusan).toBe("ragu");
    ai.answer = { ok: true, text: "maaf" };
    expect((await aiVerifier.verify(given)).putusan).toBe("ragu");
    ai.asked = [];
    expect((await aiVerifier.verify(input)).putusan).toBe("ragu");
    expect(ai.asked).toEqual([]);
  });
});
