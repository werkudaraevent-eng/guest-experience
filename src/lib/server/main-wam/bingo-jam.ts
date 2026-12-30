import "server-only";
import { BINGO_SCHEDULE, type BingoHours } from "@/lib/main-wam/bingo";
import { gameOfSession, type SessionGame } from "@/lib/main-wam/games";
import { pressInForce, type LockHours } from "@/lib/main-wam/kunci";
import { practising } from "@/lib/main-wam/latihan";
import { isLive, sessionEnd } from "@/lib/main-wam/rundown";
import { shownSessions } from "./read";
import { readMainWamSettings } from "./settings";

/** When a game is played, from the published rundown; null without a session for it, or when the rundown cannot be read. */
export async function gameHours(key: SessionGame["key"]): Promise<{ startsAt: string; endsAt: string } | null> {
  try {
    const session = (await shownSessions()).data.filter(isLive).find(item => gameOfSession(item)?.key === key);
    return session ? { startsAt: session.startsAt, endsAt: sessionEnd(session) } : null;
  } catch {
    return null;
  }
}

/** The panitia's press from Kunci game as the photo games read it, or null: the hours decide. In a practice Kunci keeps only the participants out, at the door (lockOf). */
async function gateOf(game: "night-bingo" | "wahana", hours: LockHours, now: number): Promise<BingoHours["gate"]> {
  const settings = await readMainWamSettings();
  if (practising(settings, game, now)) return null;
  const press = pressInForce(settings.moduleConfig?.kunci?.[game], hours, now);
  return press && { state: press.state === "buka" ? "buka" : "tutup", at: press.at };
}

/** The Time Bank Race's hours, with the panitia's Buka or Kunci while it counts; null without its session. */
export async function wahanaHours(now = Date.now()): Promise<BingoHours | null> {
  const hours = await gameHours("wahana");
  return hours && { ...hours, gate: await gateOf("wahana", hours, now) };
}

/** Night Bingo's hours: moving its session moves the board, the panitia's screen and the TV. Without one, the planned hours. With the panitia's Buka or Tutup while it counts. */
export async function bingoHours(now = Date.now()): Promise<BingoHours> {
  const hours = (await gameHours("night-bingo")) ?? { startsAt: BINGO_SCHEDULE.start, endsAt: BINGO_SCHEDULE.end };
  return { ...hours, gate: await gateOf("night-bingo", hours, now) };
}
