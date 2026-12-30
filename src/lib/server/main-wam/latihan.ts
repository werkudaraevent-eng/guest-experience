import "server-only";
import { parsePractices, PRACTICE_REFUSED, type PracticeGame, type Practices } from "@/lib/main-wam/latihan";
import { isSupabaseConfigured, ServiceError } from "../config";
import { createPrivilegedClient } from "../supabase/admin";
import { mwFail, mwMissing, type DbError } from "./errors";

/*
 * Where a practice is kept (table mw_latihan, migration 202612300030; rules: src/lib/main-wam/latihan.ts). Starting and
 * wiping are one transaction in the database each; when they may happen is decided in kunci.ts.
 */

const MIGRATION = "202612300030_main_wam_latihan.sql";

let last: Practices = {};
/** The practices not wiped yet; none before the migration. Never throws: a read that fails answers what the last one found, so the settings it comes with never fail for it. */
export async function readPractices(): Promise<Practices> {
  if (!isSupabaseConfigured()) return {};
  try {
    const { data, error } = await createPrivilegedClient().from("mw_latihan").select("game,started_at,ends_at").is("ended_at", null).limit(20);
    if (error && !mwMissing(error)) return last;
    return (last = error || !Array.isArray(data) ? {} : parsePractices(data));
  } catch { return last; }
}

export async function startPractice(game: PracticeGame, by: string | null, until: number): Promise<void> {
  const { error } = await createPrivilegedClient().rpc("mw_latihan_mulai", { p_game: game, p_by: by, p_until: new Date(until).toISOString() });
  if (!error) return;
  if (/MW_LATIHAN_ISI/.test(error.message ?? "")) throw new ServiceError(409, PRACTICE_REFUSED.berisi);
  // Two panitia at the same moment: it runs, which is what both asked for.
  if (error.code !== "23505") mwFail(error as DbError, MIGRATION);
}

/** Wipes a practice and sets its game back; nothing when it already was. `cut`: since when participants could get in, if that is earlier than now. */
export async function endPractice(game: PracticeGame, by: string | null = null, cut?: number): Promise<void> {
  const { error } = await createPrivilegedClient().rpc("mw_latihan_selesai", { p_game: game, p_by: by, p_cut: cut === undefined ? null : new Date(cut).toISOString() });
  if (error) mwFail(error as DbError, MIGRATION);
}
