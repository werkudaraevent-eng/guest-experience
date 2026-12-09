import { describe, expect, it, vi } from "vitest";
import type { ProofContext } from "@/components/wellbeing/read-proof";
import type { AssistantRequest, AssistantResult } from "../assistant";
import { readProofWithAi } from "./baca-bukti";

const context: ProofContext = { today: "2026-12-09", backdateDays: null, programStart: "2026-05-22", sports: [{ code: "sport.running", name: "Lari" }], daily: [] };
const json = (kcalSure: string) => JSON.stringify({ kegiatan: { nilai: "sport.running", yakin: "tinggi" }, tanggal: { nilai: "2026-11-20", yakin: "tinggi" }, kalori: { nilai: 400, yakin: kcalSure } });
const ok = (text: string, provider: "anthropic" | "google" = "google"): AssistantResult => ({ ok: true, text, provider, model: "m", ms: 1000, attempts: [{ provider, model: "m", ok: true, ms: 1000, note: "" }] });
const prepare = vi.fn(async () => ({ data: new Uint8Array([1]), mediaType: "image/jpeg" }));
const photo = { bytes: new Uint8Array([1, 2]), type: "image/png" };

describe("readProofWithAi", () => {
  it("keeps a sure first look, with the photos made ready and at most 3", async () => {
    const ask = vi.fn<(request: AssistantRequest) => Promise<AssistantResult>>(async () => ok(json("tinggi")));
    const result = await readProofWithAi([photo, photo, photo, photo], context, {}, ask, prepare);
    expect(ask).toHaveBeenCalledTimes(1);
    expect(ask.mock.calls[0][0].images).toHaveLength(3);
    expect(ask.mock.calls[0][0].instructions).toContain("sport.running = Lari");
    expect(result).toMatchObject({ ok: true, secondLook: false, reading: { kcal: 400, code: "sport.running" } });
  });
  it("reads once more with effort high on the same provider when a value is doubtful, and keeps that look", async () => {
    const ask = vi.fn(async (request: AssistantRequest) => request.effort === "high" ? ok(json("tinggi").replace("400", "412"), "google") : ok(json("rendah")));
    const result = await readProofWithAi([photo], context, { effort: "low" }, ask, prepare);
    expect(ask).toHaveBeenCalledTimes(2);
    expect(ask.mock.calls[1][0]).toMatchObject({ effort: "high", only: "google" });
    expect(result).toMatchObject({ ok: true, secondLook: true, reading: { kcal: 412 }, ms: 2000 });
  });
  it("does not read twice when the admin already chose high, and passes the chosen provider", async () => {
    const ask = vi.fn<(request: AssistantRequest) => Promise<AssistantResult>>(async () => ok(json("rendah")));
    await readProofWithAi([photo], context, { effort: "high", only: "anthropic" }, ask, prepare);
    expect(ask).toHaveBeenCalledTimes(1);
    expect(ask.mock.calls[0][0]).toMatchObject({ effort: "high", only: "anthropic" });
  });
  it("fails plainly when the answer is never the JSON asked for, or no provider answers", async () => {
    const prose = await readProofWithAi([photo], context, {}, async () => ok("Maaf, foto buram."), prepare);
    expect(prose).toMatchObject({ ok: false, reason: "Jawaban asisten bukan data yang diminta." });
    const none = await readProofWithAi([photo], context, {}, async () => ({ ok: false, reason: "Belum ada penyedia AI yang siap.", attempts: [] }), prepare);
    expect(none).toMatchObject({ ok: false, reason: "Belum ada penyedia AI yang siap." });
  });
});
