import "server-only";
import { createHmac } from "node:crypto";
import { after } from "next/server";
import type { AiTokens } from "@/lib/ai/prices";
import { MOXY_USAGE_DAYS, moxyUsageOf, NO_MOXY_USAGE, type MoxyUsage } from "@/lib/main-wam/admin/moxy-usage";
import { rateLimitSecret } from "../config";
import { createPrivilegedClient } from "../supabase/admin";
import { mwFail, mwMissing, type DbError } from "./errors";

/*
 * Pemakaian Moxy (src/lib/main-wam/admin/moxy-usage.ts): one row per question that reached Moxy, for the card in
 * Verifikasi AI. Only counts: the question and the answer never come here, and the person is a keyed hash.
 */

export const MOXY_USAGE_MIGRATION = "202612300020_main_wam_moxy_usage.sql";

export type MoxyQuestion = { personId: string; answered: boolean; model: string | null; tokens: AiTokens | null };

/** The same person gives the same hash, and the hash cannot be turned back into a person without the server's secret. */
export const askerHash = (personId: string) => createHmac("sha256", rateLimitSecret()).update(`moxy-usage\0${personId}`).digest("hex");

/** Writes one row. Never throws: counting must not cost anyone their answer. */
export async function saveMoxyQuestion(question: MoxyQuestion): Promise<void> {
  try {
    const { error } = await createPrivilegedClient().from("mw_moxy_usage").insert({
      asker: askerHash(question.personId), answered: question.answered, model: question.model,
      input_tokens: question.tokens?.input ?? 0, cache_read_tokens: question.tokens?.cacheRead ?? 0,
      cache_write_tokens: question.tokens?.cacheWrite ?? 0, output_tokens: question.tokens?.output ?? 0,
    });
    if (error && !mwMissing(error as DbError)) console.warn(`main-wam: pemakaian Moxy tidak tercatat (${error.code ?? "tanpa kode"})`);
  } catch { console.warn("main-wam: pemakaian Moxy tidak tercatat"); }
}

/** Counts the question after the answer has been sent, so nobody waits for it. */
export async function recordMoxyQuestion(question: MoxyQuestion): Promise<void> {
  const save = () => saveMoxyQuestion(question);
  try { after(save); } catch { await save(); }
}

/** The last 30 days for Admin; `migrated: false` before the migration has run. */
export async function readMoxyUsage(): Promise<MoxyUsage> {
  const { data, error } = await createPrivilegedClient().rpc("mw_moxy_usage_summary", { p_days: MOXY_USAGE_DAYS });
  if (error) {
    if (mwMissing(error as DbError)) return { ...NO_MOXY_USAGE, migrated: false };
    mwFail(error as DbError, MOXY_USAGE_MIGRATION);
  }
  return moxyUsageOf(data);
}
