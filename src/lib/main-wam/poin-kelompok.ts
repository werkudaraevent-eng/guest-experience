import { BINGO_FULL_POINTS, BINGO_LINE_POINTS, BINGO_LINES, bingoSize, type BingoSize } from "./bingo";
import { CLUE_WORTH } from "./gts-clue";

/*
 * Poin kelompok (owner, 29 Dec 2026): what a peserta reads about how the team's points are counted. The numbers come
 * from what Admin saved (src/lib/server/main-wam/poin-kelompok.ts); how each source counts is the Klasemen's own rule
 * (src/lib/server/main-wam/klasemen.ts): done together counts in full, done alone counts as the average of all members.
 * Pure: shared by the server, the screen and the preview.
 */

/** Lowest and highest points of one item (a ride, a mission). */
export type PointRange = { min: number; max: number };

export type TeamPointSources = {
  /** BNS DOSE Experience: one photo mission, a line, the full board, and all of it together. Null while the board is empty. */
  bingo: { size: BingoSize; cell: PointRange; line: number; full: number; max: number } | null;
  /** The Time Bank Race: one ride. */
  rides: PointRange | null;
  /** Photos of rides outside the app's list, at BNS and at Jatim Park 1: one ride, and how many count at each. Null before its migration. */
  free: { points: number; max: number } | null;
  /** Karaoke Night; `bodWeight` in percent, null while every vote counts the same. Null with "Ikut klasemen" off. */
  karaoke: { max: number; bodWeight: number | null } | null;
  /** The votes that count in the Klasemen, by their title. */
  votes: { title: string; max: number }[];
  /** WAM Olympics: the points of juara umum 1, 2 and 3; null when they could not be read or give nothing. */
  olympics: readonly [number, number, number] | null;
  /** Misi kelompok and Misi mandiri; null while the module is off or there is none. */
  missionTeam: PointRange | null;
  missionOwn: PointRange | null;
  /** The games on the train, the most one person can get in each. */
  train: { title: string; person: boolean; max: number }[];
  /** Whether a Momen post earns points. */
  momen: boolean;
  /** Points for filling Jejak karbon; 0 = no row. */
  karbon: number;
};

export function rangeOf(points: readonly number[]): PointRange | null {
  const earning = points.filter(value => value > 0);
  return earning.length ? { min: Math.min(...earning), max: Math.max(...earning) } : null;
}

/** Every square sah, so every line and the full board too: the most the board gives (bingoTotal). */
export function bingoSource(cells: readonly { row: number; col: number; points: number }[]): TeamPointSources["bingo"] {
  const points = cells.map(cell => cell.points), cell = rangeOf(points), size = bingoSize(cells);
  return cell && { size, cell, line: BINGO_LINE_POINTS, full: BINGO_FULL_POINTS, max: points.reduce((sum, value) => sum + value, 0) + BINGO_LINES[size].length * BINGO_LINE_POINTS + BINGO_FULL_POINTS };
}

/** The most one person gets from a game on the train: every puzzle fast and guessed right, or every colleague at the first clue. */
export const trainMax = (person: boolean, levels: readonly { pointsFast: number; guessBonus: number }[]): number =>
  person ? levels.length * CLUE_WORTH[0] : levels.reduce((sum, level) => sum + Math.max(0, level.pointsFast) + Math.max(0, level.guessBonus), 0);

/** The worked examples on the screen: one ride; 8 of 10 members who got 500 each; a row of squares of 100 on the BNS board. */
export const RIDE_EXAMPLE = 300;
export const AVERAGE_EXAMPLE = { members: 10, played: 8, points: 500 } as const;
export const BINGO_EXAMPLE = { points: 100 } as const;
