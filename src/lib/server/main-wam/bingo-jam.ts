import "server-only";
import { BINGO_SCHEDULE, type BingoHours } from "@/lib/main-wam/bingo";
import { gameOfSession, type SessionGame } from "@/lib/main-wam/games";
import { isLive, sessionEnd } from "@/lib/main-wam/rundown";
import { readBingoGate } from "./bingo-buka";
import { shownSessions } from "./read";

/** When a game is played, from the published rundown; null without a session for it, or when the rundown cannot be read. */
export async function gameHours(key: SessionGame["key"]): Promise<{ startsAt: string; endsAt: string } | null> {
  try {
    const session = (await shownSessions()).data.filter(isLive).find(item => gameOfSession(item)?.key === key);
    return session ? { startsAt: session.startsAt, endsAt: sessionEnd(session) } : null;
  } catch {
    return null;
  }
}

/** Night Bingo's hours: moving its session moves the board, the panitia's screen and the TV. Without one, the planned hours. With the panitia's Buka or Tutup while it counts. */
export async function bingoHours(now = Date.now()): Promise<BingoHours> {
  const hours = (await gameHours("night-bingo")) ?? { startsAt: BINGO_SCHEDULE.start, endsAt: BINGO_SCHEDULE.end };
  return { ...hours, gate: await readBingoGate(hours, now) };
}
