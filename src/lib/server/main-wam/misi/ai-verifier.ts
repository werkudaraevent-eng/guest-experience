import "server-only";
import { DEFAULT_AI_PROMPTS, type AiPromptConfig, type AiPromptTask } from "@/lib/main-wam/admin/ai-prompts";
import type { VerifierResult } from "@/lib/main-wam/misi/verify";
import { askAssistant } from "@/lib/server/ai/assistant";
import { createPrivilegedClient } from "../../supabase/admin";
import type { VerifierInput } from "./verifier";

const db = () => createPrivilegedClient();

/**
 * Load one saved prompt configuration from `mw_ai_prompts`, falling back gracefully
 * to `DEFAULT_AI_PROMPTS` when the table is not yet migrated or has no custom row.
 */
export async function loadAiPrompt(taskKey: AiPromptTask): Promise<AiPromptConfig> {
  const fallback = DEFAULT_AI_PROMPTS[taskKey];
  try {
    const { data, error } = await db()
      .from("mw_ai_prompts")
      .select("task_key,enabled,system_prompt,auto_pass_pct,review_pct,updated_at,updated_by")
      .eq("task_key", taskKey)
      .maybeSingle();
    if (error || !data) return fallback;
    const row = data as { enabled?: boolean; system_prompt?: string; auto_pass_pct?: number; review_pct?: number; updated_at?: string | null; updated_by?: string | null };
    return {
      ...fallback,
      enabled: row.enabled ?? fallback.enabled,
      systemPrompt: row.system_prompt?.trim() ? row.system_prompt : fallback.systemPrompt,
      autoPassPct: typeof row.auto_pass_pct === "number" ? row.auto_pass_pct : fallback.autoPassPct,
      reviewPct: typeof row.review_pct === "number" ? row.review_pct : fallback.reviewPct,
      updatedAt: row.updated_at ?? null,
      updatedBy: row.updated_by ?? null,
    };
  } catch {
    return fallback;
  }
}

/** Parse a model JSON verdict safely; any malformed output falls back to "ragu". */
export function parseVerdictJson(raw: string, autoPassPct = 85, reviewPct = 50): VerifierResult {
  try {
    const match = raw.match(/\{[\s\S]*\}/);
    if (!match) throw new Error("no json");
    const parsed = JSON.parse(match[0]) as { putusan?: string; skor?: number; alasan?: unknown };
    const skor = typeof parsed.skor === "number" ? Math.max(0, Math.min(100, Math.round(parsed.skor))) : undefined;
    const alasan = Array.isArray(parsed.alasan) ? parsed.alasan.map(String).slice(0, 5) : [];
    if (typeof skor === "number") {
      if (skor >= autoPassPct) return { putusan: "lolos", skor, alasan };
      if (skor >= reviewPct) return { putusan: "ragu", skor, alasan };
      return { putusan: "gagal", skor, alasan };
    }
    if (parsed.putusan === "lolos" || parsed.putusan === "gagal" || parsed.putusan === "ragu") {
      return { putusan: parsed.putusan, alasan };
    }
  } catch {
    // Fall through to safe manual review.
  }
  return { putusan: "ragu", alasan: ["Hasil AI belum pasti. Menunggu tinjauan panitia."] };
}

/**
 * Verify a WAM 2026 photo using the central AI provider keys configured in Super Admin -> Asisten AI
 * and the editable system prompt from Admin WAM 2026 -> Verifikasi AI.
 */
export async function runSuperAdminAiVerifier(taskKey: AiPromptTask, input: VerifierInput): Promise<VerifierResult> {
  const config = await loadAiPrompt(taskKey);
  if (!config.enabled) {
    return { putusan: "ragu", alasan: ["Verifikasi AI dimatikan untuk tugas ini. Menunggu tinjauan panitia."] };
  }
  const url = await input.foto.address();
  if (!url) {
    return { putusan: "ragu", alasan: ["Alamat foto belum tersedia. Menunggu tinjauan panitia."] };
  }
  const prompt = [
    `Tugas: ${config.label}`,
    `Judul: ${input.misi.title}`,
    `Deskripsi: ${input.misi.description}`,
    `Jumlah tag peserta: ${input.tag.length}`,
    input.lokasi?.distanceM != null ? `Jarak ke titik: ${Math.round(input.lokasi.distanceM)} m` : "",
  ].filter(Boolean).join("\n");

  const answer = await askAssistant({
    task: taskKey === "tanya_wam" ? "moxy" : taskKey,
    instructions: config.systemPrompt,
    prompt,
    images: [{ data: new URL(url), mediaType: "image/jpeg" }],
    maxOutputTokens: 300,
  });
  if (!answer.ok) {
    return { putusan: "ragu", alasan: ["Penyedia AI belum tersedia. Menunggu tinjauan panitia."] };
  }
  return parseVerdictJson(answer.text, config.autoPassPct, config.reviewPct);
}
