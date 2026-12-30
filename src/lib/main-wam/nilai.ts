import { z } from "zod";
import { CLOCK_MAX, countedWinners, MARK_MAX, NO_PLAY, rulesOf, SLOTS, TEAMS, type Bout, type Slot, type SportPlay } from "./lomba";
import { MEDALS } from "./olympics-session";

/*
 * Points the panitia give by hand (owner, 29 Dec 2026). Gelanggang Nusantara (first called WAM Olympics, as in the code): juara 1, 2 and 3 of each sport, added up to
 * three juara umum, the only ones who get points. Nilai manual: points typed per kelompok, in place of that count or
 * of the Workshop's jury, so nothing is counted twice. Saved by src/lib/server/main-wam/nilai.ts, counted by
 * klasemen.ts. Pure.
 */

export { MEDALS };
/** The most a kelompok gets here: as much as Karaoke or a judged vote, so one slip of the finger never decides the Klasemen. */
export const MANUAL_MAX = 1000;
export const SPORTS_MAX = 6;
export const SPORT_NAME_MAX = 40;

type Three<T> = [T, T, T];
export type Sport = { id: string; name: string };
/** `points`: Klasemen points of juara umum 1, 2 and 3. */
export type OlympicsSetup = { points: Three<number>; sports: Sport[] };
/** The three sports of the Agenda, in the order they are played; the points as the owner chose them (29 Dec 2026). */
export const DEFAULT_SETUP: OlympicsSetup = {
  points: [300, 200, 100],
  sports: [{ id: "badminton", name: "Badminton" }, { id: "basket", name: "Basket 3 lawan 3" }, { id: "renang", name: "Estafet renang" }],
};

export type ScoreGroup = { id: string; number: number; name: string };
/** Who won, by kelompok id; null for a place still empty. */
export type Winners = Three<string | null>;
export const NO_WINNERS: Winners = [null, null, null];
export type OlympicsBoard = {
  groups: ScoreGroup[];
  points: OlympicsSetup["points"];
  /** `typed`: its juara were filled in by hand, which goes before the count of its matches (`play`, src/lib/main-wam/lomba.ts). */
  sports: (Sport & { winners: Winners; typed?: boolean; play?: SportPlay })[];
  /** Nilai manual is filled in, so the count here does not reach the Klasemen. */
  manual: boolean;
  /** The scores are locked in Admin: nothing can be changed. */
  locked: boolean;
  /** The server's clock at this answer, for a match another phone keeps the time of. */
  now?: number;
};

/** A line of the medal table: how many gold, silver and bronze, what they add up to (MEDALS) and the place that gives. */
export type MedalRow = ScoreGroup & { won: Three<number>; total: number; place: number | null };
/** What everyone may see (owner, 29 Dec 2026): the medal table and who won each sport. No Klasemen points, which are another number. */
export type OlympicsResults = {
  table: MedalRow[];
  sports: (Sport & { winners: Three<ScoreGroup | null>; play?: SportPlay })[];
  /** The server's clock at this answer, for the time of a match being played. */
  now?: number;
};
export const olympicsResults = (groups: ScoreGroup[], sports: OlympicsBoard["sports"]): OlympicsResults => ({
  table: olympicsRows({ groups, sports, points: [0, 0, 0] }).map(({ id, number, name, medals, place }) => ({
    id, number, name, place, total: medals, won: [0, 1, 2].map(at => sports.filter(({ winners }) => winners[at] === id).length) as Three<number>,
  })),
  sports: sports.map(({ id, name, winners, play }) => ({ id, name, play, winners: winners.map(won => groups.find(group => group.id === won) ?? null) as Three<ScoreGroup | null> })),
});

export const MANUAL_KEYS = ["olympics", "workshop"] as const;
export type ManualKey = (typeof MANUAL_KEYS)[number];
/** `values`: by kelompok id; empty while nothing was typed. */
export type ManualItem = { key: ManualKey; title: string; values: Record<string, number> };
export type ManualBoard = { groups: ScoreGroup[]; items: ManualItem[]; locked: boolean };

const SPORT_ID = /^[a-z0-9]{1,24}$/;
const point = z.number({ error: "Isi dengan angka." }).int("Isi dengan angka bulat.").min(0, "Paling sedikit 0.").max(MANUAL_MAX, `Paling banyak ${MANUAL_MAX.toLocaleString("id-ID")}.`);
const place = z.uuid().nullable();
export const winnersSchema = z.tuple([place, place, place])
  .refine(winners => { const won = winners.filter(Boolean); return new Set(won).size === won.length; }, "Satu kelompok hanya bisa jadi satu juara di tiap cabang.");
export const resultSchema = z.object({ sportId: z.string().regex(SPORT_ID), winners: winnersSchema }).strict();
export const setupSchema = z.object({
  points: z.tuple([point, point, point]).refine(([one, two, three]) => one >= two && two >= three, "Poin juara 1 paling besar, lalu juara 2, lalu juara 3."),
  sports: z.array(z.object({ id: z.string().regex(SPORT_ID), name: z.string().trim().min(2, "Isi nama cabang.").max(SPORT_NAME_MAX) }).strict()).min(1, "Sisakan satu cabang.").max(SPORTS_MAX)
    .refine(sports => new Set(sports.map(sport => sport.id)).size === sports.length && new Set(sports.map(sport => sport.name.toLowerCase())).size === sports.length, "Nama cabang tidak boleh sama."),
}).strict();
export const manualSchema = z.object({ key: z.enum(MANUAL_KEYS), values: z.record(z.uuid(), point) }).strict();
const slot = z.enum([...new Set([...SLOTS.skor, ...SLOTS.waktu])] as [Slot, ...Slot[]]);
const teams = z.array(z.uuid()).max(TEAMS).refine(ids => new Set(ids).size === ids.length, "Kelompoknya tidak boleh sama.");
const elapsed = z.number().int().min(0).max(CLOCK_MAX);
/** A match as the phone at the court has it. `teams` empty: back to not begun. `device`: one opening of that screen, so its own late answer is no clash. */
export const boutSchema = z.object({
  sportId: z.string().regex(SPORT_ID), slot, rev: z.number().int().min(0), device: z.string().min(8).max(64),
  teams, marks: z.array(z.number().int().min(0).max(CLOCK_MAX).nullable()).max(TEAMS), order: teams.optional(), elapsed, running: z.boolean(), done: z.boolean(),
}).strict().refine(bout => bout.teams.length === bout.marks.length, "Data pertandingan tidak lengkap.").refine(bout => !(bout.done && bout.running), "Hentikan waktunya dulu.")
  .refine(({ order, teams, marks, done }) => !order || (done && order.length > 0 && order.every(id => teams.includes(id)) && marks.every(mark => mark === null)), "Urutan pemenang tidak bisa dibaca. Muat ulang halaman.");
const pool = z.array(z.uuid()).length(TEAMS / 2);
export const poolsSchema = z.object({ sportId: z.string().regex(SPORT_ID), pools: z.tuple([pool, pool]).refine(pools => new Set(pools.flat()).size === TEAMS, "Tiap kelompok masuk satu pool.") }).strict();
export type BoutInput = z.infer<typeof boutSchema>;
export type PoolsInput = z.infer<typeof poolsSchema>;
export type ResultInput = z.infer<typeof resultSchema>;
export type SetupInput = z.infer<typeof setupSchema>;
export type ManualInput = z.infer<typeof manualSchema>;

/* ── Juara umum ───────────────────────────────────────────────────────────────────────────────── */

export type OlympicsRow = ScoreGroup & {
  /** The sum of its MEDALS, and how many sports it won. */
  medals: number;
  firsts: number;
  /** Its place overall; null while it has no juara. Equal kelompok share a place. */
  place: number | null;
  /** Klasemen points: 0 until every sport has its three juara. */
  points: number;
};
/** Every sport has juara 1, 2 and 3: only then is there a juara umum, so the Klasemen never shows a lead halfway. */
export const olympicsDone = (sports: OlympicsBoard["sports"]): boolean => sports.length > 0 && sports.every(sport => sport.winners.every(Boolean));

/** Every kelompok by its medals, highest first; equal medals: more juara 1; still equal: they share the place and its points. */
export function olympicsRows({ groups, sports, points }: Pick<OlympicsBoard, "groups" | "sports" | "points">): OlympicsRow[] {
  const done = olympicsDone(sports);
  const counted = groups.map(group => ({
    ...group,
    medals: sports.reduce((sum, { winners }) => { const at = winners.indexOf(group.id); return sum + (at < 0 ? 0 : MEDALS[at]); }, 0),
    firsts: sports.filter(({ winners }) => winners[0] === group.id).length,
  }));
  return counted.map(group => {
    const place = group.medals ? 1 + counted.filter(other => other.medals > group.medals || (other.medals === group.medals && other.firsts > group.firsts)).length : null;
    return { ...group, place, points: done && place ? points[place - 1] ?? 0 : 0 };
  }).sort((a, b) => (a.place ?? 99) - (b.place ?? 99) || a.number - b.number);
}

/* ── What is saved ────────────────────────────────────────────────────────────────────────────── */

/** Keys of pw_settings: the setup, and per sport a row for its juara, one for its pools and one for each match. */
export const SETUP_KEY = "mwo_atur";
export const resultKey = (sportId: string) => `mwo_hasil_${sportId}`;
export const poolsKey = (sportId: string) => `mwo_pool_${sportId}`;
export const boutKey = (sportId: string, at: Slot) => `mwo_laga_${sportId}_${at}`;
const object = (value: unknown) => (value && typeof value === "object" ? value as Record<string, unknown> : {});

/** Only what everyone may see: not who saved it, nor from which phone. */
const savedBout = z.object({ rev: z.number().int(), teams, marks: z.array(z.number().min(0).nullable()), order: teams.min(1).optional(), elapsed, at: z.number().nullable(), done: z.boolean() }).refine(bout => bout.teams.length === bout.marks.length);
function parsePlay(saved: ReadonlyMap<string, unknown>, sport: Sport): SportPlay {
  const rules = rulesOf(sport);
  if (!rules) return NO_PLAY;
  const pools = poolsSchema.shape.pools.safeParse(object(saved.get(poolsKey(sport.id))).pools);
  const bouts: Partial<Record<Slot, Bout>> = {};
  for (const at of SLOTS[rules.kind]) { const bout = savedBout.safeParse(saved.get(boutKey(sport.id, at))); if (bout.success) bouts[at] = bout.data; }
  return { pools: rules.kind === "skor" && pools.success ? pools.data : null, bouts };
}

/** The rows as a setup and the juara of each sport: as filled in by hand, or else as its matches say. What does not read as one counts as not filled in; a removed sport's row is ignored. */
export function parseOlympics(rows: readonly { key: string; value: unknown }[]): Pick<OlympicsBoard, "points" | "sports"> {
  const saved = new Map(rows.map(row => [row.key, row.value]));
  const setup = setupSchema.safeParse(saved.get(SETUP_KEY));
  const { points, sports } = setup.success ? setup.data : DEFAULT_SETUP;
  return { points, sports: sports.map(sport => {
    const byHand = winnersSchema.safeParse(object(saved.get(resultKey(sport.id))).winners);
    const typed = byHand.success && byHand.data.some(Boolean);
    const play = parsePlay(saved, sport);
    return { ...sport, typed, play, winners: typed ? byHand.data : countedWinners(rulesOf(sport), play) };
  }) };
}

/** What a typed row of mw_group_point_adjustments says it is for (`reason`). */
export const MANUAL_REASON: Record<ManualKey, string> = { olympics: "WAM Olympics: nilai manual", workshop: "Workshop: nilai manual" };
