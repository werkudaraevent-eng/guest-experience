import { z } from "zod";

/*
 * How a jury and an audience judge, shared by Vote umum and Karaoke Night (owner, 26 Dec 2026: the
 * percentages and what is judged can be changed). Two settings, each optional:
 *   criteria   what each choice is judged on, each with its share; evenly shared unless percentages are set
 *   bodWeight  the share of the BOD jury in the result, the rest is the participants'; null = every vote counts the same
 * One ballot becomes one number first (its criteria mixed), then the jury's average and the participants'
 * average are mixed. With votes from only one of the two sides, that side's average is the result.
 */

export type Criterion = { id: string; label: string; weight: number };
/** `even`: every criterion counts the same and the percentages are not used. */
export type Criteria = { list: Criterion[]; even: boolean };

export const CRITERIA_MAX = 5;
export const CRITERION_LABEL_MAX = 40;
export const DEFAULT_BOD_WEIGHT = 60;

/** Whole percentages that add up to 100, as even as they go: 3 gives 34, 33, 33. */
export function evenWeights(count: number): number[] {
  if (count < 1) return [];
  const base = Math.floor(100 / count);
  return Array.from({ length: count }, (_, i) => base + (i < 100 - base * count ? 1 : 0));
}

/** Every criterion with its percentage, the even ones too, as whoever judges reads it (owner, 29 Dec 2026). */
export const shares = <T extends Criterion>({ list, even }: { list: readonly T[]; even: boolean }): T[] => {
  const weights = evenWeights(list.length);
  return list.map((item, i) => (even ? { ...item, weight: weights[i] } : item));
};
/** "Teknik Vokal 70%" */
export const shareText = ({ label, weight }: Pick<Criterion, "label" | "weight">): string => `${label} ${weight}%`;

export const weightTotal = (list: readonly Pick<Criterion, "weight">[]) => list.reduce((sum, item) => sum + item.weight, 0);

/** One more criterion; with percentages set it takes what is missing to 100. */
export const addCriterion = <T extends Criterion>({ list, even }: { list: T[]; even: boolean }, id: T["id"]): { list: T[]; even: boolean } =>
  ({ even, list: [...list, { id, label: "", weight: even ? 0 : Math.max(0, 100 - weightTotal(list)) } as T] });

/** Even or chosen shares; chosen ones start from an even split that adds up to 100. */
export function setEven<T extends Criterion>(list: T[], even: boolean): { list: T[]; even: boolean } {
  const weights = evenWeights(list.length);
  return { even, list: !even && weightTotal(list) !== 100 ? list.map((item, i) => ({ ...item, weight: weights[i] })) : list };
}
export const newCriterionId = () => `k${Math.random().toString(36).slice(2, 10)}`;

/** What keeps these criteria from being saved, or null. */
export function criteriaProblem({ list, even }: Criteria): string | null {
  if (list.some(item => !item.label.trim())) return "Isi nama setiap kriteria.";
  if (new Set(list.map(item => item.label.trim().toLowerCase())).size !== list.length) return "Nama kriteria tidak boleh sama.";
  if (list.length && !even && weightTotal(list) !== 100) return `Jumlah persen kriteria harus 100. Sekarang ${weightTotal(list)}.`;
  return null;
}

const percent = z.number().int().min(0).max(100);
export const criterionSchema = z.object({ id: z.string().regex(/^[a-z0-9_-]{1,24}$/i), label: z.string().trim().min(1).max(CRITERION_LABEL_MAX), weight: percent });
export const bodWeightSchema = percent;

/** Saved JSON as criteria; anything unreadable is left out, never an error. */
export function parseCriterion(value: unknown): Criterion | null {
  const raw = (value ?? {}) as Record<string, unknown>;
  const parsed = criterionSchema.safeParse({ id: raw.id, label: raw.label, weight: raw.weight ?? 0 });
  return parsed.success ? parsed.data : null;
}

/** One ballot's marks as one number: only criteria that were marked count; null when none was. */
export function mixCriteria(marks: Readonly<Record<string, number>>, { list, even }: Criteria): number | null {
  const given = list.filter(item => typeof marks[item.id] === "number");
  if (!given.length) return null;
  const weights = given.map(item => (even ? 1 : item.weight));
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  if (!total) return given.reduce((sum, item) => sum + marks[item.id], 0) / given.length;
  return given.reduce((sum, item, i) => sum + marks[item.id] * weights[i], 0) / total;
}

const mean = (list: readonly number[]) => list.reduce((sum, value) => sum + value, 0) / list.length;

/** The jury's and the participants' votes as one number; null without any vote. */
export function mixSides(audience: readonly number[], bod: readonly number[], bodWeight: number | null): number | null {
  if (bodWeight === null) return audience.length + bod.length ? mean([...audience, ...bod]) : null;
  if (!audience.length) return bod.length ? mean(bod) : null;
  if (!bod.length) return mean(audience);
  const share = Math.min(100, Math.max(0, bodWeight)) / 100;
  return mean(audience) * (1 - share) + mean(bod) * share;
}

/** "Vokal 40%, Aksi panggung 60%"; without percentages while they are even. */
export const criteriaText = ({ list, even }: Criteria): string => list.map(item => (even ? item.label : `${item.label} ${item.weight}%`)).join(", ");
export const sidesText = (bodWeight: number | null): string =>
  bodWeight === null ? "Semua suara setara" : bodWeight === 100 ? "Hanya juri BOD" : bodWeight === 0 ? "Hanya peserta" : `Juri BOD ${bodWeight}%, peserta ${100 - bodWeight}%`;
