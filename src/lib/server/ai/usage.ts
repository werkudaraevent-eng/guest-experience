import "server-only";
import { createHmac } from "node:crypto";
import { after } from "next/server";
import type { AiTokens } from "@/lib/ai/prices";
import type { AiTask } from "@/lib/ai/tasks";
import { AI_USAGE_DAYS, aiUsageOf, NO_AI_USAGE, type AiUsage } from "@/lib/main-wam/admin/ai-usage";
import { rateLimitSecret } from "../config";
import { mwFail, mwMissing, type DbError } from "../main-wam/errors";
import { createPrivilegedClient } from "../supabase/admin";

/*
 * Pemakaian AI (src/lib/main-wam/admin/ai-usage.ts): one row per call to the assistant, written by the assistant itself so
 * every task is counted. Only counts: what was asked, shown or answered never comes here, and a person is a keyed hash.
 * The table is still called mw_moxy_usage: it began with Moxy's questions (30 Dec 2026).
 */

export const AI_USAGE_MIGRATION = "202612310060_main_wam_ai_usage.sql";

/** `personId` only for tasks whose people are counted (Moxy). */
export type AiCallUsage = { task: AiTask; personId?: string; answered: boolean; model: string | null; tokens: AiTokens | null };

/** The same person gives the same hash, and the hash cannot be turned back into a person without the server's secret. */
export const askerHash = (personId: string) => createHmac("sha256", rateLimitSecret()).update(`moxy-usage\0${personId}`).digest("hex");

/** Writes one row. Never throws: counting must not cost anyone their answer. */
export async function saveAiUsage(call: AiCallUsage): Promise<void> {
  try {
    const { error } = await createPrivilegedClient().from("mw_moxy_usage").insert({
      task: call.task, asker: call.personId ? askerHash(call.personId) : null, answered: call.answered, model: call.model,
      input_tokens: call.tokens?.input ?? 0, cache_read_tokens: call.tokens?.cacheRead ?? 0,
      cache_write_tokens: call.tokens?.cacheWrite ?? 0, output_tokens: call.tokens?.output ?? 0,
    });
    if (error && !mwMissing(error as DbError)) console.warn(`[asisten-ai] pemakaian tidak tercatat (${error.code ?? "tanpa kode"})`);
  } catch { console.warn("[asisten-ai] pemakaian tidak tercatat"); }
}

/** Counts the call after the response has been sent, so nobody waits for it. */
export async function recordAiUsage(call: AiCallUsage): Promise<void> {
  const save = () => saveAiUsage(call);
  try { after(save); } catch { await save(); }
}

/** The last 30 days for Admin; `migrated: false` before the migration has run. */
export async function readAiUsage(): Promise<AiUsage> {
  const { data, error } = await createPrivilegedClient().rpc("mw_ai_usage_summary", { p_days: AI_USAGE_DAYS });
  if (error) {
    if (mwMissing(error as DbError)) return { ...NO_AI_USAGE, migrated: false };
    mwFail(error as DbError, AI_USAGE_MIGRATION);
  }
  return aiUsageOf(data);
}
