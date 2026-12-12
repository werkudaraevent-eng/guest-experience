/*
 * Hosting's meal options (10 Dec 2026): what GA serves a visit, kept by HR/GA in Pengaturan (a name and
 * a line that says what it means) instead of three words fixed in the code. A visit keeps the option's
 * key, so a name can be changed and an option removed without touching old visits: a key no longer in
 * the list still reads as the built-in name, else as the key itself.
 */

export type MealOption = { key: string; name: string; description: string };

/** The "no meal" choice: always in the list (it can be renamed, never removed); a visit without food has it. */
export const NO_MEAL = "tidak";
/** A key as the database checks it (migration 202612100003). */
export const MEAL_KEY = /^[a-z0-9-]{1,32}$/;
/** A visit's meals (12 Dec 2026): one key or several joined by commas ("pagi,siang"); "tidak" when none. */
export const MEAL_SET = /^[a-z0-9-]{1,32}(,[a-z0-9-]{1,32}){0,11}$/;
/** The keys a visit picked, without "no meal". */
export const mealKeys = (meal: string): string[] => [...new Set(meal.split(",").map(key => key.trim()).filter(key => key && key !== NO_MEAL))];
/** The picked keys as kept: joined, or "tidak" when none is picked. */
export const joinMeals = (keys: readonly string[]): string => mealKeys(keys.join(",")).join(",") || NO_MEAL;
/** One key ticked or unticked in a visit's meals. */
export const toggleMeal = (meal: string, key: string): string => {
  const keys = mealKeys(meal);
  return joinMeals(keys.includes(key) ? keys.filter(other => other !== key) : [...keys, key]);
};
export const MEAL_LIMITS = { count: 12, name: 40, description: 140 } as const;

/** What a new install starts with, in the order of the day. */
export const DEFAULT_MEALS: MealOption[] = [
  { key: NO_MEAL, name: "Tanpa makanan", description: "Tamu tidak disuguhi makanan atau minuman khusus." },
  { key: "kopi", name: "Coffee break", description: "Kopi, teh, dan kudapan ringan." },
  { key: "pagi", name: "Breakfast", description: "Sarapan sebelum acara dimulai." },
  { key: "siang", name: "Makan siang", description: "Makan siang bersama tamu." },
  { key: "sore", name: "Early dinner", description: "Makan malam lebih awal sebelum tamu pulang." },
];
/**
 * Before migration 202612100003 the visits table takes only these three keys, so the app offers only
 * them until it runs (a picked Breakfast would be refused by the database).
 */
export const LEGACY_MEAL_KEYS = [NO_MEAL, "kopi", "siang"] as const;
export const LEGACY_MEALS: MealOption[] = DEFAULT_MEALS.filter(meal => (LEGACY_MEAL_KEYS as readonly string[]).includes(meal.key));

/** A key's name: the list's, else the built-in one (an option removed later), else the key as it is. */
export function mealName(key: string, meals: readonly MealOption[] = DEFAULT_MEALS): string {
  return meals.find(meal => meal.key === key)?.name ?? DEFAULT_MEALS.find(meal => meal.key === key)?.name ?? key;
}
/** The food of a visit in one line for GA: the option (none for "no meal") and the note. */
export const mealLine = (visit: { meal: string; mealNote: string }, meals: readonly MealOption[] = DEFAULT_MEALS): string =>
  [...mealKeys(visit.meal).map(key => mealName(key, meals)), visit.mealNote.trim()].filter(Boolean).join(", ");

/** "Early Dinner!" → "early-dinner": a new option's key from its name, unique in `taken`, at most 32 characters. */
export function mealKey(name: string, taken: readonly string[]): string {
  const base = name.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 28).replace(/-+$/, "") || "makan";
  if (!taken.includes(base)) return base;
  for (let n = 2; n < 1000; n++) if (!taken.includes(`${base}-${n}`)) return `${base}-${n}`;
  return `${base.slice(0, 22)}-${Date.now() % 100000}`;
}

/**
 * The list as it is kept: names and lines trimmed, a key for an option that has none (made from its
 * name), one option per key, and "no meal" always there (put back first when it went missing).
 */
export function settleMeals(list: readonly { key?: string; name: string; description?: string }[]): MealOption[] {
  const kept: MealOption[] = [];
  for (const item of list) {
    const name = item.name.replace(/\s+/g, " ").trim();
    if (!name) continue;
    const wanted = item.key?.trim() ?? "";
    const taken = kept.map(meal => meal.key);
    const key = MEAL_KEY.test(wanted) && !taken.includes(wanted) ? wanted : mealKey(name, taken);
    kept.push({ key, name, description: (item.description ?? "").replace(/\s+/g, " ").trim() });
  }
  if (!kept.some(meal => meal.key === NO_MEAL)) kept.unshift({ ...DEFAULT_MEALS[0] });
  return kept;
}

/** The options a visit's picker shows: the list, and the visit's own option at the end when it was removed since. */
export function mealChoices(current: string, meals: readonly MealOption[]): MealOption[] {
  const gone = mealKeys(current).filter(key => !meals.some(meal => meal.key === key));
  return [...meals, ...gone.map(key => ({ key, name: mealName(key, meals), description: "Sudah tidak ada di daftar pilihan." }))];
}

/** `list` with the item at `index` moved one place up (-1) or down (+1); unchanged at an end. */
export function moveItem<T>(list: readonly T[], index: number, step: -1 | 1): T[] {
  const to = index + step;
  if (index < 0 || index >= list.length || to < 0 || to >= list.length) return [...list];
  const next = [...list];
  [next[index], next[to]] = [next[to], next[index]];
  return next;
}
