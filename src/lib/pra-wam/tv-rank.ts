/*
 * Peringkat on the TV (2 Dec 2026, asked by the owner): the race of WLM (Werkudara Life Mode) as a
 * board of two columns on a TV lying down: the podium of the first three on the left (three fifths),
 * and all the rest on the right (two fifths) as a list that scrolls by itself, slowly; last month's
 * champion, the one defending the title, stands at the head of the board. It wears WLM's own look
 * (ink, volt, gold, the condensed scoreboard numbers). This file is the pure part: the shapes, who
 * stands on the podium and how long the list takes to pass. What the TV shows of a person is what
 * the app shows everyone: the nama panggilan, the department, the points and the profile photo (a
 * deliberate choice of the admin who adds the board to a list: the TV address is open).
 */

/** `photo`: the profile photo's address on this site, or null/absent for the person's initials. */
export type TvRankRow = { rank: number; name: string; department: string; points: number; photo?: string | null };
/** Last month's champion, who defends the title: `month` is that month's name ("November"). */
export type TvRankChampion = { name: string; department: string; points: number; photo?: string | null; month: string };
export type TvRank = {
  /** The board's name ("Peringkat"), the race ("Balapan Desember"), the time it has left ("Sisa 12 hari") and this month's prize. */
  title: string; race: string; left: string; prize: string | null;
  champion: TvRankChampion | null;
  /** Everyone ranked, best first; equal points share a place (1, 2, 2, 4). */
  rows: TvRankRow[];
};

/** The podium's three places, by the order they stand in: the middle one first, then left, then right. */
export type TvPodiumPlace = { row: TvRankRow; medal: "gold" | "silver" | "bronze"; slot: "tengah" | "kiri" | "kanan"; lead: number | null };
const MEDALS = ["gold", "silver", "bronze"] as const;
const SLOTS = ["tengah", "kiri", "kanan"] as const;

/**
 * Who stands on the podium: the first three rows, the best in the middle with the second on its left
 * and the third on its right, as in the apps. A tie shares a place, and its medal. `lead` is how many
 * points the best has over the second (null with a tie or one row). Fewer than three rows: fewer places.
 */
export function podiumOf(rows: readonly TvRankRow[]): TvPodiumPlace[] {
  const first = rows[0], second = rows[1];
  const lead = first && second && first.points > second.points ? first.points - second.points : null;
  return rows.slice(0, 3).map((row, index) => ({
    row,
    medal: MEDALS[Math.min(2, Math.max(0, row.rank - 1))],
    slot: SLOTS[index],
    lead: index === 0 ? lead : null,
  }));
}

/** The list beside the podium: how many rows fit before it must scroll, and how long a row takes to pass. */
export const TV_RANK = { fit: 9, secondsPerRow: 2.6, leastSeconds: 30 } as const;
/** Whether the list has more rows than the panel holds, and so scrolls. */
export const rankScrolls = (rows: readonly unknown[]) => rows.length > TV_RANK.fit;
/** How long the whole list takes to go by once, in seconds: slow enough to read each row. */
export const rankPassSeconds = (count: number) => Math.max(TV_RANK.leastSeconds, Math.round(count * TV_RANK.secondsPerRow));

/** Two letters for a round badge: the first letters of the first two words ("Ayu K." → "AK"). */
export function initialsOf(name: string): string {
  const letters = name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map(word => Array.from(word)[0] ?? "");
  return letters.join("").toUpperCase();
}

/** Points as the apps write them: thousands set apart with a dot (6.200). */
export const pointsLabel = (points: number) => new Intl.NumberFormat("id-ID").format(Math.max(0, Math.round(points)));
