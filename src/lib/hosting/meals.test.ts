import { describe, expect, it } from "vitest";
import { DEFAULT_MEALS, LEGACY_MEALS, MEAL_KEY, mealChoices, mealKey, mealKeys, mealLine, mealName, moveItem, NO_MEAL, settleMeals, toggleMeal } from "./meals";

/* Hosting's meal options (10 Dec 2026): kept by HR/GA, a visit keeps the key. */
describe("the built-in meals", () => {
  it("are the five the owner asked for, in the order of the day, each with a line under it", () => {
    expect(DEFAULT_MEALS.map(meal => [meal.key, meal.name])).toEqual([
      ["tidak", "Tanpa makanan"], ["kopi", "Coffee break"], ["pagi", "Breakfast"], ["siang", "Makan siang"], ["sore", "Early dinner"],
    ]);
    expect(DEFAULT_MEALS.every(meal => meal.description && MEAL_KEY.test(meal.key))).toBe(true);
  });
  it("before the migration, only the three the visits table still takes", () => {
    expect(LEGACY_MEALS.map(meal => meal.key)).toEqual(["tidak", "kopi", "siang"]);
  });
});

describe("a meal's name", () => {
  const kept = [{ key: "tidak", name: "Tidak dijamu", description: "" }, { key: "nasi-kotak", name: "Nasi kotak", description: "" }];
  it("is the kept one, else the built-in one of an option removed since, else the key itself", () => {
    expect(mealName("nasi-kotak", kept)).toBe("Nasi kotak");
    expect(mealName("tidak", kept)).toBe("Tidak dijamu");
    expect(mealName("sore", kept)).toBe("Early dinner");
    expect(mealName("tumpeng", kept)).toBe("tumpeng");
  });
  it("reads as one line for GA: nothing for no meal, the note after it", () => {
    expect(mealLine({ meal: "siang", mealNote: " vegetarian " })).toBe("Makan siang, vegetarian");
    expect(mealLine({ meal: NO_MEAL, mealNote: "" })).toBe("");
    expect(mealLine({ meal: NO_MEAL, mealNote: "air mineral" })).toBe("air mineral");
  });
  it("is still offered to the visit that had it after it was removed, marked as such", () => {
    expect(mealChoices("siang", kept).map(meal => meal.key)).toEqual(["tidak", "nasi-kotak", "siang"]);
    expect(mealChoices("siang", kept).at(-1)).toMatchObject({ name: "Makan siang", description: "Sudah tidak ada di daftar pilihan." });
    expect(mealChoices("nasi-kotak", kept)).toHaveLength(2);
  });
});

describe("a new option's key", () => {
  it("is a short slug of its name, unique, in the shape the database checks", () => {
    expect(mealKey("Early Dinner!", [])).toBe("early-dinner");
    expect(mealKey("Kopi & Teh", ["kopi-teh"])).toBe("kopi-teh-2");
    expect(mealKey("Kopi & Teh", ["kopi-teh", "kopi-teh-2"])).toBe("kopi-teh-3");
    expect(mealKey("Café Pagi", [])).toBe("cafe-pagi");
    expect(mealKey("!!!", [])).toBe("makan");
    const long = mealKey("Makan malam bersama seluruh direksi dan tamu kehormatan", []);
    expect(long.length).toBeLessThanOrEqual(32);
    expect(MEAL_KEY.test(long)).toBe(true);
    expect(MEAL_KEY.test(mealKey("Makan malam bersama seluruh direksi dan tamu kehormatan", [long]))).toBe(true);
  });
});

describe("the list as it is kept", () => {
  it("trims, gives a new option its key, keeps one option per key, and drops nameless ones", () => {
    expect(settleMeals([
      { key: "tidak", name: "  Tanpa   makanan ", description: " - " },
      { name: "Snack sore", description: "Kue dan teh" },
      { key: "BAD KEY", name: "Prasmanan" },
      { key: "tidak", name: "Duplikat" },
      { name: "   " },
    ])).toEqual([
      { key: "tidak", name: "Tanpa makanan", description: "-" },
      { key: "snack-sore", name: "Snack sore", description: "Kue dan teh" },
      { key: "prasmanan", name: "Prasmanan", description: "" },
      { key: "duplikat", name: "Duplikat", description: "" },
    ]);
  });
  it("always has no meal: put back first when it went missing", () => {
    expect(settleMeals([{ key: "kopi", name: "Coffee break" }]).map(meal => meal.key)).toEqual(["tidak", "kopi"]);
  });
});

describe("moving an option", () => {
  it("swaps it with its neighbour and leaves the ends alone", () => {
    expect(moveItem(["a", "b", "c"], 2, -1)).toEqual(["a", "c", "b"]);
    expect(moveItem(["a", "b", "c"], 0, 1)).toEqual(["b", "a", "c"]);
    expect(moveItem(["a", "b", "c"], 0, -1)).toEqual(["a", "b", "c"]);
    expect(moveItem(["a", "b", "c"], 2, 1)).toEqual(["a", "b", "c"]);
  });
});

describe("several meals (12 Dec 2026)", () => {
  it("keeps the picked keys joined, and 'tidak' when none is picked", () => {
    expect(toggleMeal("tidak", "pagi")).toBe("pagi");
    expect(toggleMeal("pagi", "siang")).toBe("pagi,siang");
    expect(toggleMeal("pagi,siang", "pagi")).toBe("siang");
    expect(toggleMeal("siang", "siang")).toBe("tidak");
    expect(mealKeys("tidak,pagi,pagi")).toEqual(["pagi"]);
  });
  it("names every picked meal, then the note", () => {
    expect(mealLine({ meal: "pagi,siang", mealNote: "tidak pedas" })).toBe("Breakfast, Makan siang, tidak pedas");
    expect(mealLine({ meal: "tidak", mealNote: "" })).toBe("");
  });
  it("offers a picked meal that left the list", () => {
    expect(mealChoices("pagi,lama", DEFAULT_MEALS).map(meal => meal.key)).toContain("lama");
  });
});
