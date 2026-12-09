import "server-only";
import { lookup } from "node:dns/promises";
import { createAnthropic } from "@ai-sdk/anthropic";
import { createGoogle } from "@ai-sdk/google";
import { createOpenAI } from "@ai-sdk/openai";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { APICallError, RetryError, type LanguageModel } from "ai";
import { baseUrlProblem, isPrivateAddress } from "@/lib/ai/settings";
import { ServiceError } from "../config";
import type { AiCredentials } from "./store";

/*
 * Asisten AI: from saved credentials to a model the AI SDK can call, the list of a provider's models
 * (read with the saved key), and the plain words for a provider's failure. No key ever goes into a
 * message: a failure is described only by its kind and HTTP status.
 */

/** The model of one provider, built for one call (keys are not kept in memory between requests). */
export function languageModelFor(credentials: AiCredentials, fetcher?: typeof fetch): LanguageModel {
  const { provider, apiKey, model, baseUrl } = credentials;
  const fetch = fetcher;
  switch (provider) {
    case "anthropic": return createAnthropic({ apiKey, fetch })(model);
    case "google": return createGoogle({ apiKey, fetch })(model);
    case "openai": return createOpenAI({ apiKey, fetch })(model);
    case "compatible": return createOpenAICompatible({ name: "lainnya", baseURL: baseUrl, apiKey, fetch })(model);
  }
}

/** Lainnya: the address must still be on the internet when it is called (its name could point elsewhere since it was saved). */
export async function assertPublicBaseUrl(baseUrl: string): Promise<void> {
  const problem = baseUrlProblem(baseUrl);
  if (problem) throw new ServiceError(400, problem);
  const host = new URL(baseUrl).hostname;
  const addresses = await lookup(host, { all: true }).catch(() => { throw new ServiceError(502, "Alamat API Lainnya tidak ditemukan. Periksa alamatnya."); });
  if (addresses.some(entry => isPrivateAddress(entry.address))) throw new ServiceError(400, "Alamat API Lainnya mengarah ke jaringan dalam, jadi tidak dipakai.");
}

/** The kind of a failure in plain words, with the HTTP status when there is one. Never the response body. */
export function failureNote(error: unknown): string {
  const cause = RetryError.isInstance(error) ? error.lastError : error;
  if (cause instanceof ServiceError) return cause.message;
  if (cause instanceof Error && (cause.name === "TimeoutError" || cause.name === "AbortError")) return "Waktu habis, penyedia tidak menjawab.";
  const status = APICallError.isInstance(cause) ? cause.statusCode : undefined;
  if (status === 401 || status === 403) return `Kunci ditolak penyedia (${status}). Periksa atau ganti kuncinya.`;
  if (status === 402) return "Saldo atau kredit di penyedia habis (402).";
  if (status === 404) return "Model tidak ditemukan (404). Pilih model lain.";
  if (status === 408 || status === 504) return `Waktu habis, penyedia tidak menjawab (${status}).`;
  if (status === 429) return "Kuota atau batas pemakaian habis (429). Coba lagi nanti atau naikkan batasnya.";
  if (status === 400 || status === 413 || status === 422) return `Permintaan ditolak penyedia (${status}). Model ini mungkin tidak bisa membaca gambar atau effort ini.`;
  if (status && status >= 500) return `Server penyedia sedang bermasalah (${status}).`;
  return "Penyedia tidak bisa dihubungi.";
}

const NOT_CHAT = /embed|tts|whisper|dall-e|audio|realtime|transcribe|moderation|image-gen|search|davinci|babbage|sora|computer-use|^text-|^gpt-image/i;
type ListedModel = { id: string; created?: number };

async function getJson(url: string, headers: Record<string, string>, fetcher: typeof fetch): Promise<unknown> {
  const response = await fetcher(url, { headers, cache: "no-store", signal: AbortSignal.timeout(10_000) });
  if (!response.ok) throw new APICallError({ message: "list models", url, requestBodyValues: {}, statusCode: response.status, isRetryable: false });
  return response.json();
}

/** The models a saved key can use, newest first when the provider says so. */
export async function listModels(credentials: Pick<AiCredentials, "provider" | "apiKey" | "baseUrl">, fetcher: typeof fetch = fetch): Promise<string[]> {
  const { provider, apiKey, baseUrl } = credentials;
  let listed: ListedModel[] = [];
  try {
    if (provider === "anthropic") {
      const body = await getJson("https://api.anthropic.com/v1/models?limit=1000", { "x-api-key": apiKey, "anthropic-version": "2023-06-01" }, fetcher) as { data?: { id: string }[] };
      listed = (body.data ?? []).map(item => ({ id: item.id }));
    } else if (provider === "google") {
      const body = await getJson("https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000", { "x-goog-api-key": apiKey }, fetcher) as { models?: { name: string; supportedGenerationMethods?: string[] }[] };
      listed = (body.models ?? []).filter(item => item.supportedGenerationMethods?.includes("generateContent")).map(item => ({ id: item.name.replace(/^models\//, "") }));
    } else {
      if (provider === "compatible") await assertPublicBaseUrl(baseUrl);
      const root = provider === "openai" ? "https://api.openai.com/v1" : baseUrl;
      const body = await getJson(`${root}/models`, { Authorization: `Bearer ${apiKey}` }, fetcher) as { data?: { id: string; created?: number }[] };
      listed = (body.data ?? []).map(item => ({ id: item.id, created: item.created }));
      if (provider === "openai") listed.sort((a, b) => (b.created ?? 0) - (a.created ?? 0));
    }
  } catch (error) {
    throw new ServiceError(502, `Daftar model tidak bisa dimuat. ${failureNote(error)}`);
  }
  const ids = listed.map(item => item.id).filter(id => typeof id === "string" && id !== "" && !(provider === "openai" && NOT_CHAT.test(id)));
  return [...new Set(ids)].slice(0, 300);
}
