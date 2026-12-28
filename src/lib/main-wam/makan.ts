import { z } from "zod";
import type { MessageKey, Translate } from "./i18n";

/*
 * Vote menu makan (owner, 28 Dec 2026): every peserta picks what to eat at three meals, on one page. The menus
 * are the owner's own lists, so they live here, not in the database; the database holds who picked what, whether
 * the vote is shown, and until when it is open (202612280080). Names of dishes stay Indonesian in both languages.
 * This file is the shared contract: the menus, the shapes the API sends, and the pure rules. The server is
 * src/lib/server/main-wam/makan.ts.
 */

export type MealOption = {
  id: string;
  /** What its tile says; a key when the word is translated (panas, dingin). */
  label: string | { key: MessageKey };
  /** The whole name where the tile's short one would not say enough (the photo, what was chosen). */
  full?: string;
  /** "+ nasi": what comes with it. */
  detail?: MessageKey;
  image?: string;
  icon?: "panas" | "dingin";
};
/** One question: pick one. `temperature`: hot or cold for the drink asked just before it, counted together with it. */
export type MealGroup = { id: string; label: MessageKey; temperature?: true; options: readonly MealOption[] };
export type Meal = { id: string; day: number; kind: "malam" | "siang"; place: string; start: string; end: string; notice?: MessageKey; groups: readonly MealGroup[] };
/** Question → option, for one person. */
export type MealPicks = Record<string, string>;

const HOT_OR_COLD = [{ id: "panas", label: { key: "makan.hot" }, icon: "panas" }, { id: "dingin", label: { key: "makan.cold" }, icon: "dingin" }] as const satisfies readonly MealOption[];
const SEGO_TEMPONG = ([
  ["paru-balado", "Paru Balado"], ["tuna", "Tuna"], ["ayam-goreng-pete", "Ayam Goreng Pete", "ayam-goreng"], ["ayam-goreng-ndog-cit", "Ayam Goreng Ndog Cit", "ayam-ndog-cit"],
  ["lele", "Lele"], ["udang-sunduk", "Udang Sunduk"], ["jeroan-sapi", "Jeroan Sapi"], ["ayam-kampung", "Ayam Kampung"],
] as const).map(([id, label, photo]): MealOption => ({ id, label, full: `Sego Tempong ${label}`, image: `/wam/makan/cakuut-${photo ?? id}.webp` }));

export const MEALS: readonly Meal[] = [
  { id: "d1", day: 1, kind: "malam", place: "Warung Khas Jawa 1985", start: "2027-01-05T18:00:00+07:00", end: "2027-01-05T19:00:00+07:00", groups: [
    { id: "d1-makanan", label: "makan.group.food", options: [
      { id: "nasi-campur-ayam", label: "Nasi Campur Ayam", image: "/wam/makan/nasi-campur-ayam.webp" },
      { id: "nasi-campur-daging-bali", label: "Nasi Campur Daging Bali", image: "/wam/makan/nasi-campur-daging-bali.webp" }] },
    { id: "d1-minuman", label: "makan.group.drink", options: [{ id: "teh", label: "Teh" }, { id: "jeruk", label: "Jeruk" }] },
    { id: "d1-suhu", label: "makan.group.temperature", temperature: true, options: HOT_OR_COLD }] },
  { id: "d2", day: 2, kind: "siang", place: "Food Court Klub Bunga", start: "2027-01-06T13:00:00+07:00", end: "2027-01-06T14:00:00+07:00", notice: "makan.noDrinks", groups: [
    { id: "d2-menu-1", label: "makan.group.menu1", options: [
      { id: "chicken-katsu-nasi", label: "Chicken Katsu", detail: "makan.with.rice" }, { id: "chicken-katsu-kentang", label: "Chicken Katsu", detail: "makan.with.fries" },
      { id: "ayam-geprek", label: "Ayam Geprek", detail: "makan.with.rice" }, { id: "ayam-krispi", label: "Ayam Krispi", detail: "makan.with.rice" },
      { id: "ayam-saus-mayo", label: "Ayam Saus Mayo", detail: "makan.with.rice" }] },
    { id: "d2-menu-2", label: "makan.group.menu2", options: [{ id: "bakso-malang", label: "Bakso Malang" }, { id: "bakso-bakar", label: "Bakso Bakar" }, { id: "sosis-bakar", label: "Sosis Bakar" }] }] },
  { id: "d4", day: 4, kind: "siang", place: "Sego Tempong Cak Uut", start: "2027-01-08T14:20:00+07:00", end: "2027-01-08T15:20:00+07:00", groups: [
    { id: "d4-makanan", label: "makan.group.food", options: SEGO_TEMPONG },
    { id: "d4-minuman", label: "makan.group.drink", options: [{ id: "teh", label: "Teh" }, { id: "setrup-djadoel", label: "Setrup Djadoel" }, { id: "jeruk-nipis", label: "Jeruk Nipis" }, { id: "lemon-tea", label: "Lemon Tea" }] },
    { id: "d4-suhu", label: "makan.group.temperature", temperature: true, options: HOT_OR_COLD }] },
];

/* ── What the API sends and takes ────────────────────────────────────────────────────────────── */

/** The vote as a peserta sees it (GET and POST mainWamApi.meals). */
export type MealsView = { closesAt: string; closed: boolean; picks: MealPicks };

/** POST mainWamApi.meals: one meal's picks, all its questions at once; they replace the earlier ones. */
export const mealSaveSchema = z.object({
  meal: z.string().max(10),
  picks: z.record(z.string().max(40), z.string().max(40)),
});
export type MealSave = z.infer<typeof mealSaveSchema>;

/** PATCH mainWamAdminApi.meals: show or hide the vote, or change until when it is open. */
export const mealsSettingsSchema = z.object({
  active: z.boolean().optional(),
  closesAt: z.iso.datetime({ offset: true, message: "Jam tidak dikenali." }).optional(),
}).refine(value => value.active !== undefined || value.closesAt !== undefined, "Tidak ada yang diubah.");
export type MealsSettings = z.infer<typeof mealsSettingsSchema>;

/** Admin WAM 2026 → Menu makan. Counts are of the peserta only; `outside`: others (a penguji) who chose and are not counted. */
export type MealsBoard = {
  migrated: boolean;
  active: boolean;
  closesAt: string;
  closed: boolean;
  /** WAM 2026 is still in mode uji: only the penguji see it. */
  testing: boolean;
  meals: { id: string; title: string; place: string; answered: number; groups: { label: string; options: { name: string; count: number }[] }[] }[];
  /** Every peserta by name; `picks[n]` is what they chose at `meals[n]`, empty when nothing yet. */
  people: { id: string; name: string; department: string; picks: string[] }[];
  outside: number;
};

/* ── Pure rules (both sides) ─────────────────────────────────────────────────────────────────── */

export const mealTitle = (meal: Pick<Meal, "day" | "kind">, t: Translate) => t(meal.kind === "malam" ? "makan.title.dinner" : "makan.title.lunch", { day: meal.day });
export const optionLabel = (option: MealOption, t: Translate) => typeof option.label === "string" ? option.label : t(option.label.key);
/** "Chicken Katsu + nasi", "Sego Tempong Tuna". */
export const optionName = (option: MealOption, t: Translate) => [option.full ?? optionLabel(option, t), option.detail && t(option.detail)].filter(Boolean).join(" ");

const chosen = (group: MealGroup, picks: MealPicks) => group.options.find(option => option.id === picks[group.id]);
export const mealDone = (meal: Meal, picks: MealPicks) => meal.groups.every(group => chosen(group, picks));
export const mealsDone = (picks: MealPicks) => MEALS.filter(meal => mealDone(meal, picks)).length;

/** What someone chose at a meal, a drink with its temperature: ["Nasi Campur Ayam", "Teh dingin"]. */
export function chosenNames(meal: Meal, picks: MealPicks, t: Translate): string[] {
  const names: string[] = [];
  for (const group of meal.groups) {
    const option = chosen(group, picks);
    if (!option) continue;
    if (group.temperature && names.length) names[names.length - 1] += ` ${optionName(option, t).toLocaleLowerCase("id")}`;
    else names.push(optionName(option, t));
  }
  return names;
}

/** Only the picks this menu knows: one left from a menu that changed is not an answer any more. */
export const knownPicks = (picks: MealPicks): MealPicks =>
  Object.fromEntries(MEALS.flatMap(meal => meal.groups).flatMap(group => { const option = chosen(group, picks); return option ? [[group.id, option.id]] : []; }));

/** The rows to save for one meal, or null when it is not a whole answer to one of the meals. */
export function mealRows(input: MealSave): { question: string; option: string }[] | null {
  const meal = MEALS.find(entry => entry.id === input.meal);
  if (!meal || !mealDone(meal, input.picks)) return null;
  return meal.groups.map(group => ({ question: group.id, option: input.picks[group.id] }));
}

/** On Beranda while it is open; closed, only for who chose something, until the last meal is over. */
export function mealsOnHome(view: MealsView, now: Date): boolean {
  return !view.closed || (mealsDone(view.picks) > 0 && now.getTime() < Date.parse(MEALS[MEALS.length - 1].end));
}

/** The numbers and the names for Admin, from everyone's picks. */
export function mealsResult(peserta: readonly { id: string; name: string; department: string }[], picksOf: ReadonlyMap<string, MealPicks>, t: Translate): Pick<MealsBoard, "meals" | "people" | "outside"> {
  const known = new Set(peserta.map(person => person.id));
  const of = (id: string) => picksOf.get(id) ?? {};
  return {
    meals: MEALS.map(meal => ({
      id: meal.id, title: mealTitle(meal, t), place: meal.place,
      answered: peserta.filter(person => mealDone(meal, of(person.id))).length,
      groups: meal.groups.filter(group => !group.temperature).map(group => {
        const next = meal.groups[meal.groups.indexOf(group) + 1];
        const count = (option: MealOption, heat?: MealOption) => peserta.filter(({ id }) => of(id)[group.id] === option.id && (!heat || of(id)[next.id] === heat.id)).length;
        return { label: t(group.label), options: next?.temperature
          ? group.options.flatMap(option => next.options.map(heat => ({ name: `${optionName(option, t)} ${optionName(heat, t).toLocaleLowerCase("id")}`, count: count(option, heat) })))
          : group.options.map(option => ({ name: optionName(option, t), count: count(option) })) };
      }),
    })),
    people: peserta.map(person => ({ ...person, picks: MEALS.map(meal => chosenNames(meal, of(person.id), t).join(", ")) })).sort((a, b) => a.name.localeCompare(b.name, "id")),
    outside: [...picksOf].filter(([id, picks]) => !known.has(id) && mealsDone(picks) > 0).length,
  };
}
