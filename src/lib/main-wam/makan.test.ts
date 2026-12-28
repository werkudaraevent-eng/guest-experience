import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { translator } from "./i18n";
import { chosenNames, knownPicks, mealDone, mealRows, MEALS, mealsDone, mealsOnHome, mealsResult, mealsSettingsSchema, optionName, type MealPicks } from "./makan";
import { clampPan, zoomAt } from "./zoom";

const id = translator("id"), en = translator("en");
const day1: MealPicks = { "d1-makanan": "nasi-campur-ayam", "d1-minuman": "teh", "d1-suhu": "dingin" };
const day2: MealPicks = { "d2-menu-1": "chicken-katsu-kentang", "d2-menu-2": "bakso-malang" };

describe("the menus", () => {
  it("are the owner's lists, each question and option with its own id the database accepts", () => {
    expect(MEALS.map(meal => [meal.day, meal.place, meal.groups.map(group => group.options.length)])).toEqual([
      [1, "Warung Khas Jawa 1985", [2, 2, 2]], [2, "Food Court Klub Bunga", [5, 3]], [4, "Sego Tempong Cak Uut", [8, 4, 2]]]);
    const groups = MEALS.flatMap(meal => meal.groups);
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
    const names = (index: number, t: typeof id) => MEALS[1].groups[0].options.slice(index, index + 1).map(option => optionName(option, t))[0];
    expect(names(0, id)).toBe("Chicken Katsu + nasi");
    expect(names(1, en)).toBe("Chicken Katsu + fries");
    expect(optionName(MEALS[2].groups[0].options[1], id)).toBe("Sego Tempong Tuna");
  });
});

describe("one person's picks", () => {
  it("count a day only when every question is answered", () => {
    expect(mealDone(MEALS[0], { ...day1, "d1-suhu": "" })).toBe(false);
    expect(mealsDone({ ...day1, ...day2 })).toBe(2);
    expect(chosenNames(MEALS[0], day1, id)).toEqual(["Nasi Campur Ayam", "Teh dingin"]);
    expect(chosenNames(MEALS[0], {}, id)).toEqual([]);
  });
  it("drop what the menu no longer has", () => {
    expect(knownPicks({ ...day1, "d1-makanan": "rawon", lain: "x" })).toEqual({ "d1-minuman": "teh", "d1-suhu": "dingin" });
  });
  it("are saved a whole meal at a time, and nothing else with it", () => {
    expect(mealRows({ meal: "d2", picks: { ...day2, "d1-makanan": "nasi-campur-ayam" } })).toEqual([{ question: "d2-menu-1", option: "chicken-katsu-kentang" }, { question: "d2-menu-2", option: "bakso-malang" }]);
    expect(mealRows({ meal: "d2", picks: { "d2-menu-1": "ayam-geprek" } })).toBeNull();
    expect(mealRows({ meal: "d2", picks: { ...day2, "d2-menu-2": "burger" } })).toBeNull();
    expect(mealRows({ meal: "d3", picks: {} })).toBeNull();
  });
  it("keep the card on Beranda after closing only for who chose, until the last meal is over", () => {
    const at = (iso: string) => new Date(iso);
    const view = (closed: boolean, picks: MealPicks) => ({ closesAt: "2026-12-31T16:59:00Z", closed, picks });
    expect(mealsOnHome(view(false, {}), at("2026-12-30T03:00:00Z"))).toBe(true);
    expect(mealsOnHome(view(true, {}), at("2027-01-05T03:00:00Z"))).toBe(false);
    expect(mealsOnHome(view(true, day1), at("2027-01-05T03:00:00Z"))).toBe(true);
    expect(mealsOnHome(view(true, day1), at("2027-01-08T08:20:00Z"))).toBe(false);
  });
});

describe("Admin's numbers", () => {
  const people = [{ id: "b", name: "Bima", department: "HR" }, { id: "a", name: "Ani", department: "CoE" }];
  const result = mealsResult(people, new Map([["a", { ...day1, ...day2 }], ["b", { ...day1, "d1-suhu": "panas" }], ["penguji", day1], ["kosong", {}]]), id);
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

describe("enlarging a photo", () => {
  it("keeps the point under the finger, and the picture on the screen", () => {
    expect(zoomAt({ z: 1, x: 0, y: 0 }, 2, { x: 10, y: -20 })).toEqual({ z: 2, x: -10, y: 20 });
    expect(zoomAt({ z: 1, x: 0, y: 0 }, 99, { x: 0, y: 0 }).z).toBe(5);
    const held = clampPan({ w: 400, h: 800, iw: 400, ih: 400 }, { z: 2, x: 999, y: 999 });
    expect([held.x, held.y]).toEqual([200, 0]);
  });
});
