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

/** What each member earns alone; it reaches the kelompok as the average of all its members. */
export const OWN_SOURCES = ["gts", "misi", "momen", "karbon"] as const;
export type OwnSource = (typeof OWN_SOURCES)[number];
export type OwnPoints = Partial<Record<OwnSource, number>>;

/**
 * How a kelompok's points came about (owner, 31 Dec 2026: why the total is what it is, and what each person brought).
 * `members`: by how many the sums are divided; `misiTogether`: its Misi kelompok, in full; `sums`: the members' points
 * added up; `people`: id → that person's points, left out where the viewer may not see them.
 */
export type GroupDetail = { members: number; misiTogether: number; sums: Record<OwnSource, number>; people?: Record<string, OwnPoints> };
export type DetailedStanding = GroupStanding & { detail?: GroupDetail };

export const EMPTY_SCORES: GroupScores = { gts: 0, karaoke: 0, bingo: 0, wahana: 0, vote: 0, misi: 0, momen: 0, karbon: 0, olympics: 0, adjustment: 0 };

export const standingTotal = (group: Pick<GroupStanding, "scores">): number =>
  group.scores.gts + group.scores.karaoke + group.scores.bingo + group.scores.wahana + group.scores.vote + group.scores.misi + group.scores.momen + group.scores.karbon + group.scores.olympics + group.scores.adjustment;

/** Highest total first; a tie keeps the kelompok order (number). */
export function sortStandings<T extends Pick<GroupStanding, "scores" | "number">>(groups: readonly T[]): T[] {
  return [...groups].sort((a, b) => standingTotal(b) - standingTotal(a) || a.number - b.number);
}

/** Nothing scored yet (every kelompok at 0). */
export const noScoresYet = (groups: readonly Pick<GroupStanding, "scores">[]): boolean => groups.every(group => standingTotal(group) === 0);

/**
 * What one viewer may see of each person's points (owner, 31 Dec 2026: "Hanya kelompoknya sendiri"): their own kelompok's,
 * and everyone's for BOD and Panitia (`all`). Of another kelompok only the sums stay. Done on the server, before anything is sent.
 */
export const standingsFor = (groups: readonly DetailedStanding[], viewer: { all: boolean; groupId: string | null }): DetailedStanding[] =>
  groups.map(group => (viewer.all || group.id === viewer.groupId || !group.detail ? group : { ...group, detail: { members: group.detail.members, misiTogether: group.detail.misiTogether, sums: group.detail.sums } }));

/* ── Why a total is what it is ────────────────────────────────────────────────────────────────── */

export type TogetherSource = "karaoke" | "bingo" | "wahana" | "misi" | "vote" | "olympics";
export type ScoreParts = { together: Record<TogetherSource, number>; own: { key: OwnSource; sum: number; points: number }[]; adjustment: number };

/** The total taken apart: in full, as an average, and what the panitia added or took away. The parts always add up to standingTotal. */
export function scoreParts(scores: GroupScores, detail: GroupDetail): ScoreParts {
  const own = OWN_SOURCES.map(key => ({ key, sum: detail.sums[key], points: teamAverage(detail.sums[key], detail.members) }));
  const averages = own.reduce((sum, row) => sum + row.points, 0);
  const inOwn = OWN_SOURCES.reduce((sum, key) => sum + scores[key], 0);
  return {
    together: { karaoke: scores.karaoke, bingo: scores.bingo, wahana: scores.wahana, misi: detail.misiTogether, vote: scores.vote, olympics: scores.olympics },
    own,
    // An adjustment of Games on Board or Misi lies in that score: it is what the averages and the Misi kelompok do not explain.
    adjustment: scores.adjustment + inOwn - averages - detail.misiTogether,
  };
}

export type MemberShare = { id: string; name: string; department: string; points: number; share: number; parts: { key: OwnSource; points: number }[] };

/**
 * What each member brought, most first (then by name): `points` earned alone, and `share`, those points divided by the
 * number of members. `former`: points of people who left the kelompok, which still count. Null when people are left out.
 */
export function memberShares(members: GroupStanding["members"], detail: GroupDetail): { rows: MemberShare[]; former: { points: number; share: number } | null } | null {
  const { people } = detail;
  if (!people) return null;
  const share = (points: number) => (detail.members > 0 ? points / detail.members : 0);
  const rows = members.map(member => {
    const parts = OWN_SOURCES.map(key => ({ key, points: people[member.id]?.[key] ?? 0 })).filter(part => part.points !== 0);
    const points = parts.reduce((sum, part) => sum + part.points, 0);
    return { ...member, points, share: share(points), parts };
  }).sort((a, b) => b.points - a.points || a.name.localeCompare(b.name, "id", { sensitivity: "base" }) || a.id.localeCompare(b.id));
  const rest = OWN_SOURCES.reduce((sum, key) => sum + detail.sums[key], 0) - rows.reduce((sum, row) => sum + row.points, 0);
  return { rows, former: rest !== 0 ? { points: rest, share: share(rest) } : null };
}
