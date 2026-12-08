import { describe, expect, it } from "vitest";
import { isHostingManager } from "./access";

describe("who sees Admin in Hosting", () => {
  it("is anyone whose job is HR or General Affair, by position or department", () => {
    for (const position of ["HR Manager", "Staff HRD", "HRGA Officer", "General Affair", "General Affairs Staff", "Staff GA", "Human Resources", "Head of People & Culture", "HR & General Affair"])
      expect(isHostingManager({ position }), position).toBe(true);
    expect(isHostingManager({ position: "Staff", department: "HR" })).toBe(true);
    expect(isHostingManager({ position: "Officer", department: "General Affair" })).toBe(true);
  });
  it("is not anyone else, and never by letters inside a word", () => {
    for (const position of ["Business Development", "Graphic Designer", "Garage Manager", "Chief Executive", "Sales", "Hrithik", ""])
      expect(isHostingManager({ position }), position).toBe(false);
    expect(isHostingManager({})).toBe(false);
    expect(isHostingManager({ position: null, department: null })).toBe(false);
  });
});
