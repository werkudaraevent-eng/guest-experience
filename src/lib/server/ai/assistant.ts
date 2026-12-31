import "server-only";
import { generateText, isStepCount, type LanguageModelUsage, type ToolSet, type UserContent } from "ai";
import type { AiTokens } from "@/lib/ai/prices";
import type { AiEffort, AiProviderId } from "@/lib/ai/settings";
import type { AiTask } from "@/lib/ai/tasks";
import { ServiceError } from "../config";
import { assertPublicBaseUrl, failureNote, languageModelFor } from "./providers";
import { credentialsOf, recordAiTest, usableProviders, type AiCredentials } from "./store";
import { recordAiUsage, type AiCallUsage } from "./usage";

/*
 * Asisten AI (9 Des 2026, docs/rancangan-asisten-ai.md): the one door every task goes through. A task
 * (later in src/lib/server/ai/tugas/) brings its own system prompt, its text and photos, and may bring
 * its own effort; the door tries the active provider, then each fallback in the admin's order. When all
 * of them fail the answer is "not able", never a verdict: the caller decides (a photo waits for a person).
 */

export type AssistantImage = { data: Uint8Array | string | URL; mediaType?: string };
export type AssistantRequest = {
  /** What the call is for: "Pemakaian AI" in Admin counts it under this name. */
  task: AiTask;
  /** Who asks, only to count different people (as a keyed hash); never sent to the provider. */
  personId?: string;
  /** The system prompt the task embeds. */
  instructions: string;
  prompt: string;
  images?: AssistantImage[];
  /** The task's own effort; otherwise each provider's. */
  effort?: AiEffort;
  maxOutputTokens?: number;
  /** Earlier turns of a conversation, oldest first, put before `prompt`. */
  history?: { role: "user" | "assistant"; text: string }[];
  /** Tools the model may call (a task's own read-only lookups) and how many rounds it may take. */
  tools?: ToolSet;
  maxSteps?: number;
  /** For each provider tried. */
  timeoutMs?: number;
  /** Only this provider, no fallback (the admin's test compares providers). */
  only?: AiProviderId;
};
export type AssistantAttempt = { provider: AiProviderId; model: string; ok: boolean; ms: number; note: string; /** What the provider reported it used; missing when the call broke off. */ tokens?: AiTokens };
export type AssistantResult =
  | { ok: true; text: string; provider: AiProviderId; model: string; ms: number; attempts: AssistantAttempt[] }
  | { ok: false; reason: string; attempts: AssistantAttempt[] };

export type ModelReply = { text: string; tokens?: AiTokens };
/** What a provider is sent: the request without what only the count needs. */
export type ModelRequest = Omit<AssistantRequest, "task" | "personId">;
type Call = (credentials: AiCredentials, request: ModelRequest) => Promise<ModelReply>;
type Deps = { providers: () => Promise<AiCredentials[]>; call: Call; clock: () => number; /** Counts the call, never what is in it. */ record?: (usage: AiCallUsage) => Promise<void> };

/** The provider's own count over every round of the call, cached input apart because it has its own price. */
export function tokensOf(usage: LanguageModelUsage): AiTokens {
  const cacheRead = usage.inputTokenDetails.cacheReadTokens ?? 0, cacheWrite = usage.inputTokenDetails.cacheWriteTokens ?? 0;
  return { input: usage.inputTokenDetails.noCacheTokens ?? Math.max(0, (usage.inputTokens ?? 0) - cacheRead - cacheWrite), cacheRead, cacheWrite, output: usage.outputTokens ?? 0 };
}

/** One call to one provider through the AI SDK; the effort is the AI SDK's portable `reasoning`. */
/** `fetcher` is only for tests, to read what would be sent. */
export async function callModel(credentials: AiCredentials, request: ModelRequest, fetcher?: typeof fetch): Promise<ModelReply> {
  if (credentials.provider === "compatible") await assertPublicBaseUrl(credentials.baseUrl);
  const content: UserContent = [
    { type: "text", text: request.prompt },
    ...(request.images ?? []).map(image => ({ type: "file" as const, data: image.data, mediaType: image.mediaType ?? "image" })),
  ];
  const { text, usage } = await generateText({
    model: languageModelFor(credentials, fetcher),
    instructions: request.instructions,
    messages: [...(request.history ?? []).map(turn => ({ role: turn.role, content: turn.text })), { role: "user" as const, content }],
    ...(request.tools ? { tools: request.tools, stopWhen: isStepCount(request.maxSteps ?? 6) } : {}),
    reasoning: request.effort ?? credentials.effort,
    maxOutputTokens: request.maxOutputTokens,
    maxRetries: 0,
    timeout: request.timeoutMs ?? 45_000,
  });
  return { text, tokens: tokensOf(usage) };
}

const realDeps: Deps = { providers: () => usableProviders(), call: callModel, clock: () => Date.now(), record: recordAiUsage };

export async function askAssistant(request: AssistantRequest, deps: Deps = realDeps): Promise<AssistantResult> {
  const result = await askInTurn(request, deps);
  // With a fallback provider: the last attempt that used tokens is the one the count and its price go by.
  const spent = result.attempts.findLast(attempt => attempt.tokens) ?? result.attempts.at(-1);
  await deps.record?.({ task: request.task, personId: request.personId, answered: result.ok, model: spent?.model ?? null, tokens: spent?.tokens ?? null });
  return result;
}

async function askInTurn(request: AssistantRequest, deps: Deps): Promise<AssistantResult> {
  const attempts: AssistantAttempt[] = [];
  const providers = (await deps.providers().catch(() => [] as AiCredentials[])).filter(item => !request.only || item.provider === request.only);
  for (const credentials of providers) {
    const start = deps.clock();
    let tokens: AiTokens | undefined;
    try {
      const reply = await deps.call(credentials, request);
      tokens = reply.tokens;
      const text = reply.text.trim();
      if (!text) throw new ServiceError(502, "Jawaban penyedia kosong.");
      const ms = deps.clock() - start;
      attempts.push({ provider: credentials.provider, model: credentials.model, ok: true, ms, note: "", tokens });
      return { ok: true, text, provider: credentials.provider, model: credentials.model, ms, attempts };
    } catch (error) {
      const note = failureNote(error);
      attempts.push({ provider: credentials.provider, model: credentials.model, ok: false, ms: deps.clock() - start, note, tokens });
      console.warn(`[asisten-ai] ${credentials.provider} ${credentials.model}: ${note}`);
    }
  }
  return { ok: false, attempts, reason: attempts.length ? "Semua penyedia AI gagal menjawab." : "Belum ada penyedia AI yang siap. Atur di Super admin → Asisten AI." };
}

/* ---------- Tes from the admin page ---------- */

/** A 32×32 red square: the test asks its colour, which tells whether the model reads photos. */
const RED_SQUARE = "iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAIAAAD8GO2jAAAAKklEQVR4nGO4IydHU8QwasGoBaMWjFowasGoBaMWjFowasGoBaMWDBULAJI2YD1ZaHIvAAAAAElFTkSuQmCC";
const seconds = (ms: number) => `${(ms / 1000).toFixed(1).replace(".", ",")} dtk`;

type TestDeps = { credentials: (provider: AiProviderId) => Promise<AiCredentials>; call: Call; clock: () => number; record: typeof recordAiTest };
const realTestDeps: TestDeps = { credentials: provider => credentialsOf(provider), call: callModel, clock: () => Date.now(), record: recordAiTest };

/**
 * Tes: one small request to the saved model with the saved effort, with a photo first; when the photo is
 * refused, once more with text only, so the admin learns whether this model can read photos. Saved.
 */
export async function testProvider(provider: AiProviderId, deps: TestDeps = realTestDeps): Promise<{ ok: boolean; note: string }> {
  const credentials = await deps.credentials(provider);
  if (!credentials.model) throw new ServiceError(409, "Pilih model dulu, lalu simpan.");
  if (provider === "compatible" && !credentials.baseUrl) throw new ServiceError(409, "Isi alamat API dulu, lalu simpan.");
  const start = deps.clock();
  let result: { ok: boolean; note: string };
  try {
    const { text } = await deps.call(credentials, {
      instructions: "Kamu sedang dites oleh admin. Jawab dengan satu kata saja.",
      prompt: "Apa warna kotak di gambar ini?",
      images: [{ data: RED_SQUARE, mediaType: "image/png" }],
      maxOutputTokens: 4000,
      timeoutMs: 45_000,
    });
    const took = seconds(deps.clock() - start);
    result = /merah|red/i.test(text)
      ? { ok: true, note: `Tersambung dan bisa membaca gambar · ${took}` }
      : { ok: true, note: `Tersambung · ${took}. Jawaban tes gambar: "${text.trim().slice(0, 40)}"` };
  } catch (error) {
    const note = failureNote(error);
    result = { ok: false, note };
    if (note.startsWith("Permintaan ditolak")) {
      try {
        await deps.call(credentials, { instructions: "Kamu sedang dites oleh admin.", prompt: "Balas dengan kata OK.", maxOutputTokens: 4000, timeoutMs: 45_000 });
        result = { ok: true, note: `Tersambung, tapi model ini tidak bisa membaca gambar · ${seconds(deps.clock() - start)}` };
      } catch (second) { result = { ok: false, note: failureNote(second) }; }
    }
  }
  await deps.record(provider, result);
  return result;
}
