import { z } from "zod";
import { criteriaProblem, criterionSchema, DEFAULT_BOD_WEIGHT, mixCriteria, mixSides, parseCriterion, shares, type Criteria } from "./penilaian";
import { SAMPLE_GROUPS_V2, SAMPLE_KARAOKE_TURNS, type KaraokeScreenMode } from "./sample-v2";

/*
 * Werkudara Got Talent: Karaoke Night as the screens see it, from the tables of migration 202612190003: mw_karaoke_battles
 * (one row per performance: the kelompok, its time, its status), mw_karaoke_state (the one live row:
 * screen mode, the performance on stage, whether it is being scored, BOD weight) and mw_karaoke_votes
 * (one row per person per performance, scores kept as 0 to 100, is_bod for the jury). Everyone gives every
 * criterion 1 to 100, a participant the same ones as the BOD jury; only their share differs (owner, 28 Dec 2026). The kelompok sing in
 * turns and each is scored right after singing; nobody is paired against anybody (owner, 26 Dec 2026).
 * The order is fixed beforehand by the panitia; the room does not know it (owner, 29 Dec 2026). A wheel on the stage
 * screen tells it once, at the start, all of it from the first to the last, and always stops as the order says. Until
 * then the server sends nobody but the panitia who sings when (`hideOrder`); after it everyone sees the whole order and
 * the evening goes on without a wheel. Screens number the performances; the saved time only keeps them in order.
 */

export type KaraokeStatus = "menunggu" | "berlangsung" | "selesai";
export const KARAOKE_SCREEN_MODES = ["tim", "jadwal", "tampil", "vote", "selesai", "jeda"] as const satisfies readonly KaraokeScreenMode[];
export type { KaraokeScreenMode };

/** One performance: one kelompok on stage. */
export type KaraokeTurn = {
  id: string;
  /** 1, 2, 3 in the order of the times. */
  order: number;
  time: string;
  status: KaraokeStatus;
  groupId: string | null;
  group: string;
  /** Said by the server where the kelompok is left out; elsewhere it follows from the turns (withRounds). */
  round?: number;
  /** The room does not know yet who this is: no kelompok is sent. */
  hidden?: boolean;
};
export type KaraokeLive = {
  screenMode: KaraokeScreenMode;
  activeId: string | null;
  voting: boolean;
};
export type KaraokeCounts = { audience: number; audienceTotal: number; bod: number; bodTotal: number };
export type KaraokeGroup = { id: string; name: string; number?: number };

/** The scores a vote holds; Admin names them, says which are used, and their share (owner, 26 Dec 2026). */
export const KARAOKE_SCORES = ["vocal", "stage", "creativity", "teamwork"] as const;
export type KaraokeScoreKey = (typeof KARAOKE_SCORES)[number];
/** Every score is 1 to 100 (owner, 28 Dec 2026). */
export const KARAOKE_SCORE_MIN = 1;
export const KARAOKE_SCORE_MAX = 100;
/** What one person gives, criterion by criterion. */
export type KaraokeMarks = Partial<Record<KaraokeScoreKey, number>>;
export type KaraokeCriteria = Omit<Criteria, "list"> & { list: { id: KaraokeScoreKey; label: string; weight: number }[] };
export const KARAOKE_CRITERIA: KaraokeCriteria = {
  even: false,
  list: [
    { id: "vocal", label: "Teknik Vokal", weight: 40 }, { id: "stage", label: "Penampilan Panggung", weight: 25 },
    { id: "creativity", label: "Kreativitas & Konsep", weight: 20 }, { id: "teamwork", label: "Kekompakan Tim", weight: 15 },
  ],
};
const HINTS: Record<KaraokeScoreKey, string> = {
  vocal: "Pitch dan intonasi tepat, ritme dan tempo sesuai lagu, artikulasi jelas",
  stage: "Ekspresi dan penjiwaan lagu, penguasaan panggung, interaksi dengan penonton",
  creativity: "Interpretasi atau aransemen lagu, kostum dan properti sesuai tema, koreografi orisinal",
  teamwork: "Seluruh anggota ikut tampil, gerak dan vokal sinkron, transisi rapi",
};
/** What to look at in a criterion of the owner's list; null once Admin gave it another name. */
export const karaokeHint = ({ id, label }: { id: KaraokeScoreKey; label: string }): string | null =>
  (KARAOKE_CRITERIA.list.some(item => item.id === id && item.label === label) ? HINTS[id] : null);
const isScoreKey = (id: string): id is KaraokeScoreKey => (KARAOKE_SCORES as readonly string[]).includes(id);

/** What the first round is judged on; the second has no scores (Penampilan Favorit, below). */
export const karaokeCriteriaSchema = z.object({
  even: z.boolean(),
  list: z.array(criterionSchema.extend({ id: z.enum(KARAOKE_SCORES) })).min(1, "Pakai paling sedikit satu kriteria.").max(KARAOKE_SCORES.length),
}).superRefine((value, context) => {
  const problem = new Set(value.list.map(item => item.id)).size !== value.list.length ? "Kriteria tidak dikenali." : criteriaProblem(value);
  if (problem) context.addIssue({ code: "custom", message: problem });
});

/** The saved criteria (jsonb); nothing saved yet means the owner's four. */
export function parseKaraokeCriteria(value: unknown): KaraokeCriteria {
  const raw = (value ?? {}) as Record<string, unknown>;
  const list = (Array.isArray(raw.list) ? raw.list : []).map(parseCriterion).flatMap(item => (item && isScoreKey(item.id) ? [{ ...item, id: item.id }] : []));
  return list.length ? { list, even: raw.even !== false } : KARAOKE_CRITERIA;
}

export type KaraokeView = {
  /** Mode demo's sample: steps and votes stay on the phone. */
  demo: boolean;
  /** false before migration 202612190003. */
  migrated: boolean;
  turns: KaraokeTurn[];
  live: KaraokeLive;
  /** For the performance now (or just) scored: votes in and who may vote. */
  counts: KaraokeCounts;
  groups: KaraokeGroup[];
  /** The BOD jury's share in percent; null: every vote counts the same. */
  bodWeight: number | null;
  /** What everyone judges a performance on; weight in percent. */
  criteria: { id: KaraokeScoreKey; label: string; weight: number }[];
  /** Whether the room knows who sings when. Until it does, the turns that are waiting come without their kelompok (not to the panitia). */
  order: OrderState;
  /** The panitia's side: when the wheel was started and how many ms ago that is. */
  shuffledAt?: string | null;
  shuffledAgo?: number | null;
  /** The panitia only: the wheel is over, but no stage screen has shown the whole order yet, so the phones wait too. */
  orderLate?: boolean;
  /** The panitia may put everything back to the start (mode uji only), and how many scores that removes. */
  canReset?: boolean;
  savedVotes?: number;
  /** The ranking being told, from the last place to the winner; null while it is not on the screens. */
  podium?: Podium | null;
  /** The vote for the favourite of the second round; null before it is opened. */
  favorit?: Favorit | null;
  /** The participant's side only. */
  me?: { groupId: string | null; groupName: string; isBod: boolean; mine: KaraokeMarks | null };
};

export const UNSET_GROUP = "Belum diatur";
export const EMPTY_COUNTS: KaraokeCounts = { audience: 0, audienceTotal: 0, bod: 0, bodTotal: 0 };

const mark = z.number().int().min(KARAOKE_SCORE_MIN).max(KARAOKE_SCORE_MAX).optional();
/** POST /karaoke: my score for the kelompok on stage (replacing mine while the vote is open). */
export const karaokeVoteSchema = z.object({
  turnId: z.string().min(1).max(64),
  /** The criteria, only the ones in use; the server refuses a vote that misses one. */
  vocal: mark,
  stage: mark,
  creativity: mark,
  teamwork: mark,
}).strict();
export type KaraokeVoteInput = z.infer<typeof karaokeVoteSchema>;

const uuid = z.uuid();
/** POST /kelola/karaoke: one step of the panitia. */
export const karaokeControlSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("vote_open") }).strict(),
  z.object({ action: z.literal("finish") }).strict(),
  /** Calls the next kelompok; `id`: this waiting one instead (one that is ready first). */
  z.object({ action: z.literal("next"), id: z.string().min(1).max(64).optional() }).strict(),
  z.object({ action: z.literal("pause") }).strict(),
  z.object({ action: z.literal("screen"), mode: z.enum(KARAOKE_SCREEN_MODES) }).strict(),
  /** Start the wheel that tells the whole order, before the first performance. */
  z.object({ action: z.literal("spin") }).strict(),
  /** Draw the order anew, while the room does not know it. */
  z.object({ action: z.literal("shuffle") }).strict(),
  /** One place earlier or later in the order. */
  z.object({ action: z.literal("turn_move"), id: z.string().min(1).max(64), by: z.union([z.literal(-1), z.literal(1)]) }).strict(),
  /** The ranking on the screens with this many places told: 0 its opening, one more than the kelompok the whole podium, null away. */
  z.object({ action: z.literal("podium"), opened: z.number().int().min(0).max(50).nullable() }).strict(),
  /** Back to the start for another try: only in mode uji (the server refuses it otherwise). */
  z.object({ action: z.literal("reset") }).strict(),
  /** The second round: every kelompok of the first once more, in the same order. */
  z.object({ action: z.literal("second_add") }).strict(),
  /** The vote for the favourite of the second round: open it, close it, tell the winner, or take it off the stage screen. */
  z.object({ action: z.literal("favorit"), step: z.enum(["buka", "tutup", "umumkan", "sembunyi"]) }).strict(),
  z.object({ action: z.literal("turn_add"), groupId: uuid }).strict(),
  z.object({ action: z.literal("turn_delete"), id: z.string().min(1).max(64) }).strict(),
]);
export type KaraokeControlInput = z.infer<typeof karaokeControlSchema>;

/** A step the state does not allow; the message is what the panitia reads. */
export class KaraokeRefusal extends Error {
  constructor(message: string) { super(message); this.name = "KaraokeRefusal"; }
}

const minutes = (value: string) => { const [h, m] = value.split(/[.:]/).map(Number); return h * 60 + m; };
const clock = (total: number) => `${String(Math.floor(total / 60) % 24).padStart(2, "0")}.${String(total % 60).padStart(2, "0")}`;
/** Minutes from one kelompok to the next while the schedule does not say it. */
const TURN_MINUTES = 4;
const FIRST_TIME = "20.20";
/** Minutes of rest before the second round, as in the rundown: the first round ends 20.44, the second starts 20.54. */
const ROUND_BREAK = 10;

/** The time a new performance starts with: as long after the last one as the last came after the one before. */
export function nextTurnTime(turns: readonly { time: string }[]): string {
  const times = turns.map(turn => minutes(turn.time)).filter(Number.isFinite).sort((a, b) => a - b);
  const last = times[times.length - 1];
  if (last === undefined) return FIRST_TIME;
  const gap = times.length > 1 ? last - times[times.length - 2] : 0;
  return clock(last + (gap > 0 ? gap : TURN_MINUTES));
}

/** The order on stage is the order of the times; 1, 2, 3 follow from it. */
export const inOrder = <T extends { time: string }>(turns: readonly T[]): (T & { order: number })[] =>
  [...turns].sort((a, b) => minutes(a.time) - minutes(b.time)).map((turn, i) => ({ ...turn, order: i + 1 }));

/**
 * The round of every performance: a kelompok's second time on stage is the second round. The first round is
 * judged; the second is for fun, and afterwards everyone picks its favourite (owner, 29 Dec 2026).
 */
export function withRounds<T extends { groupId: string | null; round?: number }>(turns: readonly T[]): (T & { round: number })[] {
  const times = new Map<string, number>();
  return turns.map(turn => {
    const round = turn.groupId ? (times.get(turn.groupId) ?? 0) + 1 : 1;
    if (turn.groupId) times.set(turn.groupId, round);
    return { ...turn, round: turn.round ?? round };
  });
}
export const isScoredRound = (round: number): boolean => round === 1;
/** Is this performance judged at all? */
export const isScored = ({ turns }: Pick<KaraokeView, "turns">, turn: { id: string }): boolean =>
  isScoredRound(withRounds(turns).find(t => t.id === turn.id)?.round ?? 1);
type Rounded = { id: string; round: number };
/** The performances of the same round as this one. */
export const sameRound = <T extends Rounded>(turns: readonly T[], id: string | undefined): T[] => {
  const round = turns.find(t => t.id === id)?.round ?? 1;
  return turns.filter(t => t.round === round);
};
/** "Penampilan 2 dari 6", counted within its round. */
export function placeText(turns: readonly Rounded[], id: string): string {
  const round = sameRound(turns, id);
  const place = `${round.findIndex(t => t.id === id) + 1} dari ${round.length}`;
  return (round[0]?.round ?? 1) > 1 ? `Putaran kedua, penampilan ${place}` : `Penampilan ${place}`;
}
export const SECOND_ROUND_FREE = "Putaran kedua untuk seru-seruan, tanpa nilai. Sesudah semua tampil, pilih Penampilan Favorit.";

export type KaraokeRow = { id: string; groupAId: string | null; groupBId: string | null; time: string; status: KaraokeStatus };
/** The second performance of a saved pair, until it has a row of its own. */
export const secondTurnId = (rowId: string) => `${rowId}-b`;

/**
 * The saved rows as performances. A row from when the kelompok sang in pairs holds two: the first keeps
 * the row and its time, the second starts halfway to the next row. `scoringSecond` is the row whose
 * second kelompok was being scored.
 */
export function turnsOf(rows: readonly KaraokeRow[], scoringSecond: string | null = null): (Omit<KaraokeTurn, "group" | "order">)[] {
  const sorted = inOrder(rows);
  let half = TURN_MINUTES;
  return sorted.flatMap((row, i) => {
    if (!row.groupBId) return [{ id: row.id, time: row.time, status: row.status, groupId: row.groupAId }];
    const until = sorted[i + 1] ? Math.floor((minutes(sorted[i + 1].time) - minutes(row.time)) / 2) : 0;
    if (until > 0) half = until;
    const running = row.status === "berlangsung";
    const second = scoringSecond === row.id;
    return [
      { id: row.id, time: row.time, status: running && second ? "selesai" as const : row.status, groupId: row.groupAId },
      { id: secondTurnId(row.id), time: clock(minutes(row.time) + half), status: running && !second ? "menunggu" as const : row.status, groupId: row.groupBId },
    ];
  });
}

/**
 * The order with `by` places changed for one row, as the times each row gets: the rows keep the same set of times.
 * `place` counts from 1.
 */
export function movedTimes(turns: readonly { id: string; time: string }[], id: string, place: number): Map<string, string> {
  const sorted = inOrder(turns);
  const ids = sorted.map(turn => turn.id).filter(other => other !== id);
  ids.splice(Math.max(0, place - 1), 0, id);
  // Two rows at the same minute would swap back when read, so equal times are spread first.
  const times: number[] = [];
  for (const turn of sorted) times.push(Math.max(minutes(turn.time), (times[times.length - 1] ?? -1) + 1));
  return new Map(ids.map((rowId, i) => [rowId, clock(times[i])]));
}

/** The performance on stage: the one set live. Null before the first is called. */
export const activeTurn = (turns: readonly KaraokeTurn[], live: KaraokeLive): KaraokeTurn | null => turns.find(t => t.id === live.activeId) ?? null;

/** The performance after this one: the next still waiting, else an earlier one that was skipped. */
export function upcomingTurn<T extends { id: string; status: KaraokeStatus }>(turns: readonly T[], activeId: string | null): T | null {
  const from = turns.findIndex(t => t.id === activeId);
  return turns.slice(from + 1).find(t => t.status === "menunggu") ?? turns.find(t => t.status === "menunggu" && t.id !== activeId) ?? null;
}

type Placed = { id: string; round: number; status: KaraokeStatus };
/** Whether the room knows the order: not yet, the wheel is telling it now, or it does. */
export type OrderState = "tertutup" | "roda" | "terbuka";
/** The order as the room may read it while it is closed: whoever is waiting comes without its kelompok. */
export const hideOrder = (turns: readonly KaraokeTurn[]): (KaraokeTurn & { round: number })[] =>
  withRounds(turns).map(turn => (turn.status === "menunggu" ? { ...turn, groupId: null, group: "", hidden: true } : turn));

export type KaraokeStep = "idle" | "vote" | "done";
/** Where the one big button stands. A vote paused without finishing is idle again. */
export function stepOf(turn: KaraokeTurn | null, live: KaraokeLive): KaraokeStep {
  if (!turn) return "idle";
  if (turn.id === live.activeId && live.voting) return "vote";
  return turn.status === "selesai" ? "done" : "idle";
}

/*
 * The wheel that tells the order, once, before the first performance (owner, 29 Dec 2026): one spin per place, first on stage first, a kelompok leaves the
 * wheel once it has its place, and the last one left needs no spin. It is for show: the order is fixed before it starts. Every screen draws
 * the same spin from `shuffledAt`, so the stage and the panitia's phone turn together. `lead` is the wait before the
 * first spin, long enough for the stage screen's next reading.
 */
export const WHEEL_MS = { lead: 3_500, spin: 3_400, hold: 1_300 } as const;
export type WheelState = {
  phase: "siap" | "putar" | "henti" | "selesai";
  /** Places already told. */
  told: number;
  /** ms into this phase, and until the next one (null: nothing follows). */
  into: number;
  left: number | null;
};
const wheelSpins = (count: number) => Math.max(0, count - 1);
export const wheelMs = (count: number): number => (count > 1 ? WHEEL_MS.lead + wheelSpins(count) * (WHEEL_MS.spin + WHEEL_MS.hold) : 0);
/** Where the wheel for `count` kelompok stands, `elapsed` ms after it was started. */
export function wheelAt(elapsed: number, count: number): WheelState {
  if (elapsed >= wheelMs(count)) return { phase: "selesai", told: count, into: elapsed - wheelMs(count), left: null };
  if (elapsed < WHEEL_MS.lead) return { phase: "siap", told: 0, into: elapsed, left: WHEEL_MS.lead - elapsed };
  const round = WHEEL_MS.spin + WHEEL_MS.hold;
  const spin = Math.floor((elapsed - WHEEL_MS.lead) / round);
  const into = (elapsed - WHEEL_MS.lead) % round;
  return into < WHEEL_MS.spin
    ? { phase: "putar", told: spin, into, left: WHEEL_MS.spin - into }
    : { phase: "henti", told: spin + 1, into: into - WHEEL_MS.spin, left: round - into };
}
/** How far the wheel turns, in degrees, so that slice `index` of `slices` stops under the pointer; never exactly in its middle. */
export function wheelTurn(index: number, slices: number, seed: number): number {
  const slice = 360 / slices;
  const chance = Math.abs(Math.sin(seed + slices * 7.3)) % 1;
  return 5 * 360 - index * slice + (chance - 0.5) * slice * 0.6;
}

/** The performances the wheel tells: those of the first round, in their order. */
export const wheelOrder = <T extends { groupId: string | null }>(turns: readonly T[]): T[] => withRounds(turns).flatMap((turn, i) => (turn.round === 1 ? [turns[i]] : []));

/** Where the telling stands: `shuffledAt` is when the wheel was started, `count` how many performances it tells. */
export function orderState(shuffledAt: string | null | undefined, now: number, count: number): OrderState {
  const passed = shuffledAt ? now - Date.parse(shuffledAt) : NaN;
  return Number.isNaN(passed) ? "tertutup" : passed < wheelMs(count) ? "roda" : "terbuka";
}

/** Whose votes the counts are about: the kelompok on stage from its first vote on. */
export const countedGroup = (turn: KaraokeTurn | null): string | null => (turn && turn.status !== "menunggu" ? turn.groupId : null);

type State = { turns: KaraokeTurn[]; live: KaraokeLive };
type StepContext = { groups: readonly KaraokeGroup[]; /** The performance on stage has a score already. */ voted?: boolean; /** The room knows the order. */ told?: boolean; random?: () => number; newId?: () => string };

/** The performance called is still free to change: it has no score. A scoring opened by mistake and paused again does not fix it. */
const isFree = ({ live }: State, turn: KaraokeTurn & { round: number }, voted: boolean) =>
  turn.round === 1 && turn.id === live.activeId && !live.voting && (turn.status === "menunggu" || turn.status === "berlangsung" && !voted);
/** The places of the first round still to come after the one now called: these can be put in another order. */
export const movable = <T extends Placed>(turns: readonly T[], activeId: string | null): T[] => turns.filter(t => t.round === 1 && t.status === "menunggu" && t.id !== activeId);
/** Why the wheel cannot be started now (null: it can). */
export function wheelProblem({ turns, live }: State): string | null {
  const order = wheelOrder(turns);
  if (!order.length) return "Urutan tampil belum dibuat.";
  return live.voting || turns.some(turn => turn.status !== "menunggu") ? "Roda hanya diputar sebelum kelompok pertama dinilai." : null;
}

/** Gives these places of the first round their kelompok, in this order; the second round follows it. */
function arrange(turns: readonly KaraokeTurn[], places: readonly KaraokeTurn[], order: readonly KaraokeTurn[]): KaraokeTurn[] {
  const rounds = withRounds(turns);
  const given = new Map(places.map((place, i) => [place.id, order[i]]));
  const put = (turn: KaraokeTurn, from: KaraokeTurn | undefined): KaraokeTurn => (from ? { ...turn, groupId: from.groupId, group: from.group } : turn);
  const moved = turns.map(turn => put(turn, given.get(turn.id)));
  const first = moved.filter((_, i) => rounds[i].round === 1);
  const second = moved.filter((_, i) => rounds[i].round > 1).map(turn => turn.id);
  return moved.map(turn => {
    const place = second.indexOf(turn.id);
    return place < 0 || turn.status !== "menunggu" ? turn : put(turn, first[place % first.length]);
  });
}

/** Puts a kelompok of the first round on stage: as the performance now called while that is still free, else as the first to come. The others keep their order behind it. */
function callUp(state: State, id: string, voted: boolean): State {
  const { turns, live } = state;
  const rounds = withRounds(turns);
  const places = rounds.filter(t => isFree(state, t, voted) || movable(rounds, live.activeId).includes(t));
  const [slot] = places;
  const order = [...places.filter(t => t.id === id), ...places.filter(t => t.id !== id)];
  const all = arrange(turns, places, order).map((turn): KaraokeTurn => (turn.id === slot.id ? { ...turn, status: "menunggu" } : turn));
  return { turns: all, live: { ...live, screenMode: "tampil", activeId: slot.id, voting: false } };
}

/** One step of the panitia on the live state; throws KaraokeRefusal when the state does not allow it. */
export function applyKaraokeStep(state: State, input: KaraokeControlInput, context: StepContext): State {
  const { turns, live } = state;
  const active = activeTurn(turns, live);
  const scored = !active || isScored(state, active);
  const voted = context.voted ?? false;
  const mark = (id: string, status: KaraokeStatus) => turns.map(t => (t.id === id ? { ...t, status } : t));
  switch (input.action) {
    case "vote_open": {
      if (!active) throw new KaraokeRefusal(turns.length ? "Panggil dulu kelompok yang tampil." : "Belum ada kelompok di jadwal tampil.");
      if (active.status === "selesai") throw new KaraokeRefusal("Kelompok ini sudah selesai dinilai. Siapkan kelompok berikutnya.");
      if (!active.groupId) throw new KaraokeRefusal("Atur kelompok yang tampil dulu.");
      if (!scored) throw new KaraokeRefusal("Putaran kedua tidak dinilai. Sesudah semua tampil, buka vote Favorit.");
      return { turns: mark(active.id, "berlangsung"), live: { ...live, screenMode: "vote", activeId: active.id, voting: true } };
    }
    case "finish": {
      // A performance that is not judged goes from waiting straight to done.
      if (!active || !(active.status === "berlangsung" || (!scored && active.status === "menunggu"))) throw new KaraokeRefusal("Belum ada kelompok yang sedang dinilai.");
      return { turns: mark(active.id, "selesai"), live: { ...live, screenMode: "selesai", activeId: active.id, voting: false } };
    }
    case "next": {
      if (live.voting) throw new KaraokeRefusal("Tutup penilaian dulu sebelum pindah kelompok.");
      const next = input.id ? turns.find(t => t.id === input.id && t.status !== "selesai") : upcomingTurn(turns, active?.id ?? null);
      if (!next) throw new KaraokeRefusal(input.id ? "Kelompok ini sudah tampil atau tidak ada di jadwal." : "Semua kelompok sudah tampil.");
      const rounds = withRounds(turns);
      if (next.status === "menunggu" && rounds.find(t => t.id === next.id)?.round === 1) return callUp(state, next.id, voted);
      return { turns, live: { ...live, screenMode: "tampil", activeId: next.id, voting: false } };
    }
    case "pause":
      return { turns, live: { ...live, screenMode: "jeda", voting: false } };
    case "screen":
      if (input.mode === "vote" && !live.voting) throw new KaraokeRefusal("Layar Nilai hanya saat penilaian dibuka.");
      return { turns, live: { ...live, screenMode: input.mode } };
    case "spin": {
      const problem = wheelProblem(state);
      if (problem) throw new KaraokeRefusal(problem);
      return { turns, live: { ...live, screenMode: "jadwal", activeId: null, voting: false } };
    }
    case "shuffle": {
      if (context.told) throw new KaraokeRefusal("Urutan sudah diumumkan. Pindahkan kelompok satu per satu di Ubah.");
      const made = [...turns];
      // Nothing planned yet: a performance for every kelompok.
      if (!made.length) for (const group of context.groups) made.push({ id: context.newId?.() ?? group.id, order: 0, time: nextTurnTime(made), status: "menunggu", groupId: group.id, group: group.name });
      const places = movable(withRounds(made), live.activeId);
      if (places.length < 2) throw new KaraokeRefusal("Butuh paling sedikit dua kelompok yang belum dipanggil.");
      const order = [...places], random = context.random ?? Math.random;
      for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
      return { turns: inOrder(arrange(made, places, order)), live };
    }
    case "turn_move": {
      const places = movable(withRounds(turns), live.activeId);
      const from = places.findIndex(t => t.id === input.id), to = from + input.by;
      if (from < 0) throw new KaraokeRefusal("Kelompok yang sudah dipanggil tidak bisa dipindah.");
      if (!places[to]) return state;
      const order = [...places];
      [order[from], order[to]] = [order[to], order[from]];
      return { turns: arrange(turns, places, order), live };
    }
    case "podium":
      if (input.opened !== null && podiumProblem(state)) throw new KaraokeRefusal(podiumProblem(state)!);
      return state;
    case "favorit":
      if (favoritProblem(state)) throw new KaraokeRefusal(favoritProblem(state)!);
      return state;
    case "reset": {
      const rounds = withRounds(turns);
      return {
        turns: inOrder(turns.flatMap((turn, i) => (rounds[i].round === 1 ? [{ ...turn, status: "menunggu" as const }] : []))),
        live: { screenMode: "tim", activeId: null, voting: false },
      };
    }
    case "second_add": {
      const rounds = withRounds(turns).filter(t => t.groupId);
      if (!rounds.length) throw new KaraokeRefusal("Isi urutan tampil putaran pertama dulu.");
      if (rounds.some(t => t.round > 1)) throw new KaraokeRefusal("Putaran kedua sudah ada.");
      const next = minutes(nextTurnTime(turns));
      const gap = next - Math.max(...turns.map(turn => minutes(turn.time)));
      const all = [...turns, ...rounds.map(({ groupId, group }, i): KaraokeTurn => ({ id: context.newId?.() ?? "", order: 0, time: clock(next + ROUND_BREAK + i * gap), status: "menunggu", groupId, group }))];
      return { turns: inOrder(all), live };
    }
    case "turn_add": {
      const group = context.groups.find(g => g.id === input.groupId);
      if (!group) throw new KaraokeRefusal("Kelompok tidak ditemukan.");
      return { turns: inOrder([...turns, { id: context.newId?.() ?? "", order: 0, time: nextTurnTime(turns), status: "menunggu", groupId: group.id, group: group.name }]), live };
    }
    case "turn_delete": {
      const old = turns.find(t => t.id === input.id);
      if (!old) throw new KaraokeRefusal("Penampilan tidak ditemukan.");
      if (old.status !== "menunggu") throw new KaraokeRefusal("Kelompok yang sudah dinilai tidak bisa dihapus.");
      return { turns: inOrder(turns.filter(t => t.id !== old.id)), live: live.activeId === old.id ? { ...live, activeId: null } : live };
    }
  }
}

/*
 * The podium (owner, 29 Dec 2026): after the last performance the panitia tells the ranking on the stage screen, one press a
 * place, from the last to the winner; then the whole podium stays. The ranking is kept from the moment it opens, and the
 * server sends a screen only the places already told. Ranks and names, never a score.
 */
export type PodiumRow = { position: number; /** What is said: the same result shares it. */ rank: number; number: number; name: string; /** The result of all its votes, 0 to 100 with one decimal; null without a vote. */ percent: number | null };
export type RankedGroup = { id: string; rank: number; percent?: number | null };
/** "86,1%"; empty without a vote. */
export const percentText = (percent: number | null): string => (percent === null ? "" : `${percent.toLocaleString("id-ID", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`);
/** `rows`: only the places told, best first; `opened` one more than `count`: the whole podium. */
export type Podium = { count: number; opened: number; rows: PodiumRow[]; /** The stage screen only: when this was pressed, so the server knows what the screen has read. */ at?: string; /** The panitia only: no stage screen has read the last press yet, so the phones wait too. */ screenLate?: boolean };
export const isWholePodium = ({ count, opened }: Pick<Podium, "count" | "opened">): boolean => opened > count;
export function podiumProblem({ turns, live }: State): string | null {
  if (live.voting) return "Tutup penilaian dulu sebelum membuka podium.";
  return turns.length && turns.every(turn => turn.status === "selesai") ? null : "Podium dibuka sesudah semua kelompok tampil.";
}
/** Every kelompok that sang, best first; the same points share a rank, then the kelompok's own order. */
export function podiumRanking(groups: readonly { id: string; number: number }[], points: ReadonlyMap<string, number>): RankedGroup[] {
  const sorted = [...groups].sort((a, b) => (points.get(b.id) ?? 0) - (points.get(a.id) ?? 0) || a.number - b.number);
  return sorted.map(({ id }) => ({ id, rank: sorted.findIndex(other => (points.get(other.id) ?? 0) === (points.get(id) ?? 0)) + 1, percent: points.has(id) ? points.get(id)! / KARAOKE_POINTS_PER_SCORE : null }));
}
/** What a screen may show of it with `opened` places told; `all`: the panitia's own list. */
export function podiumOf(ranking: readonly RankedGroup[], opened: number, groups: readonly { id: string; number?: number; name: string }[], all = false): Podium {
  const rows = ranking.map(({ id, rank, percent }, i): PodiumRow => { const group = groups.find(item => item.id === id); return { position: i + 1, rank, number: group?.number ?? 0, name: group?.name ?? UNSET_GROUP, percent: percent ?? null }; });
  return { count: rows.length, opened: Math.min(opened, rows.length + 1), rows: all ? rows : rows.filter(row => row.position > rows.length - opened) };
}
/*
 * Penampilan Favorit (owner, 29 Dec 2026): the second round has no scores. Once everyone sang twice, each person picks one
 * kelompok, never their own; a BOD's vote counts like any other. It is an award of its own: the ranking, the podium and the
 * Klasemen know nothing of it. Who leads is told to nobody but the panitia, and to them once the vote is closed.
 */
export const FAVORIT_NAME = "Penampilan Favorit";
export type FavoritPhase = "buka" | "tutup" | "umum";
export type FavoritTeam = { id: string; number: number; name: string };
export type FavoritResult = FavoritTeam & { votes: number; percent: number };
export type Favorit = {
  phase: FavoritPhase;
  /** The stage screen shows it. */
  onScreen: boolean;
  /** Who can be picked, in the kelompok's own order. */
  teams: FavoritTeam[];
  voted: number;
  total: number;
  /** Told: the winner, or everyone who shares the most votes. Empty until then. */
  winners: FavoritResult[];
  /** The panitia only, once closed: every kelompok, the most votes first. */
  tally?: FavoritResult[];
  /** The panitia only: the winner is told, but no stage screen has read it yet, so the phones wait too. */
  screenLate?: boolean;
  /** The stage screen only: when the winner was told, so the server knows what the screen has read. */
  at?: string;
  /** My choice, on my own phone. */
  mine?: string | null;
};
/** Why the vote for the favourite cannot be held now (null: it can). */
export function favoritProblem({ turns, live }: State): string | null {
  if (!withRounds(turns).some(turn => turn.round > 1)) return "Vote Favorit untuk putaran kedua. Tambahkan putaran kedua dulu.";
  return !live.voting && turns.every(turn => turn.status === "selesai") ? null : "Vote Favorit dibuka sesudah semua kelompok tampil di putaran kedua.";
}
type FavoritState = Pick<Favorit, "phase" | "onScreen">;
/** One step of the panitia in the vote for the favourite; `voted`: how many voted so far. */
export function favoritStep(now: FavoritState | null, step: "buka" | "tutup" | "umumkan" | "sembunyi", voted: number): FavoritState {
  if (step === "buka") {
    if (now?.phase === "umum") throw new KaraokeRefusal("Penampilan Favorit sudah diumumkan.");
    return { phase: "buka", onScreen: true };
  }
  if (!now) throw new KaraokeRefusal("Buka vote Favorit dulu.");
  if (step === "sembunyi") return { ...now, onScreen: false };
  if (step === "tutup") {
    if (now.phase !== "buka") throw new KaraokeRefusal("Vote Favorit sudah ditutup.");
    return { phase: "tutup", onScreen: true };
  }
  if (now.phase === "buka") throw new KaraokeRefusal("Tutup vote Favorit dulu.");
  if (!voted) throw new KaraokeRefusal("Belum ada yang memilih, jadi belum ada Favorit.");
  return { phase: "umum", onScreen: true };
}
/** One vote per person: the last one they sent, should an earlier one still be saved. */
export function favoritTally(votes: readonly { voter: string; group: string; at: string }[], teams: readonly FavoritTeam[]): { voted: number; tally: FavoritResult[] } {
  const last = new Map<string, { group: string; at: number }>();
  for (const { voter, group, at } of votes) if (Date.parse(at) >= (last.get(voter)?.at ?? -Infinity)) last.set(voter, { group, at: Date.parse(at) });
  const picks = [...last.values()];
  const tally = teams.map(team => { const count = picks.filter(pick => pick.group === team.id).length; return { ...team, votes: count, percent: picks.length ? Math.round((count / picks.length) * 1000) / 10 : 0 }; });
  return { voted: picks.length, tally: tally.sort((a, b) => b.votes - a.votes || a.number - b.number) };
}
/** The most votes; the same number shares it. */
export const favoritWinners = (tally: readonly FavoritResult[]): FavoritResult[] => tally.filter(row => row.votes > 0 && row.votes === tally[0].votes);
export const favoritNames = (winners: readonly { name: string }[]): string => new Intl.ListFormat("id-ID").format(winners.map(({ name }) => name));
/** Why this person may not pick this kelompok (null: they may). */
export function favoritVoteRefusal({ favorit, groupId, voter }: { favorit: Pick<Favorit, "phase" | "teams"> | null; groupId: string; voter: { groupId: string | null; isBod: boolean } }): string | null {
  if (favorit?.phase !== "buka") return "Vote Favorit belum dibuka atau sudah ditutup.";
  if (!voter.groupId && !voter.isBod) return "Vote ini hanya untuk peserta kelompok dan BOD.";
  if (voter.groupId === groupId) return "Kelompokmu sendiri tidak bisa dipilih.";
  return favorit.teams.some(team => team.id === groupId) ? null : "Kelompok tidak ditemukan. Muat ulang halaman.";
}
/** POST /karaoke: my favourite of the second round (replacing mine while the vote is open). */
export const favoritVoteSchema = z.object({ favorit: uuid }).strict();

/** Phones tell a place of the podium, and the order of the wheel, this long after a stage screen has read it, so that screen is always first. */
export const PODIUM_PHONE_MS = 5_000;
/** A stage screen reads a press within a few seconds; past this the panitia is told to look at it. */
export const PODIUM_SCREEN_LATE_MS = 7_000;

/**
 * Why this person may not score this performance now (null: they may). The kelompok on stage never scores
 * itself, a BOD in it neither (owner, 28 Dec 2026, evening); outside a kelompok only BOD score (as the jury). One row per person per performance:
 * sending again replaces it while the vote is open (the design's "Ubah nilai").
 */
export function karaokeVoteRefusal(input: { turn: KaraokeTurn | null; live: KaraokeLive; voter: { groupId: string | null; isBod: boolean } }): string | null {
  const { turn, live, voter } = input;
  if (!turn?.groupId || !live.voting || live.activeId !== turn.id || turn.status !== "berlangsung") return "Penilaian untuk penampilan ini belum dibuka atau sudah ditutup.";
  if (voter.groupId === turn.groupId) return "Kelompokmu tidak menilai dirinya sendiri.";
  if (!voter.groupId && !voter.isBod) return "Penilaian hanya untuk peserta kelompok dan BOD.";
  return null;
}

export type KaraokeVoteScores = Record<KaraokeScoreKey, number>;
/** `creativity` is empty in a vote from before migration 202612280060. */
export type KaraokeVoteRow = { battle_id: string; team_group_id: string; is_bod: boolean | null; vocal: number | null; stage: number | null; creativity?: number | null; teamwork: number | null };

/** What one person gave as the saved scores; a criterion not in use is 0. Null while something is missing. */
export function karaokeVoteScores(marks: KaraokeMarks, criteria: readonly { id: KaraokeScoreKey }[]): KaraokeVoteScores | null {
  if (criteria.some(({ id }) => marks[id] === undefined)) return null;
  const of = (id: KaraokeScoreKey) => (criteria.some(item => item.id === id) ? marks[id] ?? 0 : 0);
  return { vocal: of("vocal"), stage: of("stage"), creativity: of("creativity"), teamwork: of("teamwork") };
}

/** A saved vote back as what was given, for the form. A vote given in the other role is not mine any more. */
export function karaokeMarksOf(row: Partial<Record<KaraokeScoreKey | "is_bod", unknown>>, isBod: boolean, criteria: readonly { id: KaraokeScoreKey }[]): KaraokeMarks | null {
  if ((row.is_bod === true) !== isBod) return null;
  return Object.fromEntries(criteria.flatMap(({ id }) => (typeof row[id] === "number" ? [[id, row[id]]] : [])));
}
/** Migration 202612270030 lets `bod_weight_pct` be empty. */
export const KARAOKE_EQUAL_MIGRATION = "202612270030_main_wam_karaoke_setara.sql";
/** Migration 202612280060 adds the fourth score and saves 60% BOD, 40% participants with the owner's four criteria. */
export const KARAOKE_JURY_MIGRATION = "202612280060_main_wam_karaoke_juri.sql";
/** The saved share of the BOD jury; empty: every vote counts the same; no settings yet: 60% (owner, 28 Dec 2026). */
export const karaokeBodWeight = (value: unknown): number | null =>
  (value === undefined ? DEFAULT_BOD_WEIGHT : typeof value === "number" && Number.isFinite(value) ? value : null);
export type KaraokePointSettings = { includeStandings: boolean; bodWeight: number | null; criteria?: KaraokeCriteria };
/** Points per 0 to 100 combined score: 92.3 gives 923 (the scale of the Klasemen's sample, "Karaoke 923"). */
export const KARAOKE_POINTS_PER_SCORE = 10;

/**
 * The Karaoke points of each kelompok for the Klasemen. One performance (a row and the kelompok on
 * stage): each vote is its scores mixed by the share of the criteria. The audience's average and the BOD's average
 * are then mixed by the BOD weight, and with only one of the two, that one counts; without a BOD weight every
 * vote counts the same, a BOD's too.
 * Points = combined x 10, rounded. A kelompok on stage more than once gets the average of its
 * performances. With "Ikut klasemen" off, no points at all.
 */
export function karaokePoints(votes: readonly KaraokeVoteRow[], settings: KaraokePointSettings): Map<string, number> {
  const result = new Map<string, number>();
  if (!settings.includeStandings) return result;
  const criteria = settings.criteria ?? KARAOKE_CRITERIA;
  const perf = new Map<string, { group: string; audience: number[]; bod: number[] }>();
  for (const vote of votes) {
    const key = `${vote.battle_id}|${vote.team_group_id}`;
    const entry = perf.get(key) ?? { group: vote.team_group_id, audience: [], bod: [] };
    const scores: Record<string, number> = { vocal: vote.vocal ?? 0, stage: vote.stage ?? 0, teamwork: vote.teamwork ?? 0, ...(typeof vote.creativity === "number" ? { creativity: vote.creativity } : {}) };
    (vote.is_bod ? entry.bod : entry.audience).push(mixCriteria(scores, criteria) ?? 0);
    perf.set(key, entry);
  }
  const mean = (list: number[]) => list.reduce((sum, value) => sum + value, 0) / list.length;
  const byGroup = new Map<string, number[]>();
  for (const { group, audience, bod } of perf.values()) {
    const combined = mixSides(audience, bod, settings.bodWeight) ?? 0;
    byGroup.set(group, [...(byGroup.get(group) ?? []), combined * KARAOKE_POINTS_PER_SCORE]);
  }
  for (const [group, list] of byGroup) result.set(group, Math.round(mean(list)));
  return result;
}

export const karaokeCriteriaView = ({ list, even }: KaraokeCriteria): KaraokeView["criteria"] => shares({ list, even }).map(({ id, label, weight }) => ({ id, label, weight }));

/** Mode demo with nothing saved: the sample, the third kelompok being scored (31 of 50, BOD 1 of 2). */
export function sampleKaraokeView(me?: { groupName: string; isBod: boolean }): KaraokeView {
  const groups = SAMPLE_GROUPS_V2.map(g => ({ id: g.id, name: g.name, number: g.number }));
  const idOf = (name: string) => groups.find(g => g.name.toLowerCase() === name.toLowerCase())?.id ?? null;
  const turns = inOrder(SAMPLE_KARAOKE_TURNS.map(t => ({ ...t, groupId: idOf(t.group) })));
  const activeId = turns.find(t => t.status === "berlangsung")?.id ?? null;
  return {
    demo: true, migrated: true, turns, order: "terbuka", groups, bodWeight: DEFAULT_BOD_WEIGHT, criteria: karaokeCriteriaView(KARAOKE_CRITERIA), canReset: true,
    live: { screenMode: "vote", activeId, voting: true },
    counts: { audience: 31, audienceTotal: 50, bod: 1, bodTotal: 2 },
    ...(me ? { me: { groupId: idOf(me.groupName), groupName: me.groupName, isBod: me.isBod, mine: null } } : {}),
  };
}
