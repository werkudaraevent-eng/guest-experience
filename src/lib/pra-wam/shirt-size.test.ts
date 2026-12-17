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

import { CLOSED_SHIRT_WINDOW, asShirtWindow, shirtClosedNote, shirtOpen, shirtState, shirtStateLine, shirtWindowSchema } from "./shirt-size";

describe("the window people may choose in", () => {
  const at = (iso: string) => new Date(iso);
  const open = { enabled: true, opensAt: "2026-12-18T02:00:00.000Z", closesAt: "2026-12-20T10:00:00.000Z" };

  it("is closed until an admin turns it on", () => {
    expect(shirtState(CLOSED_SHIRT_WINDOW, at("2026-12-19T00:00:00Z"))).toBe("mati");
    expect(shirtOpen(CLOSED_SHIRT_WINDOW, at("2026-12-19T00:00:00Z"))).toBe(false);
  });

  it("is not open before its start, open between, and closed from its end", () => {
    expect(shirtState(open, at("2026-12-18T01:59:59Z"))).toBe("belum");
    expect(shirtState(open, at("2026-12-18T02:00:00Z"))).toBe("buka");
    expect(shirtState(open, at("2026-12-20T09:59:59Z"))).toBe("buka");
    expect(shirtState(open, at("2026-12-20T10:00:00Z"))).toBe("tutup");
  });

  it("is open at once with no start, and stays open with no end", () => {
    expect(shirtState({ enabled: true, opensAt: null, closesAt: null }, at("2030-01-01T00:00:00Z"))).toBe("buka");
    expect(shirtState({ enabled: true, opensAt: null, closesAt: "2026-12-20T10:00:00Z" }, at("2026-12-01T00:00:00Z"))).toBe("buka");
  });

  it("closes at once when the switch goes off, whatever the dates say", () => {
    expect(shirtState({ ...open, enabled: false }, at("2026-12-19T00:00:00Z"))).toBe("mati");
  });

  it("refuses an end that is not after the start, and a moment that is not a date", () => {
    expect(shirtWindowSchema.safeParse({ ...open, closesAt: "2026-12-18T02:00:00.000Z" }).success).toBe(false);
    expect(shirtWindowSchema.safeParse({ ...open, opensAt: "kapan-kapan" }).success).toBe(false);
    expect(shirtWindowSchema.safeParse(open).success).toBe(true);
    expect(shirtWindowSchema.safeParse({ ...open, extra: 1 }).success).toBe(false);
  });

  it("reads a stored value back, and anything unreadable as closed", () => {
    expect(asShirtWindow(open)).toEqual(open);
    expect(asShirtWindow(null)).toEqual(CLOSED_SHIRT_WINDOW);
    expect(asShirtWindow({ enabled: "ya" })).toEqual(CLOSED_SHIRT_WINDOW);
  });

  it("says in one line what it is doing, in WIB", () => {
    expect(shirtStateLine(CLOSED_SHIRT_WINDOW, at("2026-12-19T00:00:00Z"))).toMatch(/Dimatikan/);
    expect(shirtStateLine(open, at("2026-12-17T00:00:00Z"))).toMatch(/Dibuka 18 Desember pukul 09:00 WIB/);
    expect(shirtStateLine(open, at("2026-12-19T00:00:00Z"))).toMatch(/Sedang buka, tutup 20 Desember pukul 17:00 WIB/);
    expect(shirtStateLine(open, at("2026-12-21T00:00:00Z"))).toMatch(/Sudah ditutup 20 Desember pukul 17:00 WIB/);
  });

  it("words the closed note with the size when there is one", () => {
    expect(shirtClosedNote("tutup", "L")).toBe("Pemilihan ukuran kaos sudah ditutup. Ukuranmu L.");
    expect(shirtClosedNote("tutup", null)).toMatch(/hubungi panitia/);
    expect(shirtClosedNote("mati", null)).toBe("Pemilihan ukuran kaos sedang tidak dibuka.");
  });
});
