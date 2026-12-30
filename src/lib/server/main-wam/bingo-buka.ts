import "server-only";
import { bingoGateInForce, isBingoGate, type BingoGate } from "@/lib/main-wam/bingo";
import { databaseError } from "../http";
import { createPrivilegedClient } from "../supabase/admin";

/*
 * The door of the BNS game (owner, 30 Dec 2026: "berikan juga tombol buka tutup nya di admin dan panitia nya"): the last
 * press of Buka or Tutup, one row of pw_settings, no migration. What it means next to the hours: bingoGateInForce.
 */
const KEY = "mwb_bns_pintu";
const db = () => createPrivilegedClient();

/** The press that still counts, or null: the hours decide. A read that fails leaves it to the hours too. */
export async function readBingoGate(hours: { startsAt: string; endsAt: string }, now = Date.now()): Promise<BingoGate | null> {
  try {
    const { data, error } = await db().from("pw_settings").select("value").eq("key", KEY).maybeSingle();
    const value = error ? null : (data as { value?: unknown } | null)?.value;
    return isBingoGate(value) ? bingoGateInForce({ state: value.state, at: value.at }, hours, now) : null;
  } catch { return null; }
}

/** `by`: the panitia's id; null from Admin. */
export async function setBingoGate(state: BingoGate["state"], by: string | null, now = new Date()): Promise<void> {
  const at = now.toISOString();
  const { error } = await db().from("pw_settings").upsert({ key: KEY, value: { state, at, by }, updated_at: at }, { onConflict: "key" });
  if (error) databaseError(error);
}
