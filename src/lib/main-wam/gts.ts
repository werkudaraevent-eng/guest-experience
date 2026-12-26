import { z } from "zod";
import type { NameScore } from "./gts-nama";
import type { GameStatus } from "./admin/game-data";
import { SAMPLE_GROUPS_V2, SAMPLE_GTS_SESSIONS } from "./sample-v2";

/*
 * Guess the Spot (GTS) as the screens see it, from the game tables of migration 202612190003:
 * mw_gts_sessions (status dibuka/selesai, opens_at, closes_at), mw_gts_slots (one per level: grid,
 * target, points), mw_gts_spots (name, image_key, distractors) and mw_gts_attempts (one row per
 * person per level). The server reads and writes them (src/lib/server/main-wam/gts.ts); this file is
 * what both sides share: the shapes, the bodies the APIs take, and the scoring, which runs on the
 * server only (the client never sends points). Mode demo with no session saved: the sample.
 * A spot of the kategori "teman" is a colleague's photo (Guess the Person): the name is typed, without choices.
 */

export type GtsAttemptView = {
  /** The level was started (the server's clock runs from then). */
  started: boolean;
  /** The guess was given: the level is over for this person. */
  done: boolean;
  guessed: string | null;
  correct: boolean;
  points: number;
  /** The spot's name, only once the guess is given. */
  answer: string | null;
  /** A colleague's photo only: how near the typed name was. */
  score?: NameScore;
};

export type GtsLevelView = {
  level: number;
  label: string;
  grid: number;
  targetSec: number;
  pointsFast: number;
  pointsSlow: number;
  guessBonus: number;
  /** A short-lived address of the spot's photo; null while none is uploaded. */
  imageUrl: string | null;
  /** A spot is set and its photo is there (the sample is always ready, drawn with numbers). */
  ready: boolean;
  /** A colleague's photo: the name is typed, and `options` stays empty. */
  person?: boolean;
  /** The answer and the distractors, in an order that does not give the answer away. */
  options: string[];
  /** Mode demo's sample only: the answer, checked on the phone (nothing is saved). */
  sampleAnswer?: string;
  attempt: GtsAttemptView | null;
};

export type GtsSessionView = {
  id: string;
  title: string;
  status: GameStatus;
  /** Dibuka and not past its closing time: levels can be played now. */
  open: boolean;
  /** "10.30 sampai 11.30" (WIB), or empty. */
  window: string;
  levels: GtsLevelView[];
};

export type GtsView = {
  /** Mode demo's sample: played on the phone, nothing saved. */
  sample: boolean;
  /** false: the game tables are not there yet. */
  migrated: boolean;
  group: { number: number; name: string } | null;
  /** In a kelompok (only a kelompok's members play; their points go to the Klasemen). */
  canPlay: boolean;
  /** This person's Guess the Spot points so far. */
  points: number;
  sessions: GtsSessionView[];
};

export type GtsGroupProgress = { id: string; number: number; name: string; members: number; players: number; levelsDone: number; points: number };
export type GtsControlLevel = { level: number; label: string; grid: number; spot: string | null; hasPhoto: boolean; person?: boolean };
export type GtsControlSession = { id: string; title: string; status: GameStatus; open: boolean; window: string; levels: GtsControlLevel[]; groups: GtsGroupProgress[] };
export type GtsControlView = { sample: boolean; migrated: boolean; sessions: GtsControlSession[] };

const sessionId = z.uuid("Sesi tidak dikenali.");
const level = z.number().int().min(1).max(5);

/** POST to the participant's API: start a level (the clock starts on the server), then give the one guess. */
export const gtsPlaySchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("mulai"), sessionId, level }).strict(),
  z.object({ action: z.literal("tebak"), sessionId, level, guess: z.string().trim().min(1).max(120) }).strict(),
]);
export type GtsPlayInput = z.infer<typeof gtsPlaySchema>;

/** PUT to the panitia's API: Buka 1 jam, +15 menit, Tutup dan simpan. */
export const gtsControlSchema = z.object({ id: sessionId, action: z.enum(["buka", "tambah", "tutup"]) }).strict();
export type GtsControlInput = z.infer<typeof gtsControlSchema>;

export const GTS_OPEN_MINUTES = 60;
export const GTS_EXTRA_MINUTES = 15;

/** Points of one level: fast (within the slot's target) or slow for the puzzle, plus the bonus for a right guess; a typed name earns the bonus by its score. */
export function gtsPoints(slot: { targetSec: number; pointsFast: number; pointsSlow: number; guessBonus: number }, durationSec: number, guess: boolean | NameScore): number {
  const solve = durationSec <= slot.targetSec ? slot.pointsFast : slot.pointsSlow;
  const share = typeof guess === "number" ? guess / 100 : guess ? 1 : 0;
  return Math.max(0, solve) + Math.round(Math.max(0, slot.guessBonus) * share);
}

/** What a typed name earned, in words. */
export function gtsNameText(score: NameScore, points: number): string {
  if (score === 100) return `Tepat, +${points} poin`;
  return score === 50 ? `Hampir tepat, +${points} poin` : `Belum tepat, +${points} poin susun`;
}

/** A session with colleagues' photos (Guess the Person) shows only the levels that have a photo set, so the panitia choose how many there are. */
export const gtsShownLevels = <T>(levels: readonly T[], of: (level: T) => { person: boolean; filled: boolean }): T[] =>
  levels.some(level => of(level).person) ? levels.filter(level => of(level).filled) : [...levels];

/**
 * Whether a session takes plays now: dibuka, and not past closes_at. A closes_at at or before opens_at
 * is left from an earlier round (Admin WAM opens without clearing it) and does not count.
 */
export function gtsSessionOpen(row: { status: string; opensAt: string | null; closesAt: string | null }, now: Date): boolean {
  if (row.status !== "dibuka") return false;
  if (!row.closesAt) return true;
  const closes = Date.parse(row.closesAt);
  if (!Number.isFinite(closes)) return true;
  const opens = row.opensAt ? Date.parse(row.opensAt) : NaN;
  if (Number.isFinite(opens) && closes <= opens) return true;
  return now.getTime() < closes;
}

const norm = (value: string) => value.trim().toLocaleLowerCase("id");
/** A guess against the spot's name, ignoring case and spaces at the ends. */
export const gtsGuessRight = (guess: string, answer: string) => norm(guess) !== "" && norm(guess) === norm(answer);

/** The answer and up to 3 distractors, without repeats, sorted by name so the order gives nothing away. */
export function gtsOptions(answer: string, distractors: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const option of [answer, ...distractors]) {
    const value = option.trim();
    if (!value || seen.has(norm(value))) continue;
    seen.add(norm(value));
    out.push(value);
    if (out.length === 4) break;
  }
  return out.sort((a, b) => a.localeCompare(b, "id"));
}

/** Mode demo's participant view (nothing saved; the puzzle is drawn with numbers). */
export function sampleGtsView(group: GtsView["group"]): GtsView {
  return {
    sample: true,
    migrated: true,
    group,
    canPlay: true,
    points: 0,
    sessions: SAMPLE_GTS_SESSIONS.map(session => ({
      id: session.id,
      title: session.title,
      status: session.status === "open" ? "dibuka" : "belum",
      open: session.status === "open",
      window: session.exampleWindow,
      levels: session.levels.map(level => ({
        level: level.level, label: level.label, grid: level.grid, targetSec: level.targetSec,
        pointsFast: level.pointsFast, pointsSlow: level.pointsSlow, guessBonus: level.guessBonus,
        imageUrl: null, ready: true, person: session.person, options: session.person ? [] : [...level.options], sampleAnswer: level.answer, attempt: null,
      })),
    })),
  };
}

/** Mode demo's panitia view (the buttons change only the screen). */
export function sampleGtsControlView(): GtsControlView {
  return {
    sample: true,
    migrated: true,
    sessions: SAMPLE_GTS_SESSIONS.map(session => ({
      id: session.id,
      title: session.title,
      status: session.status === "open" ? "dibuka" : "belum",
      open: session.status === "open",
      window: session.exampleWindow,
      levels: session.levels.map(level => ({ level: level.level, label: level.label, grid: level.grid, spot: level.answer, hasPhoto: false, person: session.person })),
      groups: SAMPLE_GROUPS_V2.map(group => ({ id: group.id, number: group.number, name: group.name, members: group.members.length, players: 0, levelsDone: 0, points: 0 })),
    })),
  };
}
