import "server-only";
import { OUTSIDERS_TEXT, type UjiResetState } from "@/lib/main-wam/reset-uji";
import { ServiceError } from "../config";
import { createPrivilegedClient } from "../supabase/admin";
import { mwFail, mwMissing, type DbError } from "./errors";
import { controlKaraoke } from "./karaoke";

/*
 * Reset hasil uji (src/lib/main-wam/reset-uji.ts). The database does it in one transaction and refuses it outside mode
 * uji (mw_uji_reset, migration 202612290050), after copying every row it removes to mw_uji_resets. Karaoke's own Reset
 * then puts the performances back: its rule for the second round lives in one place.
 */

export const RESET_UJI_MIGRATION = "202612290050_main_wam_reset_uji.sql";
type Answer = { outsiders?: number; counts?: Record<string, number>; last?: string | null };

const stateOf = (data: unknown): UjiResetState => {
  const row = (data ?? {}) as Answer;
  return { migrated: true, outsiders: Number(row.outsiders) || 0, counts: row.counts ?? {}, last: row.last ?? null };
};

/** What a reset would clear now. Changes nothing. */
export async function ujiResetState(): Promise<UjiResetState> {
  const { data, error } = await createPrivilegedClient().rpc("mw_uji_reset", { p_run: false });
  if (error) {
    if (mwMissing(error as DbError)) return { migrated: false, outsiders: 0, counts: {}, last: null };
    mwFail(error as DbError, RESET_UJI_MIGRATION);
  }
  return stateOf(data);
}

export async function resetUji(by: string | null): Promise<UjiResetState> {
  const { error } = await createPrivilegedClient().rpc("mw_uji_reset", { p_run: true, p_by: by });
  if (error) {
    if (error.message === "MW_UJI_ONLY") throw new ServiceError(409, "Reset hasil uji hanya bisa selama WAM 2026 dalam mode uji. Tidak ada yang dihapus.");
    if (error.message === "MW_UJI_OUTSIDERS") throw new ServiceError(409, OUTSIDERS_TEXT(Number(error.details) || 1));
    mwFail(error as DbError, RESET_UJI_MIGRATION);
  }
  try { await controlKaraoke({ action: "reset" }, { testing: true }); }
  catch (cause) {
    console.error("main-wam: reset uji, Karaoke", cause);
    throw new ServiceError(503, "Hasil uji sudah bersih, tetapi urutan Karaoke belum kembali ke awal. Tekan Reset sekali lagi.");
  }
  return ujiResetState();
}
