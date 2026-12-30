import type { ScoreGroup } from "./nilai";

/*
 * The matches of Gelanggang Nusantara (owner, 29 Dec 2026; format: the rundown slides of 29 Dec): an intern at the court
 * keeps the score and the time, everyone follows on their own phone, and juara 1, 2 and 3 come out of it by themselves.
 * Badminton and basket: two pools of three, everyone meets everyone, crossed semifinals, a final and a match for juara 3.
 * Renang: two heats of three, then the three fastest swim the final. Six kelompok; with another number only the juara are
 * filled in by hand. No schemas here, so the participants' screens can read it. Pure.
 */

export type ScoreRules = { kind: "skor"; /** First to this many points, or the time is up. */ target: number; minutes: number; /** What one tap adds. */ steps: number[] };
export type TimeRules = { kind: "waktu" };
export type Rules = ScoreRules | TimeRules;
const RULES: [RegExp, Rules][] = [
  [/badminton|bulu ?tangkis/i, { kind: "skor", target: 15, minutes: 8, steps: [1] }],
  [/basket/i, { kind: "skor", target: 11, minutes: 5, steps: [1, 2] }],
  [/renang/i, { kind: "waktu" }],
];
/** How a sport is played, by its name, so one that was removed and added again is known too; null: only its juara are filled in. */
export const rulesOf = (sport: { id: string; name: string }): Rules | null => RULES.find(([name]) => name.test(sport.name) || name.test(sport.id))?.[1] ?? null;
export const TEAMS = 6;

export const SLOTS = {
  skor: ["a1", "a2", "a3", "b1", "b2", "b3", "s1", "s2", "p3", "f"],
  waktu: ["h1", "h2", "f"],
} as const;
export type Slot = (typeof SLOTS)[keyof typeof SLOTS][number];
export const isPoolSlot = (slot: Slot) => /^[abh]/.test(slot);

/**
 * One match or heat. `teams`: empty while it has not begun. `marks`: the points of each team, or its time in ms (null: no
 * time). The clock: `elapsed` ms, and while it runs (`at`) also what has passed since `at`, on the server's clock.
 * `rev` counts the saves, so two phones never undo each other.
 * `order`: filled in afterwards without points or times (owner, 30 Dec 2026): who won first, the others behind; `marks` are then all null.
 */
export type Bout = { rev: number; teams: string[]; marks: (number | null)[]; order?: string[]; elapsed: number; at: number | null; done: boolean };
export type Pools = [string[], string[]];
export type SportPlay = { pools: Pools | null; bouts: Partial<Record<Slot, Bout>> };
export const NO_PLAY: SportPlay = { pools: null, bouts: {} };
export const begun = (bout: Bout | undefined): bout is Bout => !!bout && bout.teams.length > 0;
const finished = (bout: Bout | undefined): bout is Bout => begun(bout) && bout.done;
/** Being played now, or paused halfway. */
export const isLive = (bout: Bout | undefined): bout is Bout => begun(bout) && !bout.done;
export const elapsedOf = (bout: Pick<Bout, "elapsed" | "at">, now: number) => bout.elapsed + (bout.at === null ? 0 : Math.max(0, now - bout.at));

/** Who won and who lost a match that is over; null while it is not, or on a draw. */
const side = (bout: Bout | undefined, won: boolean): string | null => {
  if (!finished(bout)) return null;
  if (bout.order) return bout.order[won ? 0 : 1] ?? null;
  const [one, two] = bout.marks.map(mark => mark ?? 0);
  return one === two ? null : bout.teams[(one > two) === won ? 0 : 1];
};
export const winnerOf = (bout: Bout | undefined) => side(bout, true);

/* ── The table of a pool ──────────────────────────────────────────────────────────────────────── */

export type PoolRow = { id: string; played: number; won: number; diff: number; scored: number; /** Equal teams share a place. */ place: number };
const ahead = (a: PoolRow, b: PoolRow) => b.won - a.won || b.diff - a.diff || b.scored - a.scored;

/**
 * By matches won, then the points for and against, then the points for. `level`: all played, and still two on one place.
 * `scored` false: a match here has only its winner, so points would compare unlike things and only the wins count.
 */
export function poolTable(teams: readonly string[], bouts: readonly (Bout | undefined)[]): { rows: PoolRow[]; complete: boolean; level: boolean; scored: boolean } {
  const done = bouts.filter(finished);
  const scored = !done.some(bout => bout.order);
  const rows = teams.map(id => {
    const row: PoolRow = { id, played: 0, won: 0, diff: 0, scored: 0, place: 1 };
    for (const bout of done) {
      const { teams: sides, marks } = bout, at = sides.indexOf(id);
      if (at < 0) continue;
      const mine = marks[at] ?? 0, theirs = marks[1 - at] ?? 0;
      row.played += 1;
      if (scored) { row.scored += mine; row.diff += mine - theirs; }
      if (winnerOf(bout) === id) row.won += 1;
    }
    return row;
  });
  for (const row of rows) row.place = 1 + rows.filter(other => ahead(other, row) < 0).length;
  rows.sort(ahead);
  const complete = done.length === bouts.length;
  return { rows, complete, scored, level: complete && new Set(rows.map(row => row.place)).size < rows.length };
}
const poolBouts = ({ bouts }: SportPlay, pool: 0 | 1) => (pool ? [bouts.b1, bouts.b2, bouts.b3] : [bouts.a1, bouts.a2, bouts.a3]);
export const poolOf = (play: SportPlay, pool: 0 | 1) => poolTable(play.pools?.[pool] ?? [], poolBouts(play, pool));

/** The times of these heats, fastest first; who has no time is left out. */
export const byTime = (heats: readonly (Bout | undefined)[]): { id: string; ms: number }[] =>
  heats.filter(begun).flatMap(({ teams, marks }) => teams.flatMap((id, at) => { const ms = marks[at]; return ms === null || ms === undefined ? [] : [{ id, ms }]; })).sort((a, b) => a.ms - b.ms);

/** One heat as it ended: by time, or in the order it was filled in. Equal times share a place. */
export function heatPlaces(bout: Bout | undefined): { id: string; ms: number | null; place: number }[] {
  if (begun(bout) && bout.order) return bout.order.map((id, at) => ({ id, ms: null, place: at + 1 }));
  const times = byTime([bout]);
  return times.map(time => ({ ...time, place: 1 + times.filter(other => other.ms < time.ms).length }));
}

/* ── Who plays whom ───────────────────────────────────────────────────────────────────────────── */

const PAIRS = [[0, 1], [1, 2], [0, 2]] as const;
const both = (one: string | null, two: string | null) => (one && two ? [one, two] : null);

/** Who should meet here by the results so far; null while that is not known, or a draw has to decide (`level`). */
export function expectedTeams(play: SportPlay, slot: Slot): string[] | null {
  const { pools, bouts } = play;
  if (!pools) return null;
  if (slot === "h1" || slot === "h2") return pools[slot === "h1" ? 0 : 1];
  if (isPoolSlot(slot)) { const pool = pools[slot[0] === "a" ? 0 : 1]; return PAIRS[Number(slot[1]) - 1].map(at => pool[at]); }
  if (slot === "s1" || slot === "s2") {
    const tables = [poolOf(play, 0), poolOf(play, 1)];
    if (tables.some(table => !table.complete || table.level)) return null;
    const [a, b] = tables.map(table => table.rows.map(row => row.id));
    return slot === "s1" ? [a[0], b[1]] : [b[0], a[1]];
  }
  if (slot === "p3") return both(side(bouts.s1, false), side(bouts.s2, false));
  if (bouts.h1 || bouts.h2) {
    // Without the times of both heats nobody can say who were the three fastest.
    if (!finished(bouts.h1) || !finished(bouts.h2) || bouts.h1.order || bouts.h2.order) return null;
    const times = byTime([bouts.h1, bouts.h2]);
    return !times.length || (times[3] && times[3].ms === times[2].ms) ? null : times.slice(0, 3).map(time => time.id);
  }
  return both(side(bouts.s1, true), side(bouts.s2, true));
}

/** Juara 1, 2 and 3 by the finals that are over; null for a place not known yet. */
export function countedWinners(rules: Rules | null, { bouts }: SportPlay): [string | null, string | null, string | null] {
  if (rules?.kind === "skor") return [side(bouts.f, true), side(bouts.f, false), side(bouts.p3, true)];
  if (rules?.kind !== "waktu" || !finished(bouts.f)) return [null, null, null];
  const places = heatPlaces(bouts.f);
  // Two equal times: the panitia say who was first.
  const known = places.map(({ id, place }) => (places.filter(other => other.place === place).length > 1 ? null : id));
  return [known[0] ?? null, known[1] ?? null, known[2] ?? null];
}

/** Why this match cannot be finished like this, in words for the intern; null when it can. */
export function finishProblem(rules: Rules, marks: Bout["marks"]): string | null {
  if (rules.kind === "waktu") return marks.some(mark => mark !== null) ? null : "Catat paling sedikit satu waktu.";
  return marks[0] === marks[1] ? "Skor masih seri. Mainkan satu poin penentu." : null;
}

/** What one kelompok played in a sport, in order: for its details on everyone's phone. `won` null: not over yet, or a heat. */
export type TeamBout = { slot: Slot; bout: Bout; rivals: string[]; won: boolean | null; place: number | null };
export function boutsOf(rules: Rules, { bouts }: SportPlay, id: string): TeamBout[] {
  return SLOTS[rules.kind].flatMap(slot => {
    const bout = bouts[slot];
    if (!begun(bout) || !bout.teams.includes(id)) return [];
    const winner = rules.kind === "skor" ? winnerOf(bout) : null;
    return [{ slot, bout, rivals: bout.teams.filter(team => team !== id), won: winner === null ? null : winner === id, place: rules.kind === "waktu" && bout.done ? heatPlaces(bout).find(row => row.id === id)?.place ?? null : null }];
  });
}

/** The six kelompok over two pools, in the given order. */
export const splitPools = (ids: readonly string[]): Pools => [ids.slice(0, TEAMS / 2), ids.slice(TEAMS / 2, TEAMS)];
/** The pools can still change: nothing has begun. */
export const poolsOpen = ({ bouts }: SportPlay) => !Object.values(bouts).some(begun);
export const canPlay = (sport: { id: string; name: string }, groups: readonly ScoreGroup[]) => groups.length === TEAMS && rulesOf(sport) !== null;

/* ── Time in words ────────────────────────────────────────────────────────────────────────────── */

const two = (value: number) => String(value).padStart(2, "0");
/** 4:05, whole seconds. */
export const clockText = (ms: number) => { const seconds = Math.floor(Math.max(0, ms) / 1000); return `${Math.floor(seconds / 60)}:${two(seconds % 60)}`; };
/** What is left of a match, rounded up, so 0:00 shows only when it is over. */
export const leftText = (rules: ScoreRules, elapsed: number) => clockText(Math.ceil(Math.max(0, rules.minutes * 60_000 - elapsed) / 1000) * 1000);
/** 0:41,32: a swimmer's time, to the hundredth. */
export const timeText = (ms: number) => `${clockText(ms)},${two(Math.floor((ms % 1000) / 10))}`;
/** "41,32", "1:02.5" → ms; null when it is not a time. */
export function parseTime(text: string): number | null {
  const found = /^(?:(\d{1,2}):)?(\d{1,3})(?:[.,](\d{1,2}))?$/.exec(text.trim());
  if (!found) return null;
  const [, minutes, seconds, rest = ""] = found;
  if (minutes !== undefined && Number(seconds) > 59) return null;
  const ms = (Number(minutes ?? 0) * 60 + Number(seconds)) * 1000 + Number(rest.padEnd(2, "0")) * 10;
  return ms > 0 && ms <= CLOCK_MAX ? ms : null;
}
/** An hour: no match lasts longer, so a clock someone forgot does not run on for days. */
export const CLOCK_MAX = 3_600_000;
export const MARK_MAX = 99;
