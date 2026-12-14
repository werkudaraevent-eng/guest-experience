import { describe, expect, it } from "vitest";
import { countAnswers, overviewTotals, peopleByAnswer, type InvitePerson } from "./invitation-admin";

const person = (id: string, name: string, status: InvitePerson["status"]): InvitePerson => ({ id, name, department: "Accounting", status });

describe("rekap undangan (murni)", () => {
  it("counts hadir, berhalangan and belum menjawab", () => {
    expect(countAnswers([person("1", "Ayu", "hadir"), person("2", "Budi", "izin"), person("3", "Citra", null), person("4", "Dewi", "hadir")])).toEqual({ total: 4, hadir: 2, izin: 1, belum: 1 });
    expect(countAnswers([])).toEqual({ total: 0, hadir: 0, izin: 0, belum: 0 });
  });

  it("adds up only the published sessions", () => {
    const counts = (hadir: number, izin: number, belum: number) => ({ total: hadir + izin + belum, hadir, izin, belum });
    expect(overviewTotals([
      { status: "terbit", counts: counts(2, 1, 1) }, { status: "terbit", counts: counts(0, 0, 3) },
      { status: "draf", counts: counts(0, 0, 9) }, { status: "batal", counts: counts(5, 5, 5) },
    ])).toEqual({ total: 7, hadir: 2, izin: 1, belum: 4 });
  });

  it("lists each answer by name, Indonesian order, nobody twice", () => {
    const grouped = peopleByAnswer([person("1", "Dewi", "hadir"), person("2", "Ayu", "hadir"), person("3", "Citra", null), person("4", "Budi", "izin")]);
    expect(grouped.hadir.map(item => item.name)).toEqual(["Ayu", "Dewi"]);
    expect(grouped.izin.map(item => item.name)).toEqual(["Budi"]);
    expect(grouped.belum.map(item => item.name)).toEqual(["Citra"]);
  });
});
