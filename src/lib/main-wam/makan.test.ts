import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { translator } from "./i18n";
import { affectedBy, chooseAgain, chosenNames, knownPicks, mealDone, mealMenuInputSchema, mealProblem, mealRows, MEALS, mealsDone, mealsMenuSchema, mealsOnHome, mealsResult, mealsSettingsSchema, optionName, questionsOf, settleMenu, shownMenu, type Meal, type MealPicks } from "./makan";
import { clampPan, zoomAt } from "./zoom";

const id = translator("id"), en = translator("en");
const day1: MealPicks = { "d1-makanan": "nasi-campur-ayam", "d1-minuman": "teh", "d1-suhu": "dingin" };
const day2: MealPicks = { "d2-menu-1": "chicken-katsu-kentang", "d2-menu-2": "bakso-malang" };

describe("the menus", () => {
  it("are the owner's lists, each question and option with its own id the database accepts", () => {
    expect(MEALS.map(meal => [meal.day, meal.place, questionsOf(meal).map(group => group.options.length)])).toEqual([
      [1, "Warung Khas Jawa 1985", [2, 2, 2]], [2, "Food Court Klub Bunga", [5, 3]], [4, "Sego Tempong Cak Uut", [8, 4, 2]]]);
    const groups = MEALS.flatMap(questionsOf);
    expect(groups.map(group => group.id)).toEqual(["d1-makanan", "d1-minuman", "d1-suhu", "d2-menu-1", "d2-menu-2", "d4-makanan", "d4-minuman", "d4-suhu"]); // as stored since 28 Dec
    expect(mealsMenuSchema.parse(MEALS)).toEqual(MEALS);
    expect(new Set(groups.map(group => group.id)).size).toBe(groups.length);
    for (const group of groups) {
      expect(new Set(group.options.map(option => option.id)).size).toBe(group.options.length);
      for (const key of [group.id, ...group.options.map(option => option.id)]) expect(key).toMatch(/^[a-z0-9-]{1,40}$/);
    }
  });
  it("have every photo they name", () => {
    const photos = MEALS.flatMap(meal => meal.groups).flatMap(group => group.options.flatMap(option => option.image ?? []));
    expect(photos).toHaveLength(10);
    for (const photo of photos) expect(existsSync(new URL(`../../../public${photo}`, import.meta.url)), photo).toBe(true);
  });
  it("say the whole name, in both languages", () => {
    const names = (index: number, t: typeof id) => MEALS[1].groups[0].options.slice(index, index + 1).map(option => optionName(MEALS[1].groups[0], option, t))[0];
    expect(names(0, id)).toBe("Chicken Katsu + nasi");
    expect(names(1, en)).toBe("Chicken Katsu + fries");
    expect(optionName(MEALS[2].groups[0], MEALS[2].groups[0].options[1], id)).toBe("Sego Tempong Tuna");
  });
});

describe("one person's picks", () => {
  it("count a day only when every question is answered", () => {
    expect(mealDone(MEALS[0], { ...day1, "d1-suhu": "" })).toBe(false);
    expect(mealsDone(MEALS, { ...day1, ...day2 })).toBe(2);
    expect(chosenNames(MEALS[0], day1, id)).toEqual(["Nasi Campur Ayam", "Teh dingin"]);
    expect(chosenNames(MEALS[0], {}, id)).toEqual([]);
  });
  it("drop what the menu no longer has", () => {
    expect(knownPicks(MEALS, { ...day1, "d1-makanan": "rawon", lain: "x" })).toEqual({ "d1-minuman": "teh", "d1-suhu": "dingin" });
  });
  it("are saved a whole meal at a time, and nothing else with it", () => {
    expect(mealRows(MEALS, { meal: "d2", picks: { ...day2, "d1-makanan": "nasi-campur-ayam" } })).toEqual([{ question: "d2-menu-1", option: "chicken-katsu-kentang" }, { question: "d2-menu-2", option: "bakso-malang" }]);
    expect(mealRows(MEALS, { meal: "d2", picks: { "d2-menu-1": "ayam-geprek" } })).toBeNull();
    expect(mealRows(MEALS, { meal: "d2", picks: { ...day2, "d2-menu-2": "burger" } })).toBeNull();
    expect(mealRows(MEALS, { meal: "d3", picks: {} })).toBeNull();
  });
  it("keep the card on Beranda after closing only for who chose, until the last meal is over", () => {
    const at = (iso: string) => new Date(iso);
    const view = (closed: boolean, picks: MealPicks) => ({ closesAt: "2026-12-31T16:59:00Z", closed, menu: MEALS, picks, again: {} });
    expect(mealsOnHome(view(false, {}), at("2026-12-30T03:00:00Z"))).toBe(true);
    expect(mealsOnHome(view(true, {}), at("2027-01-05T03:00:00Z"))).toBe(false);
    expect(mealsOnHome(view(true, day1), at("2027-01-05T03:00:00Z"))).toBe(true);
    expect(mealsOnHome(view(true, day1), at("2027-01-08T08:20:00Z"))).toBe(false);
  });
});

describe("Admin's numbers", () => {
  const people = [{ id: "b", name: "Bima", department: "HR" }, { id: "a", name: "Ani", department: "CoE" }];
  const result = mealsResult(MEALS, people, new Map([["a", { ...day1, ...day2 }], ["b", { ...day1, "d1-suhu": "panas" }], ["penguji", day1], ["kosong", {}]]), id);
  it("count a drink with its temperature, the peserta only", () => {
    expect(result.meals[0].groups).toEqual([
      { label: "Makanan", options: [{ name: "Nasi Campur Ayam", count: 2 }, { name: "Nasi Campur Daging Bali", count: 0 }] },
      { label: "Minuman", options: [{ name: "Teh panas", count: 1 }, { name: "Teh dingin", count: 1 }, { name: "Jeruk panas", count: 0 }, { name: "Jeruk dingin", count: 0 }] }]);
    expect(result.meals.map(meal => meal.answered)).toEqual([2, 1, 0]);
    expect(result.outside).toBe(1);
  });
  it("list everyone by name with each meal", () => {
    expect(result.people.map(person => [person.name, ...person.picks])).toEqual([["Ani", "Nasi Campur Ayam, Teh dingin", "Chicken Katsu + kentang, Bakso Malang", ""], ["Bima", "Nasi Campur Ayam, Teh panas", "", ""]]);
  });
  it("refuse a change that changes nothing", () => expect(mealsSettingsSchema.safeParse({}).success).toBe(false));
});

describe("a changed menu", () => {
  const change = (next: (meal: Meal) => Partial<Meal>, index = 0) => settleMenu(MEALS, { ...MEALS[index], ...next(MEALS[index]) })!;
  const noAyam = change(meal => ({ groups: [{ ...meal.groups[0], options: meal.groups[0].options.slice(1) }, meal.groups[1]] }));
  const people = [{ id: "a", name: "Ani", department: "" }, { id: "b", name: "Bima", department: "" }];
  const picks = new Map<string, MealPicks>([["a", day1], ["b", { ...day1, "d1-makanan": "nasi-campur-daging-bali" }]]);

  it("keeps what was taken off, out of sight, and the day of the meal", () => {
    expect(noAyam[0].groups[0].options.map(option => [option.id, option.gone])).toEqual([["nasi-campur-daging-bali", undefined], ["nasi-campur-ayam", true]]);
    expect(shownMenu(noAyam)[0].groups[0].options.map(option => option.id)).toEqual(["nasi-campur-daging-bali"]);
    const noDrink = change(meal => ({ day: 9, groups: [meal.groups[0]] }));
    expect([noDrink[0].day, shownMenu(noDrink)[0].groups.length, noDrink[0].groups[1].gone]).toEqual([1, 1, true]);
    expect(settleMenu(MEALS, { ...MEALS[0], id: "d9" })).toBeNull();
  });
  it("names who has to choose again, with what they had", () => {
    expect(affectedBy(MEALS, noAyam, "d1", people, picks, id)).toEqual([{ id: "a", name: "Ani", before: "Nasi Campur Ayam, Teh dingin" }]);
    expect(chooseAgain(noAyam, { ...day1, ...day2 }, id)).toEqual({ d1: "Nasi Campur Ayam, Teh dingin" });
    const result = mealsResult(noAyam, people, picks, id);
    expect(result.people.map(person => [person.picks[0], person.again[0]])).toEqual([["", "Nasi Campur Ayam, Teh dingin"], ["Nasi Campur Daging Bali, Teh dingin", ""]]);
    expect([result.meals[0].answered, result.chosen["d1-makanan/nasi-campur-ayam"]]).toEqual([1, 1]);
  });
  it("asks nobody again for a new name, a new dish or a question taken off, and everyone for a new question", () => {
    const affected = (menu: typeof MEALS, index = 0) => affectedBy(MEALS, menu, MEALS[index].id, people, picks, id).length;
    const renamed = change(meal => ({ groups: [{ ...meal.groups[0], options: [{ ...meal.groups[0].options[0], label: "Nasi Rames" }, meal.groups[0].options[1], { id: "o-1", label: "Rawon" }] }, meal.groups[1]] }));
    expect(affected(renamed)).toBe(0);
    expect(chosenNames(renamed[0], day1, id)[0]).toBe("Nasi Rames");
    expect(affected(change(meal => ({ groups: [meal.groups[0]] })))).toBe(0);
    expect(affected(change(meal => ({ groups: [...meal.groups, { id: "d1-g-1", label: "Kerupuk", options: [{ id: "o-1", label: "Udang" }] }] })))).toBe(2);
  });
  it("is refused with a reason when it cannot be a vote", () => {
    const meal = MEALS[0], [food, drink] = meal.groups;
    expect(mealProblem(meal)).toBeNull();
    expect(mealProblem({ ...meal, place: " " })).toBe("Isi tempat makan.");
    expect(mealProblem({ ...meal, end: meal.start })).toContain("Jam selesai");
    expect(mealProblem({ ...meal, groups: [{ ...food, gone: true }] })).toContain("satu kelompok");
    expect(mealProblem({ ...meal, groups: [{ ...food, options: [] }, drink] })).toContain("di Makanan");
    expect(mealProblem({ ...meal, groups: [{ ...food, options: [food.options[0], { id: "o-1", label: "nasi campur ayam " }] }] })).toContain("dua kali");
    expect(mealProblem({ ...meal, groups: [{ ...food, id: "d4-makanan" }] })).toContain("tidak dikenali");
    const image = (url: string) => mealMenuInputSchema.safeParse({ version: 0, meal: { ...meal, groups: [{ ...food, options: [{ ...food.options[0], image: url }] }] } }).success;
    expect([image("https://x.supabase.co/storage/v1/object/public/event-photos/main-wam/makan/a-1.webp"), image("https://lain.example/a.webp"), image("javascript:1")]).toEqual([true, false, false]);
  });
});

describe("enlarging a photo", () => {
  it("keeps the point under the finger, and the picture on the screen", () => {
    expect(zoomAt({ z: 1, x: 0, y: 0 }, 2, { x: 10, y: -20 })).toEqual({ z: 2, x: -10, y: 20 });
    expect(zoomAt({ z: 1, x: 0, y: 0 }, 99, { x: 0, y: 0 }).z).toBe(5);
    const held = clampPan({ w: 400, h: 800, iw: 400, ih: 400 }, { z: 2, x: 999, y: 999 });
    expect([held.x, held.y]).toEqual([200, 0]);
  });
});
