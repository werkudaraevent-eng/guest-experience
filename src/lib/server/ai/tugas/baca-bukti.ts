import "server-only";
import sharp from "sharp";
import type { ProofContext } from "@/components/wellbeing/read-proof";
import { needsSecondLook, proofInstructions, proofPrompt, readingFromAnswer, type AiProofReading } from "@/lib/ai/bukti";
import type { AiEffort, AiProviderId } from "@/lib/ai/settings";
import { askAssistant, type AssistantAttempt, type AssistantRequest, type AssistantResult } from "../assistant";

/*
 * Tugas "baca bukti" (9 Des 2026): one WLM proof (up to 3 photos) read by the assistant into a reading
 * Catat can fill its form with. The photos are made small first (1600 px, JPEG): cheaper, and under every
 * provider's size limit. When the first look is not JSON, has a value the rules refuse, or doubts a value,
 * the photos are read once more with effort "high" and the second look is kept. Nothing is ever saved
 * from here: the person (or the admin's test) decides.
 */

export type ProofPhoto = { bytes: Uint8Array; type: string };
export type ProofReadResult =
  | { ok: true; reading: AiProofReading; provider: AiProviderId; model: string; ms: number; secondLook: boolean; attempts: AssistantAttempt[] }
  | { ok: false; reason: string; attempts: AssistantAttempt[] };

/** A photo the providers all take: JPEG, at most 1600 px on its long side, turned the right way up. */
export async function photoForAi(photo: ProofPhoto): Promise<{ data: Uint8Array; mediaType: string }> {
  const data = await sharp(photo.bytes, { failOn: "none" }).rotate().resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true }).jpeg({ quality: 85 }).toBuffer();
  return { data: new Uint8Array(data), mediaType: "image/jpeg" };
}

type Ask = (request: AssistantRequest) => Promise<AssistantResult>;

export async function readProofWithAi(photos: ProofPhoto[], context: ProofContext, options: { effort?: AiEffort; only?: AiProviderId } = {}, ask: Ask = askAssistant, prepare = photoForAi): Promise<ProofReadResult> {
  const images = await Promise.all(photos.slice(0, 3).map(prepare));
  const base: AssistantRequest = { task: "baca_bukti", instructions: proofInstructions(context), prompt: proofPrompt(images.length), images, maxOutputTokens: 8000, timeoutMs: 40_000, only: options.only, effort: options.effort };
  const first = await ask(base);
  if (!first.ok) return first;
  let reading = readingFromAnswer(first.text, context);
  let answered = first, secondLook = false;
  const attempts = [...first.attempts];
  if (needsSecondLook(reading) && options.effort !== "high") {
    // The same provider, more carefully: a different one would mix two readers' habits.
    const again = await ask({ ...base, effort: "high", only: first.provider });
    attempts.push(...again.attempts);
    const second = again.ok ? readingFromAnswer(again.text, context) : null;
    if (again.ok && second) { reading = second; answered = again; secondLook = true; }
  }
  if (!reading) return { ok: false, reason: "Jawaban asisten bukan data yang diminta.", attempts };
  return { ok: true, reading, provider: answered.provider, model: answered.model, ms: attempts.reduce((sum, item) => sum + item.ms, 0), secondLook, attempts };
}
