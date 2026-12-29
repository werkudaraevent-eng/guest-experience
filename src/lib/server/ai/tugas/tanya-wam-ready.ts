import "server-only";
import { activeOf } from "@/lib/ai/settings";
import { loadAiPrompt } from "../../main-wam/misi/ai-verifier";
import { sharedRead } from "../../shared-read";
import { readAiSettings } from "../store";

/** The same for everyone, so one read for all who ask within a few seconds; only the answer is kept, no key. */
const ready = sharedRead(async () => {
  const [settings, prompt] = await Promise.all([readAiSettings(), loadAiPrompt("tanya_wam")]);
  return prompt.enabled && activeOf(settings) !== null;
});

/**
 * Whether Tanya AI can answer: an AI provider is ready (Super admin → Asisten AI) and Admin WAM has the task on.
 * Its button on Beranda and its row in Panduan dan bantuan show only then. Kept apart from tanya-wam.ts so the
 * pages do not load the tools. Never throws.
 */
export async function tanyaWamReady(): Promise<boolean> {
  try { return await ready(); } catch { return false; }
}
