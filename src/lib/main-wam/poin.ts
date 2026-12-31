import { z } from "zod";
import type { HeldVerdict, PostLook } from "./kualitas";

/*
 * Points for activities (owner, 23 Dec 2026; migration 202612230002). Set in Admin WAM 2026, with defaults:
 *   Momen      20 points per post; after a post that earned points the next one earns again only after
 *              the pause (60 minutes). No daily cap.
 *   Gratitude  the AI reads the post's status: when it holds gratitude, a bonus between min and max (10 to 50)
 *              on top of the post's own points. A post without gratitude keeps its post points. After a bonus the
 *              next one comes only after the same pause as Momen, counted on its own (owner, 31 Dec 2026). The third
 *              post of one person within ten minutes, and each one after it, gets no bonus and the AI is not asked
 *              (owner, 30 Dec 2026: a minute; 31 Dec 2026: ten).
 *   Kualitas   a Timeline post the AI or panitia find to be spam or AI-made stays up but earns none of the above, and
 *              leaves the pauses as they were (owner, 31 Dec 2026; kualitas.ts). A good one with someone's face in it earns
 *              30 instead of 20, a doubted one 5 (and its bonus waits for the panitia); a doubted post leaves the pause of a
 *              good one alone, and earns only when no other post did within it (same day; migration 202612310030).
 *   Karbon     30 points once, when anything in the Jejak karbon calculator is filled (it need not be complete).
 *   Interaksi  small points for a reaction (2) and for the first comment on each photo (5), someone else's photos only,
 *              together 30 a day in WIB in full, by half up to 90, by a tenth above it (owner, 27 and 31 Dec 2026). The
 *              database works them out (mw_refresh_interaction_points, migrations 202612270020 and 202612310030) and
 *              leaves out a bot's pace and copied or empty comments.
 *   Instan     5 points per Instan, at most 30 a day in WIB: less than a Timeline post, since one may be sent every five
 *              minutes (owner, 28 Dec 2026; migration 202612280030). It leaves the pause of the Timeline's posts alone.
 * They are the person's own points and also count for their team (Klasemen WAM), as Misi mandiri does.
 * Pure: shared by the server, the admin page and the participant screens.
 */

export type PointRules = { momenPoints: number; momenCooldownMin: number; gratitudeMin: number; gratitudeMax: number; karbonPoints: number; reactionPoints: number; commentPoints: number; interactionDailyMax: number; instanPoints: number; instanDailyMax: number; momenPeoplePoints: number; momenDoubtPoints: number; interactionHalfUntil: number };
export const DEFAULT_POINT_RULES: PointRules = { momenPoints: 20, momenCooldownMin: 60, gratitudeMin: 10, gratitudeMax: 50, karbonPoints: 30, reactionPoints: 2, commentPoints: 5, interactionDailyMax: 30, instanPoints: 5, instanDailyMax: 30, momenPeoplePoints: 30, momenDoubtPoints: 5, interactionHalfUntil: 90 };
export const POINT_RULES_MIGRATION = "202612230002_main_wam_poin_aktivitas.sql";
export const INTERACTION_POINTS_MIGRATION = "202612270020_main_wam_poin_interaksi.sql";
/** Before that migration reactions and comments earn nothing, so no screen promises points for them. */
export const NO_INTERACTION_POINTS = { reactionPoints: 0, commentPoints: 0, interactionDailyMax: 0 } as const;

export const INSTAN_POINTS_MIGRATION = "202612280030_main_wam_poin_instan.sql";
/** Before that migration an Instan earns nothing. */
export const NO_INSTAN_POINTS = { instanPoints: 0, instanDailyMax: 0 } as const;

export const FAIR_POINTS_MIGRATION = "202612310030_main_wam_poin_adil.sql";
/** Before that migration every post earns the same, and the points for reactions and comments end at the day's cap. */
export const plainRules = (rules: PointRules): PointRules => ({ ...rules, momenPeoplePoints: rules.momenPoints, momenDoubtPoints: rules.momenPoints, interactionHalfUntil: 0 });

/** The ledger's kinds a person can see in Riwayat poin. */
export const POINT_KINDS = ["misi", "manual", "momen", "gratitude", "karbon", "interaksi", "instan"] as const;
export type PointKind = (typeof POINT_KINDS)[number];
export const ACTIVITY_KINDS = ["momen", "gratitude", "karbon", "interaksi", "instan"] as const satisfies readonly PointKind[];
export const isActivityKind = (kind: string): kind is (typeof ACTIVITY_KINDS)[number] => (ACTIVITY_KINDS as readonly string[]).includes(kind);

const whole = (low: number, high: number) => z.number().int().min(low).max(high);
export const pointRulesSchema = z.object({
  momenPoints: whole(0, 1000),
  momenCooldownMin: whole(0, 1440),
  gratitudeMin: whole(0, 1000),
  gratitudeMax: whole(0, 1000),
  karbonPoints: whole(0, 1000),
  reactionPoints: whole(0, 100),
  commentPoints: whole(0, 100),
  interactionDailyMax: whole(0, 1000),
  instanPoints: whole(0, 100),
  instanDailyMax: whole(0, 1000),
  momenPeoplePoints: whole(0, 1000),
  momenDoubtPoints: whole(0, 1000),
  interactionHalfUntil: whole(0, 1000),
}).refine(rules => rules.gratitudeMin <= rules.gratitudeMax, { message: "Minimum gratitude tidak boleh lebih besar dari maksimum.", path: ["gratitudeMin"] });

export function pointRulesFromRow(row: Record<string, unknown> | null | undefined): PointRules {
  if (!row) return { ...DEFAULT_POINT_RULES };
  const pick = (value: unknown, fallback: number, high: number) => (typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= high ? value : fallback);
  const rules = {
    momenPoints: pick(row.momen_points, DEFAULT_POINT_RULES.momenPoints, 1000),
    momenCooldownMin: pick(row.momen_cooldown_min, DEFAULT_POINT_RULES.momenCooldownMin, 1440),
    gratitudeMin: pick(row.gratitude_min, DEFAULT_POINT_RULES.gratitudeMin, 1000),
    gratitudeMax: pick(row.gratitude_max, DEFAULT_POINT_RULES.gratitudeMax, 1000),
    karbonPoints: pick(row.karbon_points, DEFAULT_POINT_RULES.karbonPoints, 1000),
    reactionPoints: pick(row.reaction_points, DEFAULT_POINT_RULES.reactionPoints, 100),
    commentPoints: pick(row.comment_points, DEFAULT_POINT_RULES.commentPoints, 100),
    interactionDailyMax: pick(row.interaction_daily_max, DEFAULT_POINT_RULES.interactionDailyMax, 1000),
    instanPoints: pick(row.instan_points, DEFAULT_POINT_RULES.instanPoints, 100),
    instanDailyMax: pick(row.instan_daily_max, DEFAULT_POINT_RULES.instanDailyMax, 1000),
    momenPeoplePoints: pick(row.momen_people_points, DEFAULT_POINT_RULES.momenPeoplePoints, 1000),
    momenDoubtPoints: pick(row.momen_doubt_points, DEFAULT_POINT_RULES.momenDoubtPoints, 1000),
    interactionHalfUntil: pick(row.interaction_half_until, DEFAULT_POINT_RULES.interactionHalfUntil, 1000),
  };
  if (rules.gratitudeMin > rules.gratitudeMax) rules.gratitudeMin = rules.gratitudeMax;
  return rules;
}
export const pointRulesToRow = (rules: PointRules) => ({
  momen_points: rules.momenPoints, momen_cooldown_min: rules.momenCooldownMin, gratitude_min: rules.gratitudeMin, gratitude_max: rules.gratitudeMax, karbon_points: rules.karbonPoints,
});
export const interactionRulesToRow = (rules: PointRules) => ({ reaction_points: rules.reactionPoints, comment_points: rules.commentPoints, interaction_daily_max: rules.interactionDailyMax });

export const instanRulesToRow = (rules: PointRules) => ({ instan_points: rules.instanPoints, instan_daily_max: rules.instanDailyMax });

export const fairRulesToRow = (rules: PointRules) => ({ momen_people_points: rules.momenPeoplePoints, momen_doubt_points: rules.momenDoubtPoints, interaction_half_until: rules.interactionHalfUntil });

/** What a good post with someone's face in it earns: never less than one without. */
export const facePoints = (rules: PointRules): number => (rules.momenPoints > 0 ? Math.max(rules.momenPoints, rules.momenPeoplePoints) : 0);

/**
 * What a post itself is worth. Not judged (switched off, no answer): the ordinary points. A held one: what it gets back when
 * the panitia call it fine, since its points are taken back by an entry of their own.
 */
export function postPoints(look: PostLook | null, rules: PointRules): number {
  if (look?.verdict === "ragu") return Math.min(rules.momenPoints, rules.momenDoubtPoints);
  return look?.face ? facePoints(rules) : rules.momenPoints;
}

/** What the next Instan earns, with `earned` points from Instan already today: never past the day's cap. */
export const instanEarns = (rules: PointRules, earned = 0): number => Math.max(0, Math.min(rules.instanPoints, rules.instanDailyMax - earned));

/** What a reaction and a comment earn now: nothing for either while `dailyMax` is 0. Above it a day's points shrink, first by half up to `halfUntil`; null: they stop at `dailyMax`. */
export function interactionEarns(rules: PointRules): { reaction: number; comment: number; dailyMax: number; halfUntil: number | null } {
  const on = rules.interactionDailyMax > 0;
  return { reaction: on ? rules.reactionPoints : 0, comment: on ? rules.commentPoints : 0, dailyMax: rules.interactionDailyMax, halfUntil: rules.interactionHalfUntil > rules.interactionDailyMax ? rules.interactionHalfUntil : null };
}

/** Does this post earn the Momen points? Only when the pause since the last post that earned them has passed. */
export function momenEarns(lastEarnedAt: string | null, now: Date, rules: PointRules): boolean {
  if (rules.momenPoints <= 0) return false;
  if (!lastEarnedAt) return true;
  const last = Date.parse(lastEarnedAt);
  return !Number.isFinite(last) || now.getTime() - last >= rules.momenCooldownMin * 60_000;
}

/** May this person get a gratitude bonus now? Only when the pause (the posts' own) since their last bonus has passed. */
export function gratitudeEarns(lastBonusAt: string | null, now: Date, rules: PointRules): boolean {
  if (rules.gratitudeMax <= 0) return false;
  const next = momenNextAt(lastBonusAt, rules);
  return !next || now.getTime() >= next.getTime();
}

/** When the pause since `lastEarnedAt` ends: the next post earns points again, or may get a bonus again (null: now). */
export function momenNextAt(lastEarnedAt: string | null, rules: PointRules): Date | null {
  if (!lastEarnedAt || rules.momenCooldownMin <= 0) return null;
  const last = Date.parse(lastEarnedAt);
  return Number.isFinite(last) ? new Date(last + rules.momenCooldownMin * 60_000) : null;
}

/**
 * The gratitude bonus from the AI's score (0 to 100) of how much gratitude the status shows. Below `threshold`
 * there is none; from it, min plus a share of (max - min) by how far the score goes past the threshold.
 */
export function gratitudePoints(score: number, rules: PointRules, threshold = 50): number {
  if (!Number.isFinite(score) || score < threshold || rules.gratitudeMax <= 0) return 0;
  const reach = threshold >= 100 ? 1 : Math.min(1, (score - threshold) / (100 - threshold));
  return Math.round(rules.gratitudeMin + (rules.gratitudeMax - rules.gratitudeMin) * reach);
}

export const GRATITUDE_BURST_POSTS = 3;
export const GRATITUDE_BURST_MS = 10 * 60_000;

/** Whether this post is the person's third or later within ten minutes, by when each was kept (its own time is among `times`). */
export function gratitudeBurst(own: string, times: readonly string[]): boolean {
  const at = Date.parse(own);
  if (!Number.isFinite(at)) return false;
  return times.filter(time => { const gap = at - Date.parse(time); return gap >= 0 && gap <= GRATITUDE_BURST_MS; }).length >= GRATITUDE_BURST_POSTS;
}

/** Anything told in the Jejak karbon calculator (an own trip, bottles, laptop hours or phone charges). */
export function carbonFilled(answer: { own: unknown; bottles: number; laptopHours: number; phoneCharges: number } | null | undefined): boolean {
  if (!answer) return false;
  return Boolean(answer.own) || answer.bottles > 0 || answer.laptopHours > 0 || answer.phoneCharges > 0;
}

/** What the person's points are made of; together they are the total. `share` = the even share of the kelompok's Misi kelompok. */
export type PointParts = { mandiri: number; share: number; momen: number; karbon: number; manual: number };
export const NO_POINT_PARTS: PointParts = { mandiri: 0, share: 0, momen: 0, karbon: 0, manual: 0 };

/** One row of the history in Rincian poin. */
export type PointHistoryRow = { id: string; kind: PointKind; points: number; label: string; at: string; /** Takes back what a post earned: hidden or deleted by panitia, or found to be spam or AI-made. */ withdrawn?: Withdrawal; /** A post the AI had doubts about: few points until the panitia call it fine. */ doubt?: true };

/*
 * A post hidden by panitia gives no points (owner, 31 Dec 2026). What it earned stays in the ledger and a second entry of
 * the same kind takes it back, so every sum is right and Tampilkan lagi only has to remove that entry (the gratitude
 * bonus is the AI's and cannot be worked out again). Deleted by panitia, both stay as the record: the uploader gets no
 * notification, Rincian poin says what happened (owner, 31 Dec 2026). A post that is spam or AI-made stays up and loses
 * its points the same way (kualitas.ts). `ref` of the second entry: this prefix and the photo's id; `note`: one of
 * WITHDRAWAL_NOTES.
 */
export type Withdrawal = "disembunyikan" | "dihapus" | HeldVerdict;
export const WITHDRAWAL_NOTES: Record<Withdrawal, string> = { disembunyikan: "Postingan disembunyikan panitia", dihapus: "Postingan dihapus panitia", spam: "Terdeteksi sebagai spam", ai: "Terdeteksi buatan AI" };
/** Why an entry takes back, by its note; an unknown note reads as hidden. */
export const withdrawalOf = (note: string | null | undefined): Withdrawal => (Object.keys(WITHDRAWAL_NOTES) as Withdrawal[]).find(why => WITHDRAWAL_NOTES[why] === note) ?? "disembunyikan";
/** The note of the few points of a doubted post. */
export const DOUBT_NOTE = "Posting Momen, masih ragu";
export const POST_NOTE = "Posting Momen";
export const BONUS_NOTE = "Gratitude di status Momen";
/** The notes of points held for what the post is, not because panitia took it down. */
export const HELD_NOTES = [WITHDRAWAL_NOTES.spam, WITHDRAWAL_NOTES.ai];
const WITHDRAWN = "ditarik:";
export const withdrawnRef = (photoId: string) => `${WITHDRAWN}${photoId}`;
export const isWithdrawn = (ref: string | null | undefined) => !!ref?.startsWith(WITHDRAWN);
/** The photo an entry is about, whether it gives or takes back. */
export const photoOfRef = (ref: string) => (isWithdrawn(ref) ? ref.slice(WITHDRAWN.length) : ref);
