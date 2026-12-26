import { noScoresYet, sortStandings, standingTotal, type GroupStanding } from "./klasemen";

/* Beranda's Klasemen card: every kelompok's total as a column, and the one line that says where mine stands. Pure. */

export type RaceRow = { id: string; number: number; name: string; total: number; /** null while nobody has a point. A tie shares the place. */ rank: number | null; /** Height of the column, 0 to 1 of the highest total. */ share: number; mine: boolean };
export type RaceStory =
  /** Nobody has a point yet. */
  | { kind: "none" }
  /** Several kelompok share first place. */
  | { kind: "tied"; names: string[]; points: number }
  /** One leads: mine, or someone else's while I have no kelompok. `next` is null when there is no other kelompok. */
  | { kind: "lead"; name: string; mine: boolean; gap: number; next: string | null }
  /** Mine is behind: the kelompok right above it and how far that is. */
  | { kind: "chase"; my: { name: string; rank: number; gap: number; above: string } };
export type Race = { rows: RaceRow[]; story: RaceStory };

export function raceOf(groups: readonly GroupStanding[], myGroupId: string | null): Race {
  const sorted = sortStandings(groups);
  const scored = !noScoresYet(sorted);
  const totals = sorted.map(standingTotal);
  const top = Math.max(0, ...totals);
  const rows = sorted.map((group, index): RaceRow => ({
    id: group.id, number: group.number, name: group.name, total: totals[index],
    rank: scored ? 1 + totals.filter(total => total > totals[index]).length : null,
    share: top > 0 ? Math.max(0, totals[index]) / top : 0, mine: group.id === myGroupId,
  }));
  return { rows, story: storyOf(rows, scored) };
}

function storyOf(rows: RaceRow[], scored: boolean): RaceStory {
  if (!scored) return { kind: "none" };
  const leaders = rows.filter(row => row.rank === 1), [first] = leaders;
  const mine = rows.find(row => row.mine);
  if (leaders.length > 1 && (!mine || mine.rank === 1)) return { kind: "tied", names: leaders.map(row => row.name), points: first.total };
  if (mine && mine.rank !== null && mine.rank > 1) {
    // Rows are highest first, so the last one with more points is the one right above mine.
    const above = rows.filter(row => row.total > mine.total).at(-1)!;
    return { kind: "chase", my: { name: mine.name, rank: mine.rank, gap: above.total - mine.total, above: above.name } };
  }
  const next = rows[1] ?? null;
  return { kind: "lead", name: first.name, mine: first.mine, gap: next ? first.total - next.total : 0, next: next?.name ?? null };
}
