import { describe, expect, it } from "vitest";
import { addDays, byDay, dayHeading, dayMarks, dayWords, monthWeeks, sayMonth, shiftMonth } from "./calendar";
import { prototypeVisits } from "./visit";

describe("the home calendar", () => {
  it("lays a month out Monday first, with empty cells around it", () => {
    const weeks = monthWeeks("2026-12");
    expect(weeks[0]).toEqual([null, "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05", "2026-12-06"]);
    expect(weeks.at(-1)).toEqual(["2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", null, null, null]);
    expect(monthWeeks("2027-02").flat().filter(Boolean)).toHaveLength(28);
  });
  it("moves by month and day across the year's end", () => {
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
    expect(shiftMonth("2027-01", -1)).toBe("2026-12");
    expect(sayMonth("2027-01")).toBe("Januari 2027");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });
  it("names the days of a list: Hari ini, Besok, then the date", () => {
    expect(dayHeading("2026-12-08", "2026-12-08")).toBe("Hari ini");
    expect(dayHeading("2026-12-09", "2026-12-08")).toBe("Besok");
    expect(dayHeading("2026-12-15", "2026-12-08")).toBe("Sel, 15 Des");
  });
  it("marks each day with the person's own visits and others', and groups visits by day", () => {
    const visits = prototypeVisits().filter(visit => visit.date >= "2026-12-08").sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
    const marks = dayMarks(visits, "Dita Contoh");
    expect(marks.get("2026-12-10")).toEqual({ mine: 1, others: 1 });
    expect(marks.get("2026-12-12")).toEqual({ mine: 0, others: 1 });
    expect(dayWords("2026-12-10", marks.get("2026-12-10"))).toBe("Kam, 10 Des: 1 kunjunganmu, 1 kunjungan orang lain");
    expect(dayWords("2026-12-16", marks.get("2026-12-16"))).toBe("Rab, 16 Des: tidak ada kunjungan");
    expect(byDay(visits).map(group => [group.date, group.visits.length])).toEqual([["2026-12-08", 1], ["2026-12-10", 2], ["2026-12-12", 1], ["2026-12-15", 2], ["2026-12-22", 1], ["2027-01-06", 1]]);
  });
});
