/*
 * Peringkat on the TV (2 Dec 2026, asked by the owner): the race of WLM (Werkudara Life Mode) as a
 * board of two columns on a TV lying down: the podium of the first three on the left (three fifths),
 * and all the rest on the right (two fifths) as a list that scrolls by itself, slowly, under the card of
 * last month's champion, the one defending the title. The head says only what it is. It wears WLM's own look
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
  /** The board's name ("Peringkat"), the race ("Balapan Desember") and the time it has left ("Sisa 12 hari"): all the head says. */
  title: string; race: string; left: string;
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
export const TV_RANK = { fit: 7, secondsPerRow: 2.6, leastSeconds: 30 } as const;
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

/* ---- From WLM's board to the TV's ----------------------------------------------------------------- */

/** A person as WLM's board knows them (its row without "me"): `photo` is the app's address, which the server swaps for the TV's. */
export type TvRankSource = { rank: number; employeeId: string; name: string; department: string; points: number; photo?: string | null };
/** Most people the list carries: more would be a long wait for photos on a TV, and nobody reads past it. */
export const TV_RANK_MOST = 100;

/** The name of the month a day is in ("2026-12-02" → "Desember"). */
export const monthName = (day: string) => new Intl.DateTimeFormat("id-ID", { month: "long", timeZone: "UTC" }).format(new Date(`${day.slice(0, 7)}-15T12:00:00Z`));
/** Days left in the month a day is in, that day counted (the last day: 1), as WLM says it. */
export function daysLeftIn(day: string): number {
  const [year, month, date] = day.split("-").map(Number);
  return new Date(Date.UTC(year, month, 0)).getUTCDate() - date + 1;
}
export const daysLeftText = (day: string) => { const left = daysLeftIn(day); return left <= 1 ? "Hari terakhir" : `Sisa ${left} hari`; };

/**
 * The race of this month as the TV draws it: the first TV_RANK_MOST people with points, the race's
 * name and the days it has left, and last month's champion. `lastMonthDay` is a day of last month
 * (for its name); `photoOf` gives a person's picture address on this site (null: initials) and
 * `abbreviate` a department's short form. No id leaves here: a person is a name, a department,
 * points and a picture address.
 */
export function buildRank(input: {
  today: string; lastMonthDay: string; items: readonly TvRankSource[]; champion: TvRankSource | null;
  photoOf: (person: TvRankSource) => string | null; abbreviate: (department: string) => string;
}): TvRank {
  const row = (person: TvRankSource): TvRankRow => ({ rank: person.rank, name: person.name, department: input.abbreviate(person.department), points: person.points, photo: input.photoOf(person) });
  const champion = input.champion && input.champion.points > 0
    ? { name: input.champion.name, department: input.abbreviate(input.champion.department), points: input.champion.points, photo: input.photoOf(input.champion), month: monthName(input.lastMonthDay) }
    : null;
  return { title: "Peringkat", race: `Balapan ${monthName(input.today)}`, left: daysLeftText(input.today), champion, rows: input.items.slice(0, TV_RANK_MOST).map(row) };
}

/**
 * How long a name is, for the size it is set in: a name is never cut, so a long one is set smaller
 * ("m": over 20 letters, "l": over 30) and wraps; undefined is the normal size.
 */
export const nameLength = (name: string): "m" | "l" | undefined => { const letters = Array.from(name.trim()).length; return letters > 30 ? "l" : letters > 20 ? "m" : undefined; };
