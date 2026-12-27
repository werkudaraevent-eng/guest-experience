import "server-only";
import { parseScene, parseSnapshot, type AwardScene, type ScoreSnapshot } from "@/lib/main-wam/award-night";
import { ServiceError } from "../config";
import { createPrivilegedClient } from "../supabase/admin";
import { mwFail, mwMissing, type DbError } from "./errors";

/*
 * The lock on the Klasemen (mw_award_night_state, migration 202612270010). Read by klasemen.ts before it counts, so
 * every screen that shows the ranking follows it. Before the migration there is no lock. A read that fails throws:
 * better no ranking for a moment than one that is not the locked one.
 */
export const LOCK_MIGRATION = "202612270010_main_wam_kunci_skor.sql";
export type AwardState = { migrated: boolean; lock: { at: string; by: string | null; snapshot: ScoreSnapshot } | null; scene: AwardScene };

export async function awardState(): Promise<AwardState> {
  const { data, error } = await createPrivilegedClient().from("mw_award_night_state")
    .select("scores_locked_at,scores_locked_by,scores_snapshot,screen").eq("id", 1).maybeSingle();
  if (error) {
    if (mwMissing(error as DbError)) return { migrated: false, lock: null, scene: { kind: "kosong" } };
    mwFail(error as DbError, LOCK_MIGRATION);
  }
  const row = data as { scores_locked_at: string | null; scores_locked_by: string | null; scores_snapshot: unknown; screen: string } | null;
  const scene = parseScene(row?.screen);
  if (!row?.scores_locked_at) return { migrated: true, lock: null, scene };
  const snapshot = parseSnapshot(row.scores_snapshot);
  if (!snapshot) throw new ServiceError(503, "Skor yang dikunci belum bisa dibaca. Coba lagi sebentar lagi.");
  return { migrated: true, lock: { at: row.scores_locked_at, by: row.scores_locked_by, snapshot }, scene };
}
