/*
 * Klasemen kelompok WAM 2026: each kelompok's points per game, read from the database by
 * src/lib/server/main-wam/klasemen.ts. Pure; shared by the Klasemen, Beranda, BOD and Award Night screens.
 * Before any game is played every score is 0 (owner, 23 Dec 2026: no sample numbers outside Mode demo).
 */

/** momen: Momen posts and their gratitude bonus; karbon: Jejak karbon (the members' own points, counted for the team too). */
export type GroupScores = { gts: number; karaoke: number; bingo: number; wahana: number; misi: number; momen: number; karbon: number; adjustment: number };
export type GroupStanding = {
  id: string;
  number: number;
  name: string;
  members: { id: string; name: string; department: string }[];
  scores: GroupScores;
};

export const EMPTY_SCORES: GroupScores = { gts: 0, karaoke: 0, bingo: 0, wahana: 0, misi: 0, momen: 0, karbon: 0, adjustment: 0 };

export const standingTotal = (group: Pick<GroupStanding, "scores">): number =>
  group.scores.gts + group.scores.karaoke + group.scores.bingo + group.scores.wahana + group.scores.misi + group.scores.momen + group.scores.karbon + group.scores.adjustment;

/** Highest total first; a tie keeps the kelompok order (number). */
export function sortStandings<T extends Pick<GroupStanding, "scores" | "number">>(groups: readonly T[]): T[] {
  return [...groups].sort((a, b) => standingTotal(b) - standingTotal(a) || a.number - b.number);
}

/** Nothing scored yet (every kelompok at 0). */
export const noScoresYet = (groups: readonly Pick<GroupStanding, "scores">[]): boolean => groups.every(group => standingTotal(group) === 0);
