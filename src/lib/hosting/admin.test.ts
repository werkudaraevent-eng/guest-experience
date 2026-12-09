import { describe, expect, it } from "vitest";
import { addDays, addMonths, adminStatus, monthGrid, monthLabel, countdown, daysFrom, filterKnown, filterVisits, needsAttention, sameCompany, visitFilterCounts, visitsOfGuest } from "./admin";
import { knownGuests } from "./directory";
import { PROTOTYPE_TODAY, logged, sampleVisits, sayStamp, stamp, visitFromDraft, type Visit } from "./visit";

const today = PROTOTYPE_TODAY;
const visit = (id: string): Visit => sampleVisits().find(item => item.id === id)!;

describe("daysFrom", () => {
  it("counts days both ways", () => {
    expect(daysFrom("2026-12-08", "2026-12-10")).toBe(2);
    expect(daysFrom("2026-12-08", "2026-12-08")).toBe(0);
    expect(daysFrom("2026-12-08", "2026-12-02")).toBe(-6);
  });
});

describe("adminStatus", () => {
  it("says how many came for a finished visit", () => {
    expect(adminStatus(visit("v4"), today)).toEqual({ word: "Selesai, 2 dari 2 hadir", tone: "neutral" });
  });
  it("flags a visit without guests", () => {
    expect(adminStatus({ ...visit("v1"), guests: [] }, today)).toEqual({ word: "Belum ada tamu", tone: "warn" });
  });
  it("flags a close visit whose GA has not been told, and calms down when it has", () => {
    expect(adminStatus(visit("v1"), today)).toEqual({ word: "GA belum diberi tahu", tone: "warn" });
    expect(adminStatus({ ...visit("v1"), gaSent: true }, today)).toEqual({ word: "Siap", tone: "ok" });
  });
  it("does not chase GA for a visit more than a week away", () => {
    expect(adminStatus({ ...visit("v2"), date: "2026-12-20" }, today)).toEqual({ word: "Siap", tone: "ok" });
  });
  it("marks today", () => {
    expect(adminStatus({ ...visit("v1"), date: today, gaSent: true }, today)).toEqual({ word: "Hari ini", tone: "blue" });
  });
});

describe("filterVisits", () => {
  const visits = sampleVisits();
  it("puts upcoming soonest first and finished after", () => {
    expect(filterVisits(visits, today, "semua", "").map(item => item.id)).toEqual(["v1", "v3", "v2", "v4"]);
  });
  it("filters by upcoming, attention and finished", () => {
    expect(filterVisits(visits, today, "akan", "").map(item => item.id)).toEqual(["v1", "v3", "v2"]);
    expect(filterVisits(visits, today, "selesai", "").map(item => item.id)).toEqual(["v4"]);
    expect(filterVisits(visits, today, "perhatian", "").map(item => item.id)).toEqual(["v1", "v3", "v2"]);
  });
  it("searches title, host, company and guest names", () => {
    expect(filterVisits(visits, today, "semua", "raka").map(item => item.id)).toEqual(["v3"]);
    expect(filterVisits(visits, today, "semua", "bank contoh").map(item => item.id)).toEqual(["v4"]);
    expect(filterVisits(visits, today, "semua", "Andi Contoh").map(item => item.id)).toEqual(["v1"]);
    expect(filterVisits(visits, today, "semua", "tidak ada")).toEqual([]);
  });
  it("counts each filter", () => {
    expect(visitFilterCounts(visits, today)).toEqual({ semua: 4, akan: 3, perhatian: 3, selesai: 1 });
    expect(needsAttention(visit("v4"), today)).toBe(false);
  });
});

describe("history of a guest", () => {
  const visits = sampleVisits();
  const known = knownGuests(visits, today);
  it("lists every visit the guest was part of, newest first", () => {
    const repeat: Visit = { ...visit("v1"), id: "v9", date: "2026-12-20", guests: [{ id: "g1", name: "Ibu Maya C.", phone: "+62 812-0000-0010", state: "belum" }] };
    const all = [...visits, repeat];
    const maya = knownGuests(all, today).find(guest => guest.name.startsWith("Ibu Maya"))!;
    expect(visitsOfGuest(all, maya).map(item => item.id)).toEqual(["v9", "v4"]);
  });
  it("finds colleagues of one company and none for a company itself", () => {
    const base = visit("v4");
    const colleague: Visit = { ...base, id: "v8", date: "2026-12-30", guests: [{ id: "g1", name: "Ibu Tari Contoh", phone: "0812 0000 0099", state: "belum" }] };
    const all = [...visits, colleague];
    const list = knownGuests(all, today);
    const maya = list.find(guest => guest.name === "Ibu Maya Contoh")!;
    expect(sameCompany(list, maya).map(guest => guest.name)).toEqual(["Bapak Rudi Contoh", "Ibu Tari Contoh"]);
    const dinas = list.find(guest => guest.mode === "perusahaan")!;
    expect(sameCompany(list, dinas)).toEqual([]);
  });
  it("filters the directory by mode and text", () => {
    expect(filterKnown(known, "", "perusahaan").map(guest => guest.name)).toEqual(["Dinas Pariwisata Contoh"]);
    expect(filterKnown(known, "direktur", "semua").map(guest => guest.name)).toEqual(["Bapak Andi Contoh"]);
    expect(filterKnown(known, "bank", "orang").length).toBe(2);
  });
});

describe("riwayat", () => {
  it("formats a stamp", () => {
    expect(stamp(new Date(2026, 11, 8, 9, 5))).toBe("2026-12-08T09:05");
    expect(sayStamp("2026-12-08T09:05")).toMatch(/9\.05$/);
  });
  it("adds a line to the end", () => {
    const next = logged(visit("v3"), "Detail diubah", "2026-12-08T10:00");
    expect(next.log).toEqual([{ at: "2026-12-08T10:00", text: "Detail diubah" }]);
    expect(visit("v3").log).toEqual([]);
  });
  it("starts a new visit with who made it and which page the guest gets", () => {
    const made = visitFromDraft({ title: "Tur", date: "2026-12-20", time: "10:00", endTime: "", place: "", pic: "", mode: "orang", minisite: "lengkap", guests: [{ name: "Ibu A", phone: "0812 1111 2222" }] }, "Dita Contoh");
    expect(made.log).toHaveLength(1);
    expect(made.log[0].text).toBe("Kunjungan dibuat oleh Dita Contoh · Undangan lengkap");
  });
  it("has history for the samples that were already sent", () => {
    expect(visit("v1").log.length).toBeGreaterThan(3);
    expect(visit("v2").log).toEqual([]);
  });
});

describe("dates for the overview", () => {
  it("adds days across a month and says how far off a date is", () => {
    expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
    expect(countdown("2026-12-08", "2026-12-08")).toBe("Hari ini");
    expect(countdown("2026-12-08", "2026-12-09")).toBe("Besok");
    expect(countdown("2026-12-08", "2026-12-15")).toBe("H-7");
    expect(countdown("2026-12-08", "2026-12-01")).toBe("Lewat");
  });
});

describe("the month calendar", () => {
  it("draws whole weeks, Monday first, with the month's days inside", () => {
    const weeks = monthGrid("2026-12"); // 1 Dec 2026 is a Tuesday; 31 Dec a Thursday
    expect(weeks).toHaveLength(5);
    expect(weeks[0][0]).toBe("2026-11-30");
    expect(weeks[0][1]).toBe("2026-12-01");
    expect(weeks[4][6]).toBe("2027-01-03");
    expect(weeks.flat().filter(date => date.startsWith("2026-12"))).toHaveLength(31);
  });
  it("moves across a year end and names the month", () => {
    expect(addMonths("2026-12", 1)).toBe("2027-01");
    expect(addMonths("2027-01", -2)).toBe("2026-11");
    expect(monthLabel("2026-12")).toBe("Desember 2026");
  });
});
