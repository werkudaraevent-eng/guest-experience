import "server-only";
import type { BingoGate } from "@/lib/main-wam/bingo";
import { setLock } from "./kunci";

/*
 * Buka and Tutup of the BNS game in Kendali BNS, Lapangan and Admin (owner, 30 Dec 2026). The same press as Kunci game
 * (kunci.ts), so the two never disagree; what it means next to the hours: pressInForce.
 */
export async function setBingoGate(state: BingoGate["state"]): Promise<void> {
  await setLock("night-bingo", state === "buka" ? "buka" : "kunci");
}
