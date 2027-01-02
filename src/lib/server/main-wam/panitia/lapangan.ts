import "server-only";
import { fieldViewOf } from "@/lib/main-wam/access";
import {
  bingoItem, fieldRecaps, fieldReviews, fieldSessions, gameIsOn, gtsItems, karaokeItem, labItem, voteItem, wahanaItem,
  type FieldBoard, type FieldItem,
} from "@/lib/main-wam/lapangan";
import type { BingoLayar, WahanaLayar } from "@/lib/main-wam/layar";
import { activeTurn } from "@/lib/main-wam/karaoke";
import { REVIEW_STATUSES } from "@/lib/main-wam/misi/verify";
import type { MwSession } from "@/lib/main-wam/types";
import { labBoard } from "../ai-lab";
import { bingoHours, wahanaHours } from "../bingo-jam";
import { mwMissing } from "../errors";
import type { MainWamContext } from "../gate";
import { loadGtsControl } from "../gts";
import { karaokeControlView } from "../karaoke";
import { layarView } from "../layar";
import { shownSessions } from "../read";
import { recapsWaiting } from "../rekap";
import { spillNow } from "../spill";
import { voteBoard } from "../vote";
import { db } from "./common";
import { freeWaiting } from "../foto-bebas";
import { waitingCounts } from "./moderation";
import { openingsOf, type Opening, type OpenedGame } from "./pembuka";

/*
 * Reads the board behind the fifth tab (shapes and words: src/lib/main-wam/lapangan.ts). It asks the games' own
 * controls, so the board and a control never disagree. A part that cannot be read is named in `missing`; the rest shows.
 */

type Core = Omit<FieldBoard, "reviews"> & { waiting: { bingo: number; wahana: number }; openings: Map<string, Opening> };

/** How many mission photos wait for a person (the queue of Foto misi). */
async function missionsWaiting(): Promise<number> {
  const { count, error } = await db().from("mw_mission_completions").select("id", { count: "exact", head: true }).in("status", [...REVIEW_STATUSES]);
  if (error && !mwMissing(error)) throw new Error("missions");
  return count ?? 0;
}

async function readCore(now: Date): Promise<Core> {
  const missing: string[] = [];
  const read = async <T>(name: string, promise: Promise<T>): Promise<T | null> => {
    try { return await promise; } catch { missing.push(name); return null; }
  };
  const [rundown, gts, vote, karaoke, bingo, wahana, jatimPark, free, bns, recaps, lab] = await Promise.all([
    read("Rundown", shownSessions()), read("Games on Board", loadGtsControl(now)), read("Vote", voteBoard(now)), read("Karaoke Night", karaokeControlView()),
    read("BNS Bingo Thriller", layarView("night-bingo", now) as Promise<BingoLayar>), read("Jatim Park Time Bank Race", layarView("wahana", now) as Promise<WahanaLayar>), wahanaHours(now.getTime()),
    read("Foto wahana di luar daftar", freeWaiting()),
    // The live view is shared for a few seconds; the button's answer has to show at once.
    bingoHours(now.getTime()),
    read("Rekap game", recapsWaiting(now.getTime())),
    read("AI Lab", Promise.all([labBoard(now), spillNow()])),
  ]);
  const sessions: MwSession[] = rundown?.data ?? [];
  const on = (game: FieldItem["game"]) => gameIsOn(sessions, game, now);
  const items = [
    ...(gts ? gtsItems(gts, on("guess-the-spot")) : []),
    ...(karaoke ? [karaokeItem(karaoke, on("karaoke"))] : []),
    ...(vote ? [voteItem(vote, on("vote"))] : []),
    ...(lab ? [labItem(lab[0], !!lab[1], on("ai-lab"), now)] : []),
    ...(bingo ? [bingoItem({ ...bingo, ...(bingo.sample ? {} : bns) }, now)] : []),
    ...(wahana ? [wahanaItem(wahana, jatimPark, now)] : []),
  ];

  // Who opened what is open: a game and a vote by their own id, Karaoke by the performance being scored.
  const scored = karaoke?.live.voting ? activeTurn(karaoke.turns, karaoke.live)?.id : undefined;
  const open = items.filter(item => item.state === "terbuka").flatMap((item): { game: OpenedGame; id: string }[] =>
    item.game === "karaoke" ? (scored ? [{ game: "karaoke", id: scored }] : []) : item.game === "guess-the-spot" || item.game === "vote" ? [{ game: item.game, id: item.key.slice(item.game.length + 1) }] : []);
  const found = await openingsOf(open).catch(() => new Map<string, Opening>());
  const openings = new Map(open.map(({ game, id }) => [game === "karaoke" ? "karaoke" : `${game}:${id}`, found.get(`${game}:${id}`) ?? { name: null, at: "" }]));

  return {
    now: now.toISOString(), ...fieldSessions(sessions, now), items, recaps: fieldRecaps(recaps ?? []), missing, openings,
    sample: Boolean(gts?.sample || vote?.demo || karaoke?.demo),
    waiting: { bingo: (bingo?.waiting ?? 0) + (free?.bns ?? 0), wahana: (wahana?.waiting ?? 0) + (free?.jtp1 ?? 0) },
  };
}

/** Everyone who runs the event asks every few seconds: one read is shared for a moment on this server. */
const CACHE_MS = 5_000;
let shared: { at: number; core: Promise<Core> } | null = null;
export const clearFieldCache = () => { shared = null; };

/** The board for this person: Monitoring also says who opened what. `fresh` right after a button, so the change shows at once. */
export async function fieldBoard(context: MainWamContext, now = new Date(), fresh = false): Promise<FieldBoard> {
  if (fresh || !shared || now.getTime() - shared.at >= CACHE_MS || now.getTime() < shared.at) {
    const mine = { at: now.getTime(), core: readCore(now) };
    shared = mine;
    mine.core.catch(() => { if (shared === mine) shared = null; });
  }
  const [core, reports, missions] = await Promise.all([
    shared.core, waitingCounts(context.viewer), context.settings.modules.misi ? missionsWaiting().catch(() => null) : 0,
  ]);
  const { openings, waiting, ...board } = core;
  const monitoring = fieldViewOf(context.viewer) === "monitoring";
  return {
    ...board,
    now: now.toISOString(),
    items: monitoring ? board.items.map(item => { const by = openings.get(item.key); return by ? { ...item, opener: { name: by.name, at: by.at || null } } : item; }) : board.items,
    reviews: fieldReviews({ momen: reports.photos + reports.comments, misi: missions ?? 0, ...waiting }),
    missing: missions === null ? [...board.missing, "Foto misi"] : board.missing,
  };
}
