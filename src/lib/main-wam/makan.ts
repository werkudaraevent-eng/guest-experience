import { z } from "zod";
import type { MessageKey, Translate } from "./i18n";
import { idMakan } from "./i18n/id/makan";

/*
 * Vote menu makan (owner, 28 Dec 2026): every peserta picks what to eat at three meals, on one page. The panitia
 * change the menus in Admin (owner, 29 Dec 2026: "di admin menu makanan bisa diubah"): the menu is one JSON in
 * mw_meal_vote.menu (202612290010); while that is empty it is MEALS, the owner's first lists. The three meals
 * themselves (their id, day and dinner or lunch) are fixed.
 * What someone chose is stored by id, so a new name keeps its people. Nothing that was ever on the menu leaves it: a
 * dish or question taken off stays with `gone`, so its picks can be named and it can come back (settleMenu).
 * Texts are Indonesian; the ones of the first menu that are not names of dishes are translated (say).
 * This file is the shared contract: the menus, the shapes the API sends, and the pure rules. The server is
 * src/lib/server/main-wam/makan.ts.
 */

export type MealOption = {
  id: string;
  label: string;
  /** "+ nasi": what comes with it. */
  detail?: string;
  image?: string;
  /** Taken off the menu. */
  gone?: true;
};
/** One question: pick one. */
export type MealGroup = {
  id: string;
  label: string;
  /** Written before each name on the order ("Sego Tempong" → "Sego Tempong Tuna"); the tile says only the name. */
  prefix?: string;
  /** Ask hot or cold as well, a question of its own right after this one (heatId), counted together with it. */
  heat?: true;
  gone?: true;
  options: MealOption[];
};
export type Meal = { id: string; day: number; kind: "malam" | "siang"; place: string; start: string; end: string; notice?: string; groups: MealGroup[] };
export type MealsMenu = Meal[];
/** Question → option, for one person. */
export type MealPicks = Record<string, string>;

const names = (...list: [id: string, label: string, more?: Pick<MealOption, "detail" | "image">][]): MealOption[] => list.map(([id, label, more]) => ({ id, label, ...more }));
const photo = (file: string) => ({ image: `/wam/makan/${file}.webp` });
const RICE = { detail: idMakan["makan.with.rice"] };

/** The first menus (28 Dec 2026), until the panitia save their own. */
export const MEALS: MealsMenu = [
  { id: "d1", day: 1, kind: "malam", place: "Warung Khas Jawa 1985", start: "2027-01-05T17:45:00+07:00", end: "2027-01-05T18:45:00+07:00", groups: [
    { id: "d1-makanan", label: "Makanan", options: names(["nasi-campur-ayam", "Nasi Campur Ayam", photo("nasi-campur-ayam")], ["nasi-campur-daging-bali", "Nasi Campur Daging Bali", photo("nasi-campur-daging-bali")]) },
    { id: "d1-minuman", label: "Minuman", heat: true, options: names(["teh", "Teh"], ["jeruk", "Jeruk"]) }] },
  { id: "d2", day: 2, kind: "siang", place: "Food Court Klub Bunga", start: "2027-01-06T13:00:00+07:00", end: "2027-01-06T14:00:00+07:00", notice: idMakan["makan.noDrinks"], groups: [
    { id: "d2-menu-1", label: "Menu 1", options: names(["chicken-katsu-nasi", "Chicken Katsu", RICE], ["chicken-katsu-kentang", "Chicken Katsu", { detail: idMakan["makan.with.fries"] }],
      ["ayam-geprek", "Ayam Geprek", RICE], ["ayam-krispi", "Ayam Krispi", RICE], ["ayam-saus-mayo", "Ayam Saus Mayo", RICE]) },
    { id: "d2-menu-2", label: "Menu 2 (semua ayam)", options: names(["bakso-malang", "Bakso Malang"], ["bakso-bakar", "Bakso Bakar"], ["sosis-bakar", "Sosis Bakar"]) }] },
  { id: "d4", day: 4, kind: "siang", place: "Sego Tempong Cak Uut", start: "2027-01-08T11:30:00+07:00", end: "2027-01-08T13:00:00+07:00", groups: [
    { id: "d4-makanan", label: "Makanan", prefix: "Sego Tempong", options: names(["paru-balado", "Paru Balado", photo("cakuut-paru-balado")], ["tuna", "Tuna", photo("cakuut-tuna")],
      ["ayam-goreng-pete", "Ayam Goreng Pete", photo("cakuut-ayam-goreng")], ["ayam-goreng-ndog-cit", "Ayam Goreng Ndog Cit", photo("cakuut-ayam-ndog-cit")], ["lele", "Lele", photo("cakuut-lele")],
      ["udang-sunduk", "Udang Sunduk", photo("cakuut-udang-sunduk")], ["jeroan-sapi", "Jeroan Sapi", photo("cakuut-jeroan-sapi")], ["ayam-kampung", "Ayam Kampung", photo("cakuut-ayam-kampung")]) },
    { id: "d4-minuman", label: "Minuman", heat: true, options: names(["teh", "Teh"], ["setrup-djadoel", "Setrup Djadoel"], ["jeruk-nipis", "Jeruk Nipis"], ["lemon-tea", "Lemon Tea"]) }] },
];

/* ── What Admin may save ─────────────────────────────────────────────────────────────────────── */

export const MEAL_LIMITS = { groups: 6, options: 30, label: 60, detail: 40, prefix: 40, place: 80, notice: 200 } as const;
/** A photo of the app itself, or one Admin uploaded (mealPhotoUrl on the server). */
const PHOTO = /^(\/wam\/makan\/[a-z0-9-]+\.webp|https:\/\/[a-z0-9.-]+\/storage\/v1\/object\/public\/event-photos\/main-wam\/makan\/[a-z0-9-]+\.webp)$/;
const key = z.string().regex(/^[a-z0-9-]{1,40}$/);
const words = (max: number) => z.string().trim().max(max, `Paling panjang ${max} huruf.`);
/** An empty text is no text. */
const maybe = (max: number) => words(max).transform(text => text || undefined).optional();
const gone = z.literal(true).optional();
const optionSchema = z.object({ id: key, label: words(MEAL_LIMITS.label).min(1, "Isi nama menu."), detail: maybe(MEAL_LIMITS.detail), image: z.string().regex(PHOTO, "Foto tidak dikenali. Unggah lagi.").optional(), gone });
// 35: the hot-or-cold question adds "-suhu" to it.
const groupSchema = z.object({ id: key.max(35), label: words(MEAL_LIMITS.label).min(1, "Isi nama kelompok pilihan."), prefix: maybe(MEAL_LIMITS.prefix), heat: z.literal(true).optional(), gone, options: z.array(optionSchema).max(200) });
export const mealSchema = z.object({
  id: key.max(10), day: z.number().int(), kind: z.enum(["malam", "siang"]), place: words(MEAL_LIMITS.place).min(1, "Isi tempat makan."),
  start: z.iso.datetime({ offset: true }), end: z.iso.datetime({ offset: true }), notice: maybe(MEAL_LIMITS.notice), groups: z.array(groupSchema).max(40),
}).superRefine((meal, context) => { const problem = mealProblem(meal); if (problem) context.addIssue({ code: "custom", message: problem }); });
export const mealsMenuSchema = z.array(mealSchema).min(1).max(10);

/** PUT mainWamAdminApi.mealsMenu: one meal as it should be. `version`: the menu it was edited from. `accept`: how many people may have to choose again. */
export const mealMenuInputSchema = z.object({ meal: mealSchema, version: z.number().int().min(0), accept: z.number().int().min(0).default(0) });
export type MealMenuInput = z.infer<typeof mealMenuInputSchema>;
export type AffectedPerson = { id: string; name: string; before: string };
/** Not saved when more people than `accept` would have to choose again: who they are, so Admin can decide. */
export type MealMenuAnswer = { saved: true; board: MealsBoard } | { saved: false; affected: AffectedPerson[] };

/** Why a meal cannot be saved like this, in words for Admin; null when it can. */
export function mealProblem(meal: Meal): string | null {
  const groups = meal.groups.filter(group => !group.gone);
  if (!meal.place.trim()) return "Isi tempat makan.";
  if (!(Date.parse(meal.start) < Date.parse(meal.end))) return "Jam selesai harus sesudah jam mulai.";
  if (!groups.length) return "Sisakan paling sedikit satu kelompok pilihan.";
  if (groups.length > MEAL_LIMITS.groups) return `Paling banyak ${MEAL_LIMITS.groups} kelompok pilihan.`;
  if (new Set(meal.groups.map(group => group.id)).size < meal.groups.length || meal.groups.some(group => !group.id.startsWith(`${meal.id}-`))) return "Kelompok pilihan tidak dikenali. Muat ulang halaman.";
  for (const group of groups) {
    const where = group.label.trim(), options = group.options.filter(option => !option.gone);
    if (!where) return "Isi nama kelompok pilihan.";
    if (!options.length) return `Isi paling sedikit satu pilihan di ${where}, atau hapus kelompoknya.`;
    if (options.length > MEAL_LIMITS.options) return `Paling banyak ${MEAL_LIMITS.options} pilihan di ${where}.`;
    if (options.some(option => !option.label.trim())) return `Ada pilihan tanpa nama di ${where}.`;
    if (new Set(group.options.map(option => option.id)).size < group.options.length) return "Pilihan tidak dikenali. Muat ulang halaman.";
    const seen = new Set<string>();
    for (const option of options) {
      const name = [option.label, option.detail].map(text => text?.trim().toLocaleLowerCase("id") ?? "").join(" ");
      if (seen.has(name)) return `${option.label.trim()} tertulis dua kali di ${where}.`;
      seen.add(name);
    }
  }
  return null;
}

/** The menu with one meal changed: its id, day and kind stay, and whatever the change left out stays with `gone`. Null: no such meal. */
export function settleMenu(menu: MealsMenu, next: Meal): MealsMenu | null {
  if (!menu.some(meal => meal.id === next.id)) return null;
  const off = <T extends { gone?: true }>(entry: T): T => ({ ...entry, gone: true });
  const missing = <T extends { id: string; gone?: true }>(before: readonly T[], after: readonly T[]) => before.filter(old => !after.some(entry => entry.id === old.id)).map(off);
  return menu.map(meal => meal.id !== next.id ? meal : {
    ...next, day: meal.day, kind: meal.kind,
    groups: [...next.groups.map(group => ({ ...group, options: [...group.options, ...missing(meal.groups.find(old => old.id === group.id)?.options ?? [], group.options)] })), ...missing(meal.groups, next.groups)],
  });
}

/** What the peserta get: without what was taken off. */
export const shownMenu = (menu: MealsMenu): MealsMenu => menu.map(meal => ({ ...meal, groups: meal.groups.filter(group => !group.gone).map(group => ({ ...group, options: group.options.filter(option => !option.gone) })) }));

/* ── What the API sends and takes ────────────────────────────────────────────────────────────── */

/** The vote as a peserta sees it (GET and POST mainWamApi.meals). */
export type MealsView = {
  closesAt: string;
  closed: boolean;
  /** The menu without what was taken off (shownMenu). */
  menu: MealsMenu;
  picks: MealPicks;
  /** Meal → what I had chosen there, for each meal whose menu changed so that I have to choose again. */
  again: Record<string, string>;
};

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
  /** The whole menu, with what was taken off; `version` goes back with a change. */
  menu: MealsMenu;
  version: number;
  /** False before 202612290010: the menu cannot be changed yet. */
  editable: boolean;
  /** "question/option" → how many peserta have it stored, also what was taken off. */
  chosen: Record<string, number>;
  meals: { id: string; title: string; place: string; answered: number; groups: { label: string; options: { name: string; count: number }[] }[] }[];
  /** Every peserta by name; `picks[n]` is what they chose at `meals[n]`, empty when nothing yet; `again[n]` what they had when they have to choose again. */
  people: { id: string; name: string; department: string; picks: string[]; again: string[] }[];
  outside: number;
};

/* ── Pure rules (both sides) ─────────────────────────────────────────────────────────────────── */

const SAID = (Object.keys(idMakan) as (keyof typeof idMakan)[]).filter(entry => /^makan\.(group|with)\.|^makan\.(hot|cold|noDrinks)$/.test(entry));
/** A text of the menu in the reader's language: the first menu's own words are translated, anything the panitia wrote stays. */
export function say(text: string, t: Translate): string {
  const known: MessageKey | undefined = SAID.find(entry => idMakan[entry] === text);
  return known ? t(known) : text;
}
export const mealTitle = (meal: Pick<Meal, "day" | "kind">, t: Translate) => t(meal.kind === "malam" ? "makan.title.dinner" : "makan.title.lunch", { day: meal.day });

/** A question as it is asked: a group, or the hot-or-cold that follows it. */
export type MealQuestion = Pick<MealGroup, "id" | "label" | "prefix" | "options"> & { temperature?: true };
const HOT_OR_COLD = names(["panas", idMakan["makan.hot"]], ["dingin", idMakan["makan.cold"]]);
/** "d1-minuman" → "d1-suhu" (as the first picks were stored), "d2-g-1a2b" → "d2-g-1a2b-suhu". */
export const heatId = (group: string) => `${group.replace(/-minuman$/, "")}-suhu`;
export const questionsOf = (meal: Meal): MealQuestion[] => meal.groups.flatMap(group => [group, ...(group.heat ? [{ id: heatId(group.id), label: idMakan["makan.group.temperature"], temperature: true as const, options: HOT_OR_COLD }] : [])]);
/** "Chicken Katsu + nasi", "Sego Tempong Tuna". */
export const optionName = (question: Pick<MealQuestion, "prefix">, option: MealOption, t: Translate) => [question.prefix, say(option.label, t), option.detail && say(option.detail, t)].filter(Boolean).join(" ");

const chosen = (question: MealQuestion, picks: MealPicks) => question.options.find(option => option.id === picks[question.id]);
/* These read the menu they are given: shownMenu for what counts as an answer. */
export const mealDone = (meal: Meal, picks: MealPicks) => questionsOf(meal).every(question => chosen(question, picks));
export const mealsDone = (menu: MealsMenu, picks: MealPicks) => menu.filter(meal => mealDone(meal, picks)).length;

/** What someone chose at a meal, a drink with its temperature: ["Nasi Campur Ayam", "Teh dingin"]. */
export function chosenNames(meal: Meal, picks: MealPicks, t: Translate): string[] {
  const list: string[] = [];
  let hot = false;
  for (const question of questionsOf(meal)) {
    const option = chosen(question, picks);
    if (option && question.temperature && hot) list[list.length - 1] += ` ${optionName(question, option, t).toLocaleLowerCase("id")}`;
    else if (option && !question.temperature) list.push(optionName(question, option, t));
    hot = !!option;
  }
  return list;
}

/** Only the picks this menu knows: one left from a menu that changed is not an answer any more. */
export const knownPicks = (menu: MealsMenu, picks: MealPicks): MealPicks =>
  Object.fromEntries(menu.flatMap(questionsOf).flatMap(question => { const option = chosen(question, picks); return option ? [[question.id, option.id]] : []; }));

/**
 * The meals someone answered before the menu changed under them (a meal is only ever saved whole, so a part of an
 * answer means that), with what they had. `menu` is the whole one, to name what was taken off.
 */
export function chooseAgain(menu: MealsMenu, picks: MealPicks, t: Translate): Record<string, string> {
  const shown = shownMenu(menu);
  return Object.fromEntries(menu.flatMap((meal, index) => mealDone(shown[index], picks) || !Object.keys(picks).some(question => question.startsWith(`${meal.id}-`)) ? [] : [[meal.id, chosenNames(meal, picks, t).join(", ")]]));
}

/** The rows to save for one meal, or null when it is not a whole answer to one of the meals. `menu`: the shown one. */
export function mealRows(menu: MealsMenu, input: MealSave): { question: string; option: string }[] | null {
  const meal = menu.find(entry => entry.id === input.meal);
  if (!meal || !mealDone(meal, input.picks)) return null;
  return questionsOf(meal).map(question => ({ question: question.id, option: input.picks[question.id] }));
}

/** On Beranda while it is open; closed, only for who chose something, until the last meal is over. */
export function mealsOnHome(view: MealsView, now: Date): boolean {
  return !view.closed || ((mealsDone(view.menu, view.picks) > 0 || Object.keys(view.again).length > 0) && now.getTime() < Math.max(...view.menu.map(meal => Date.parse(meal.end))));
}

type Peserta = { id: string; name: string; department: string };

/** Who has a whole answer at this meal now and would not have one after the change. */
export function affectedBy(before: MealsMenu, after: MealsMenu, meal: string, peserta: readonly Peserta[], picksOf: ReadonlyMap<string, MealPicks>, t: Translate): AffectedPerson[] {
  const was = shownMenu(before).find(entry => entry.id === meal)!, will = shownMenu(after).find(entry => entry.id === meal)!;
  return peserta.flatMap(({ id, name }) => { const picks = picksOf.get(id) ?? {}; return mealDone(was, picks) && !mealDone(will, picks) ? [{ id, name, before: chosenNames(was, picks, t).join(", ") }] : []; })
    .sort((a, b) => a.name.localeCompare(b.name, "id"));
}

/** The numbers and the names for Admin, from everyone's stored picks. Only a whole answer is counted, so the numbers of a meal add up. */
export function mealsResult(menu: MealsMenu, peserta: readonly Peserta[], picksOf: ReadonlyMap<string, MealPicks>, t: Translate): Pick<MealsBoard, "menu" | "chosen" | "meals" | "people" | "outside"> {
  const known = new Set(peserta.map(person => person.id));
  const of = (id: string) => picksOf.get(id) ?? {};
  const shown = shownMenu(menu);
  const tally: Record<string, number> = {};
  for (const person of peserta) for (const [question, option] of Object.entries(of(person.id))) tally[`${question}/${option}`] = (tally[`${question}/${option}`] ?? 0) + 1;
  return {
    menu, chosen: tally,
    meals: shown.map(meal => {
      const answers = peserta.map(person => of(person.id)).filter(picks => mealDone(meal, picks));
      return {
        id: meal.id, title: mealTitle(meal, t), place: meal.place, answered: answers.length,
        groups: meal.groups.map(group => ({
          label: say(group.label, t),
          options: group.options.flatMap(option => {
            const name = optionName(group, option, t), mine = answers.filter(picks => picks[group.id] === option.id);
            return group.heat
              ? HOT_OR_COLD.map(heat => ({ name: `${name} ${say(heat.label, t).toLocaleLowerCase("id")}`, count: mine.filter(picks => picks[heatId(group.id)] === heat.id).length }))
              : [{ name, count: mine.length }];
          }),
        })),
      };
    }),
    people: peserta.map(person => {
      const again = chooseAgain(menu, of(person.id), t);
      return { ...person, picks: shown.map(meal => mealDone(meal, of(person.id)) ? chosenNames(meal, of(person.id), t).join(", ") : ""), again: shown.map(meal => again[meal.id] ?? "") };
    }).sort((a, b) => a.name.localeCompare(b.name, "id")),
    outside: [...picksOf].filter(([id, picks]) => !known.has(id) && mealsDone(shown, picks) > 0).length,
  };
}
