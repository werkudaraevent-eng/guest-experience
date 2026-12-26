import "server-only";
import { mwMissing } from "../errors";
import { mainWamPeople } from "../people";
import { db } from "./common";

/*
 * Who opened a game last (mw_game_openings, migration 202612260022), for Monitoring. It never stands in the way of the
 * game itself: a name that cannot be saved or read is only left out ("Pembuka tidak tercatat").
 */

export type OpenedGame = "guess-the-spot" | "vote" | "karaoke";
export type Opening = { name: string | null; at: string };

const keyOf = (game: OpenedGame, id: string) => `${game}:${id}`;

/** After the game's own control opened it, with the moment it wrote as its opening time. Never throws. */
export async function recordOpening(game: OpenedGame, subjectId: string, openedBy: string, at: Date): Promise<void> {
  try {
    const { error } = await db().from("mw_game_openings").upsert({ game, subject_id: subjectId, opened_by: openedBy, opened_at: at.toISOString() }, { onConflict: "game,subject_id" });
    if (error) console.warn(mwMissing(error) ? "main-wam: menunggu migrasi 202612260022_main_wam_pembuka_game.sql" : "main-wam: pembuka game tidak tersimpan");
  } catch {
    console.warn("main-wam: pembuka game tidak tersimpan");
  }
}

/**
 * Who opened these open games, by "game:id". A game or a vote opened again somewhere else (Admin WAM 2026) carries a
 * newer opening time than the name saved here, so that name is not shown for it. Empty before the migration.
 */
export async function openingsOf(open: readonly { game: OpenedGame; id: string }[]): Promise<Map<string, Opening>> {
  const out = new Map<string, Opening>();
  if (!open.length) return out;
  const { data, error } = await db().from("mw_game_openings").select("game,subject_id,opened_by,opened_at").in("subject_id", open.map(item => item.id));
  if (error || !data?.length) return out;
  const idsOf = (game: OpenedGame) => open.filter(item => item.game === game).map(item => item.id);
  const startsOf = async (table: string, ids: string[]) =>
    (ids.length ? (await db().from(table).select("id,opens_at").in("id", ids)).data ?? [] : []) as { id: string; opens_at: string | null }[];
  const [gts, votes, people] = await Promise.all([startsOf("mw_gts_sessions", idsOf("guess-the-spot")), startsOf("mw_vote_sessions", idsOf("vote")), mainWamPeople()]);
  const startedAt = new Map([...gts, ...votes].map(row => [row.id, Date.parse(row.opens_at ?? "")]));
  for (const row of data as { game: OpenedGame; subject_id: string; opened_by: string | null; opened_at: string }[]) {
    if (row.game !== "karaoke" && startedAt.get(row.subject_id) !== Date.parse(row.opened_at)) continue;
    out.set(keyOf(row.game, row.subject_id), { name: (row.opened_by && people.get(row.opened_by)?.name) || null, at: row.opened_at });
  }
  return out;
}
