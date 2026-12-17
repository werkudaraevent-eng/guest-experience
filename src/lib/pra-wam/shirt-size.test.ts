import { describe, expect, it } from "vitest";
import { SHIRT_CHART } from "@/lib/shirt-size";
import { buildShirtOverview, shirtSaveSchema, type ShirtPerson } from "./shirt-size";

const person = (id: string, name: string, size: string | null, department = "Finance"): ShirtPerson => ({ id, name, department, size });

describe("shirtSaveSchema", () => {
  it("accepts every size of the chart", () => {
    for (const row of SHIRT_CHART) expect(shirtSaveSchema.safeParse({ size: row.size }).success).toBe(true);
  });

  it("refuses a size outside the chart, a lowercase one and extra fields", () => {
    expect(shirtSaveSchema.safeParse({ size: "XXXXL" }).success).toBe(false);
    expect(shirtSaveSchema.safeParse({ size: "m" }).success).toBe(false);
    expect(shirtSaveSchema.safeParse({ size: "" }).success).toBe(false);
    expect(shirtSaveSchema.safeParse({ size: "M", employeeId: "someone-else" }).success).toBe(false);
    expect(shirtSaveSchema.safeParse({}).success).toBe(false);
  });
});

describe("buildShirtOverview", () => {
  const people = [person("1", "Budi", "L"), person("2", "Ayu", "S"), person("3", "Citra", null), person("4", "Dimas", "L"), person("5", "Eka", "XXXL")];

  it("counts every size of the chart in order, zero included", () => {
    const overview = buildShirtOverview(people, true);
    expect(overview.tally.map(row => row.size)).toEqual(SHIRT_CHART.map(row => row.size));
    expect(Object.fromEntries(overview.tally.map(row => [row.size, row.count]))).toEqual({ XS: 0, S: 1, M: 0, L: 2, XL: 0, XXL: 0, XXXL: 1 });
  });

  it("tells how many chose and how many are all", () => {
    const overview = buildShirtOverview(people, true);
    expect(overview.total).toBe(5);
    expect(overview.chosen).toBe(4);
  });

  it("lists the chosen by size order then name, and those who have not chosen last", () => {
    expect(buildShirtOverview(people, true).people.map(item => item.name)).toEqual(["Ayu", "Budi", "Dimas", "Eka", "Citra"]);
  });

  it("keeps the migration flag, and with nobody chosen every count is zero", () => {
    const overview = buildShirtOverview(people.map(item => ({ ...item, size: null })), false);
    expect(overview.migrated).toBe(false);
    expect(overview.chosen).toBe(0);
    expect(overview.tally.every(row => row.count === 0)).toBe(true);
  });

  it("does not count a size the chart does not have", () => {
    const overview = buildShirtOverview([person("1", "Ayu", "XXXXL")], true);
    expect(overview.chosen).toBe(0);
  });
});
