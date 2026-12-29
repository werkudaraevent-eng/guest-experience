/*
 * Klasemen kelompok WAM 2026: each kelompok's points per game, read from the database by
 * src/lib/server/main-wam/klasemen.ts. Pure; shared by the Klasemen, Beranda, BOD and Award Night screens.
 * Before any game is played every score is 0 (owner, 23 Dec 2026: no sample numbers outside Mode demo).
 */

/**
 * What each person earns alone (Guess the Spot, Misi mandiri, Momen, Jejak karbon) reaches the team as the average of
 * ALL its members (owner, 26 Dec 2026), so 9 and 10 people weigh the same and a member who did nothing counts as 0.
 * What a team does together (Karaoke, Night Bingo, Wahana, a judged vote, WAM Olympics, Misi kelompok) counts in full. `total`: the members' points added up.
 */
export const teamAverage = (total: number, members: number): number => (members > 0 ? Math.round(total / members) : 0);

/** momen: Momen posts and their gratitude bonus; karbon: Jejak karbon (both the members' own points, as their average); olympics: WAM Olympics' juara umum. */
export type GroupScores = { gts: number; karaoke: number; bingo: number; wahana: number; vote: number; misi: number; momen: number; karbon: number; olympics: number; adjustment: number };
export type GroupStanding = {
  id: string;
  number: number;
  name: string;
  members: { id: string; name: string; department: string }[];
  scores: GroupScores;
};

export const EMPTY_SCORES: GroupScores = { gts: 0, karaoke: 0, bingo: 0, wahana: 0, vote: 0, misi: 0, momen: 0, karbon: 0, olympics: 0, adjustment: 0 };

export const standingTotal = (group: Pick<GroupStanding, "scores">): number =>
  group.scores.gts + group.scores.karaoke + group.scores.bingo + group.scores.wahana + group.scores.vote + group.scores.misi + group.scores.momen + group.scores.karbon + group.scores.olympics + group.scores.adjustment;

/** Highest total first; a tie keeps the kelompok order (number). */
export function sortStandings<T extends Pick<GroupStanding, "scores" | "number">>(groups: readonly T[]): T[] {
  return [...groups].sort((a, b) => standingTotal(b) - standingTotal(a) || a.number - b.number);
}

/** Nothing scored yet (every kelompok at 0). */
export const noScoresYet = (groups: readonly Pick<GroupStanding, "scores">[]): boolean => groups.every(group => standingTotal(group) === 0);
