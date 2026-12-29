import { z } from "zod";
import { criteriaProblem, criterionSchema, DEFAULT_BOD_WEIGHT, mixCriteria, mixSides, parseCriterion, type Criteria } from "./penilaian";
import { SAMPLE_GROUPS_V2, SAMPLE_KARAOKE_TURNS, type KaraokeScreenMode } from "./sample-v2";

/*
 * Karaoke Battle as the screens see it, from the tables of migration 202612190003: mw_karaoke_battles
 * (one row per performance: the kelompok, its time, its status), mw_karaoke_state (the one live row:
 * screen mode, the performance on stage, whether it is being scored, BOD weight) and mw_karaoke_votes
 * (one row per person per performance, scores kept as 0 to 100, is_bod for the jury). Everyone gives every
 * criterion 1 to 100, a participant the same ones as the BOD jury; only their share differs (owner, 28 Dec 2026). The kelompok sing in
 * turns and each is scored right after singing; nobody is paired against anybody (owner, 26 Dec 2026).
 * The server reads and writes them (src/lib/server/main-wam/karaoke.ts); this file is what both sides
 * share: the shapes, the bodies the APIs take, the panitia's steps (the server applies them to what is
 * saved; Mode demo's sample applies them on the phone, nothing is saved), the vote rules and the points
 * for the Klasemen. Scores are never shown, on a phone or the big screen: only how many votes came in.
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
};
export type KaraokeLive = {
  screenMode: KaraokeScreenMode;
  activeId: string | null;
  voting: boolean;
  /** The second round is judged too; without it that round is for fun (owner, 28 Dec 2026). */
  secondScored?: boolean;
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
export type KaraokeCriteriaSet = Omit<Criteria, "list"> & { list: { id: KaraokeScoreKey; label: string; weight: number }[] };
/** `second`: what the second round is judged on (owner, 29 Dec 2026: the fun round has its own criteria). */
export type KaraokeCriteria = KaraokeCriteriaSet & { second?: KaraokeCriteriaSet };
export const KARAOKE_CRITERIA: KaraokeCriteria = {
  even: false,
  list: [
    { id: "vocal", label: "Teknik Vokal", weight: 40 }, { id: "stage", label: "Penampilan Panggung", weight: 25 },
    { id: "creativity", label: "Kreativitas & Konsep", weight: 20 }, { id: "teamwork", label: "Kekompakan Tim", weight: 15 },
  ],
};
/** The second round until Admin saves its own: the two criteria the owner took out of the first round, both counting the same. */
export const KARAOKE_SECOND_CRITERIA: KaraokeCriteriaSet = { even: true, list: KARAOKE_CRITERIA.list.filter(item => item.id === "creativity" || item.id === "teamwork").map((item, i) => ({ ...item, weight: i ? 40 : 60 })) };
/** What a performance of this round is judged on. */
export const criteriaOf = (criteria: KaraokeCriteria, round: number): KaraokeCriteriaSet => (round > 1 ? criteria.second ?? KARAOKE_SECOND_CRITERIA : criteria);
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

const criteriaSetSchema = z.object({
  even: z.boolean(),
  list: z.array(criterionSchema.extend({ id: z.enum(KARAOKE_SCORES) })).min(1, "Pakai paling sedikit satu kriteria.").max(KARAOKE_SCORES.length),
}).superRefine((value, context) => {
  const problem = new Set(value.list.map(item => item.id)).size !== value.list.length ? "Kriteria tidak dikenali." : criteriaProblem(value);
  if (problem) context.addIssue({ code: "custom", message: problem });
});
export const karaokeCriteriaSchema = criteriaSetSchema.and(z.object({ second: criteriaSetSchema.optional() }));

function parseCriteriaSet(value: unknown, otherwise: KaraokeCriteriaSet): KaraokeCriteriaSet {
  const raw = (value ?? {}) as Record<string, unknown>;
  const list = (Array.isArray(raw.list) ? raw.list : []).map(parseCriterion).flatMap(item => (item && isScoreKey(item.id) ? [{ ...item, id: item.id }] : []));
  return list.length ? { list, even: raw.even !== false } : otherwise;
}
/** The saved criteria (jsonb); nothing saved yet means the owner's four, and for the second round its own two. */
export const parseKaraokeCriteria = (value: unknown): KaraokeCriteria =>
  ({ ...parseCriteriaSet(value, KARAOKE_CRITERIA), second: parseCriteriaSet((value as { second?: unknown } | null | undefined)?.second, KARAOKE_SECOND_CRITERIA) });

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
  /** What everyone judges the performance now on stage on, by its round; weight in percent, null while every criterion counts the same. */
  criteria: { id: KaraokeScoreKey; label: string; weight: number | null }[];
  /** The same for the second round, for the panitia. */
  secondCriteria?: KaraokeView["criteria"];
  /** The order was shuffled a moment ago and is still turning on the stage screen: a phone waits with it. */
  shuffling?: boolean;
  /** Someone scored already: the order cannot be shuffled any more. */
  orderLocked?: boolean;
  /** The panitia's side: when the order was last shuffled and how many ms ago that is, for the wheel. */
  shuffledAt?: string | null;
  shuffledAgo?: number | null;
  /** The panitia may put everything back to the start (mode uji only), and how many scores that removes. */
  canReset?: boolean;
  savedVotes?: number;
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
const time = z.string().trim().regex(/^([01]\d|2[0-3])[.:][0-5]\d$/, "Tulis jam seperti 19.30.");
/** POST /kelola/karaoke: one step of the panitia. */
export const karaokeControlSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("vote_open") }).strict(),
  z.object({ action: z.literal("finish") }).strict(),
  /** `id`: this waiting kelompok instead of the next in order (one that is ready first). */
  z.object({ action: z.literal("next"), id: z.string().min(1).max(64).optional() }).strict(),
  z.object({ action: z.literal("pause") }).strict(),
  z.object({ action: z.literal("screen"), mode: z.enum(KARAOKE_SCREEN_MODES) }).strict(),
  z.object({ action: z.literal("shuffle") }).strict(),
  /** Back to the start for another try: only in mode uji (the server refuses it otherwise). */
  z.object({ action: z.literal("reset") }).strict(),
  /** The second round: every kelompok of the first once more, in the same order. */
  z.object({ action: z.literal("second_add") }).strict(),
  /** Whether the second round is judged. */
  z.object({ action: z.literal("second_scored"), on: z.boolean() }).strict(),
  z.object({ action: z.literal("turn_save"), id: z.string().min(1).max(64).optional(), groupId: uuid, time }).strict(),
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
 * always judged, the second (its own criteria) while the panitia's switch is on.
 */
export function withRounds<T extends { groupId: string | null }>(turns: readonly T[]): (T & { round: number })[] {
  const times = new Map<string, number>();
  return turns.map(turn => {
    const round = turn.groupId ? (times.get(turn.groupId) ?? 0) + 1 : 1;
    if (turn.groupId) times.set(turn.groupId, round);
    return { ...turn, round };
  });
}
export const isScoredRound = (round: number, secondScored: boolean | undefined): boolean => round === 1 || secondScored === true;
/** Is this performance judged at all? */
export const isScored = ({ turns, live }: Pick<KaraokeView, "turns" | "live">, turn: { id: string }): boolean =>
  isScoredRound(withRounds(turns).find(t => t.id === turn.id)?.round ?? 1, live.secondScored);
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
export const SECOND_ROUND_FREE = "Putaran kedua untuk seru-seruan, tanpa penilaian.";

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

/** The performance on the control card: the one set live, else the first not finished, else the last. */
export function activeTurn(turns: readonly KaraokeTurn[], live: KaraokeLive): KaraokeTurn | null {
  return turns.find(t => t.id === live.activeId) ?? turns.find(t => t.status !== "selesai") ?? turns[turns.length - 1] ?? null;
}

/** The performance after this one: the next still waiting, else an earlier one that was skipped. */
export function upcomingTurn<T extends { id: string; status: KaraokeStatus }>(turns: readonly T[], activeId: string | null): T | null {
  const from = turns.findIndex(t => t.id === activeId);
  return turns.slice(from + 1).find(t => t.status === "menunggu") ?? turns.find(t => t.status === "menunggu" && t.id !== activeId) ?? null;
}

export type KaraokeStep = "idle" | "vote" | "done";
/** Where the one big button stands. A vote paused without finishing is idle again. */
export function stepOf(turn: KaraokeTurn | null, live: KaraokeLive): KaraokeStep {
  if (!turn) return "idle";
  if (turn.id === live.activeId && live.voting) return "vote";
  return turn.status === "selesai" ? "done" : "idle";
}

/*
 * The wheel that tells a new order (owner, 29 Dec 2026): one spin per place, first on stage first, a kelompok leaves the
 * wheel once it has its place, and the last one left needs no spin. The order itself is already saved; every screen draws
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
/** Where the wheel for `count` kelompok stands, `elapsed` ms after the shuffle. */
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

/** The kelompok the wheel is about: those of the first round, in their new order. */
export const wheelOrder = <T extends { groupId: string | null }>(turns: readonly T[]): T[] => withRounds(turns).flatMap((turn, i) => (turn.round === 1 && turn.groupId ? [turns[i]] : []));

/** The wheel is still telling the order of `count` kelompok; until then no phone tells it. */
export function justShuffled(shuffledAt: string | null | undefined, now: number, count: number): boolean {
  const passed = shuffledAt ? now - Date.parse(shuffledAt) : NaN;
  return passed > -5_000 && passed < wheelMs(count);
}

/** Whose votes the counts are about: the kelompok on stage from its first vote on. */
export const countedGroup = (turn: KaraokeTurn | null): string | null => (turn && turn.status !== "menunggu" ? turn.groupId : null);

type State = { turns: KaraokeTurn[]; live: KaraokeLive };
type StepContext = { groups: readonly KaraokeGroup[]; /** Votes are saved for some performance. */ voted?: boolean; random?: () => number; newId?: () => string };

export const ORDER_LOCKED = "Urutan terkunci karena sudah ada kelompok yang dinilai.";
/** The order may be shuffled until the first score: opening the vote by mistake, without a score, does not lock it. */
export const isOrderLocked = ({ turns, live }: State, voted: boolean): boolean => voted || live.voting || turns.some(turn => turn.status === "selesai");

/** One step of the panitia on the live state; throws KaraokeRefusal when the state does not allow it. */
export function applyKaraokeStep(state: State, input: KaraokeControlInput, context: StepContext): State {
  const { turns, live } = state;
  const active = activeTurn(turns, live);
  const scored = !active || isScored(state, active);
  const mark = (id: string, status: KaraokeStatus) => turns.map(t => (t.id === id ? { ...t, status } : t));
  switch (input.action) {
    case "vote_open": {
      if (!active) throw new KaraokeRefusal("Belum ada kelompok di jadwal tampil.");
      if (active.status === "selesai") throw new KaraokeRefusal("Kelompok ini sudah selesai dinilai. Siapkan kelompok berikutnya.");
      if (!active.groupId) throw new KaraokeRefusal("Atur kelompok yang tampil dulu.");
      if (!scored) throw new KaraokeRefusal("Putaran kedua tidak dinilai. Nyalakan saklarnya dulu kalau ingin dinilai.");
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
      return { turns, live: { ...live, screenMode: "tampil", activeId: next.id, voting: false } };
    }
    case "pause":
      return { turns, live: { ...live, screenMode: "jeda", voting: false } };
    case "screen":
      if (input.mode === "vote" && !live.voting) throw new KaraokeRefusal("Layar Nilai hanya saat penilaian dibuka.");
      return { turns, live: { ...live, screenMode: input.mode } };
    case "shuffle": {
      if (isOrderLocked(state, context.voted ?? false)) throw new KaraokeRefusal(ORDER_LOCKED);
      const rounds = withRounds(turns);
      const slots = (first: boolean) => turns.filter((_, i) => (rounds[i].round === 1) === first);
      const planned = slots(true).flatMap(t => context.groups.find(g => g.id === t.groupId) ?? []);
      const pool = [...planned, ...context.groups.filter(g => !planned.includes(g))];
      if (pool.length < 2) throw new KaraokeRefusal("Butuh paling sedikit dua kelompok.");
      const random = context.random ?? Math.random;
      for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
      const shuffled = slots(true);
      // The second round follows the same new order.
      const again = slots(false).map((slot, i): KaraokeTurn => ({ ...slot, status: "menunggu", groupId: pool[i % pool.length].id, group: pool[i % pool.length].name }));
      pool.forEach((group, i) => {
        const slot = shuffled[i] ?? { id: context.newId?.() ?? "", order: i + 1, time: nextTurnTime([...shuffled, ...again]), status: "menunggu" as const };
        shuffled[i] = { ...slot, status: "menunggu", groupId: group.id, group: group.name };
      });
      return { turns: inOrder([...shuffled, ...again]), live: { ...live, screenMode: "jadwal", activeId: shuffled[0].id || null, voting: false } };
    }
    case "reset": {
      const rounds = withRounds(turns);
      return {
        turns: inOrder(turns.flatMap((turn, i) => (rounds[i].round === 1 ? [{ ...turn, status: "menunggu" as const }] : []))),
        live: { screenMode: "tim", activeId: null, voting: false, secondScored: false },
      };
    }
    case "second_add": {
      const rounds = withRounds(turns).filter(t => t.groupId);
      if (!rounds.length) throw new KaraokeRefusal("Isi urutan tampil putaran pertama dulu.");
      if (rounds.some(t => t.round > 1)) throw new KaraokeRefusal("Putaran kedua sudah ada.");
      const next = minutes(nextTurnTime(turns));
      const gap = next - Math.max(...turns.map(turn => minutes(turn.time)));
      const all = [...turns, ...rounds.map(({ groupId, group }, i): KaraokeTurn => ({ id: context.newId?.() ?? "", order: 0, time: clock(next + ROUND_BREAK + i * gap), status: "menunggu", groupId, group }))];
      // Judged from the start, on its own criteria (owner, 29 Dec 2026); the switch can still turn that off.
      return { turns: inOrder(all), live: { ...live, secondScored: true } };
    }
    case "second_scored": {
      if (live.voting && active && (withRounds(turns).find(t => t.id === active.id)?.round ?? 1) > 1) throw new KaraokeRefusal("Tutup penilaian dulu sebelum mengubah saklar.");
      return { turns, live: { ...live, secondScored: input.on } };
    }
    case "turn_save": {
      const group = context.groups.find(g => g.id === input.groupId);
      if (!group) throw new KaraokeRefusal("Kelompok tidak ditemukan.");
      const values = { groupId: group.id, group: group.name, time: input.time.replace(":", ".") };
      if (!input.id) return { turns: inOrder([...turns, { id: context.newId?.() ?? "", order: 0, status: "menunggu", ...values }]), live };
      const old = turns.find(t => t.id === input.id);
      if (!old) throw new KaraokeRefusal("Penampilan tidak ditemukan.");
      if (old.status !== "menunggu") throw new KaraokeRefusal("Kelompok yang sudah dinilai tidak bisa diubah.");
      return { turns: inOrder(turns.map(t => (t.id === old.id ? { ...t, ...values } : t))), live };
    }
    case "turn_delete": {
      const old = turns.find(t => t.id === input.id);
      if (!old) throw new KaraokeRefusal("Penampilan tidak ditemukan.");
      if (old.status !== "menunggu") throw new KaraokeRefusal("Kelompok yang sudah dinilai tidak bisa dihapus.");
      return { turns: inOrder(turns.filter(t => t.id !== old.id)), live: live.activeId === old.id ? { ...live, activeId: null } : live };
    }
  }
}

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
/** `creativity` is empty in a vote from before migration 202612280060. `round`: of the performance it is for; left out, the first. */
export type KaraokeVoteRow = { round?: number; battle_id: string; team_group_id: string; is_bod: boolean | null; vocal: number | null; stage: number | null; creativity?: number | null; teamwork: number | null };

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
/** Migration 202612280090 adds the switch of the second round. */
export const KARAOKE_SECOND_MIGRATION = "202612280090_main_wam_dose_karaoke.sql";
/** The saved share of the BOD jury; empty: every vote counts the same; no settings yet: 60% (owner, 28 Dec 2026). */
export const karaokeBodWeight = (value: unknown): number | null =>
  (value === undefined ? DEFAULT_BOD_WEIGHT : typeof value === "number" && Number.isFinite(value) ? value : null);
export type KaraokePointSettings = { includeStandings: boolean; bodWeight: number | null; criteria?: KaraokeCriteria };
/** Points per 0 to 100 combined score: 92.3 gives 923 (the scale of the Klasemen's sample, "Karaoke 923"). */
export const KARAOKE_POINTS_PER_SCORE = 10;

/**
 * The Karaoke points of each kelompok for the Klasemen. One performance (a row and the kelompok on
 * stage): each vote is its scores mixed by the share of its round's criteria. The audience's average and the BOD's average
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
    (vote.is_bod ? entry.bod : entry.audience).push(mixCriteria(scores, criteriaOf(criteria, vote.round ?? 1)) ?? 0);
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

export const karaokeCriteriaView = ({ list, even }: KaraokeCriteriaSet): KaraokeView["criteria"] => list.map(({ id, label, weight }) => ({ id, label, weight: even ? null : weight }));

/** Mode demo with nothing saved: the sample, the third kelompok being scored (31 of 50, BOD 1 of 2). */
export function sampleKaraokeView(me?: { groupName: string; isBod: boolean }): KaraokeView {
  const groups = SAMPLE_GROUPS_V2.map(g => ({ id: g.id, name: g.name, number: g.number }));
  const idOf = (name: string) => groups.find(g => g.name.toLowerCase() === name.toLowerCase())?.id ?? null;
  const turns = inOrder(SAMPLE_KARAOKE_TURNS.map(t => ({ ...t, groupId: idOf(t.group) })));
  return {
    demo: true, migrated: true, turns, groups, bodWeight: DEFAULT_BOD_WEIGHT, criteria: karaokeCriteriaView(KARAOKE_CRITERIA), secondCriteria: karaokeCriteriaView(KARAOKE_SECOND_CRITERIA), orderLocked: true, canReset: true,
    live: { screenMode: "vote", activeId: turns.find(t => t.status === "berlangsung")?.id ?? null, voting: true },
    counts: { audience: 31, audienceTotal: 50, bod: 1, bodTotal: 2 },
    ...(me ? { me: { groupId: idOf(me.groupName), groupName: me.groupName, isBod: me.isBod, mine: null } } : {}),
  };
}
