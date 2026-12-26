import "server-only";
import { BINGO_SCHEDULE, type BingoHours } from "@/lib/main-wam/bingo";
import { gameOfSession } from "@/lib/main-wam/games";
import { isLive, sessionEnd } from "@/lib/main-wam/rundown";
import { shownSessions } from "./read";

/** When Night Bingo is played, from the published rundown, so moving the session moves the board, the panitia's screen and the TV. */
export async function bingoHours(): Promise<BingoHours> {
  try {
    const session = (await shownSessions()).data.filter(isLive).find(item => gameOfSession(item)?.key === "night-bingo");
    if (session) return { startsAt: session.startsAt, endsAt: sessionEnd(session) };
  } catch { /* the rundown cannot be read: the planned hours */ }
  return { startsAt: BINGO_SCHEDULE.start, endsAt: BINGO_SCHEDULE.end };
}
