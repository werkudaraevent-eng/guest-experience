import { z } from "zod";

/*
 * Points for activities (owner, 23 Dec 2026; migration 202612230002). Set in Admin WAM 2026, with defaults:
 *   Momen      20 points per post; after a post that earned points the next one earns again only after
 *              the pause (60 minutes). No daily cap.
 *   Gratitude  the AI reads the post's status: when it holds gratitude, a bonus between min and max (10 to 50)
 *              on top of the post's own points. A post without gratitude keeps its post points.
 *   Karbon     30 points once, when anything in the Jejak karbon calculator is filled (it need not be complete).
 * They are the person's own points and also count for their team (Klasemen WAM), as Misi mandiri does.
 * Pure: shared by the server, the admin page and the participant screens.
 */

export type PointRules = { momenPoints: number; momenCooldownMin: number; gratitudeMin: number; gratitudeMax: number; karbonPoints: number };
export const DEFAULT_POINT_RULES: PointRules = { momenPoints: 20, momenCooldownMin: 60, gratitudeMin: 10, gratitudeMax: 50, karbonPoints: 30 };
export const POINT_RULES_MIGRATION = "202612230002_main_wam_poin_aktivitas.sql";

/** The ledger's kinds a person can see in Riwayat poin. */
export const POINT_KINDS = ["misi", "manual", "momen", "gratitude", "karbon"] as const;
export type PointKind = (typeof POINT_KINDS)[number];
export const ACTIVITY_KINDS = ["momen", "gratitude", "karbon"] as const satisfies readonly PointKind[];
export const isActivityKind = (kind: string): kind is (typeof ACTIVITY_KINDS)[number] => (ACTIVITY_KINDS as readonly string[]).includes(kind);

const whole = (low: number, high: number) => z.number().int().min(low).max(high);
export const pointRulesSchema = z.object({
  momenPoints: whole(0, 1000),
  momenCooldownMin: whole(0, 1440),
  gratitudeMin: whole(0, 1000),
  gratitudeMax: whole(0, 1000),
  karbonPoints: whole(0, 1000),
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
  };
  if (rules.gratitudeMin > rules.gratitudeMax) rules.gratitudeMin = rules.gratitudeMax;
  return rules;
}
export const pointRulesToRow = (rules: PointRules) => ({
  momen_points: rules.momenPoints, momen_cooldown_min: rules.momenCooldownMin, gratitude_min: rules.gratitudeMin, gratitude_max: rules.gratitudeMax, karbon_points: rules.karbonPoints,
});

/** Does this post earn the Momen points? Only when the pause since the last post that earned them has passed. */
export function momenEarns(lastEarnedAt: string | null, now: Date, rules: PointRules): boolean {
  if (rules.momenPoints <= 0) return false;
  if (!lastEarnedAt) return true;
  const last = Date.parse(lastEarnedAt);
  return !Number.isFinite(last) || now.getTime() - last >= rules.momenCooldownMin * 60_000;
}

/** When the next post earns points again (null: now). */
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

/** Anything told in the Jejak karbon calculator (an own trip, bottles, laptop hours or phone charges). */
export function carbonFilled(answer: { own: unknown; bottles: number; laptopHours: number; phoneCharges: number } | null | undefined): boolean {
  if (!answer) return false;
  return Boolean(answer.own) || answer.bottles > 0 || answer.laptopHours > 0 || answer.phoneCharges > 0;
}

/** What the person's points are made of; together they are the total. `share` = the even share of the kelompok's Misi kelompok. */
export type PointParts = { mandiri: number; share: number; momen: number; karbon: number; manual: number };
export const NO_POINT_PARTS: PointParts = { mandiri: 0, share: 0, momen: 0, karbon: 0, manual: 0 };

/** One row of the history in Rincian poin. */
export type PointHistoryRow = { id: string; kind: PointKind; points: number; label: string; at: string };
