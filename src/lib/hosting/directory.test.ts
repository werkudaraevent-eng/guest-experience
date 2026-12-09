import { describe, expect, it } from "vitest";
import { carriedWords, guestKey, knownGuests, mergeCarry, suggestGuests } from "./directory";
import { PROTOTYPE_TODAY, sampleVisits, visitFromDraft, type Draft } from "./visit";

const visits = () => sampleVisits();
const known = () => knownGuests(visits(), PROTOTYPE_TODAY);

describe("who has visited before", () => {
  it("folds every visit's guests into one list, a returning guest once", () => {
    const list = visits();
    const again = visitFromDraft({ title: "Kunjungan lagi", date: "2026-12-20", time: "10:00", endTime: "", place: "", pic: "", mode: "orang", minisite: "panduan", guests: [{ name: "Ibu Maya Contoh", phone: "+62 812 0000 0010" }] }, "Dita Contoh");
    const all = knownGuests([...list, again], PROTOTYPE_TODAY);
    expect(all.filter(guest => guest.name === "Ibu Maya Contoh")).toHaveLength(1);
  });
  it("finds the same person by the number, however it was written", () => {
    expect(guestKey("orang", "0812 0000 0010", "A")).toBe(guestKey("orang", "+62 812-0000-0010", "B"));
    expect(guestKey("orang", "", "  Ibu  Maya ")).toBe(guestKey("orang", "", "ibu maya"));
  });
  it("counts only the visits already made, and keeps the last one", () => {
    const maya = known().find(guest => guest.name === "Ibu Maya Contoh")!;
    expect(maya.visited).toBe(1);
    expect(maya.lastTitle).toBe("Kunjungan Bank Contoh");
    expect(known().find(guest => guest.name === "Bapak Andi Contoh")!.visited).toBe(0);
  });
  it("carries what is about the guest, and that it is not their first visit", () => {
    const maya = known().find(guest => guest.name === "Ibu Maya Contoh")!;
    expect(maya.carry.company).toBe("Bank Contoh");
    expect(maya.carry.firstVisit).toBe("tidak");
    expect(maya.carry.details).toMatchObject({ relation: "Klien", preferences: "Teh tanpa gula", comfort: "Butuh kursi tanpa tangga" });
    expect(maya.carry.details.history).toBe("Pernah berkunjung 1 kali, terakhir Rab, 2 Des (Kunjungan Bank Contoh)");
    expect(maya.carry.details.agenda).toBeUndefined(); // the agenda belongs to that visit only
  });
  it("leaves first visit empty for someone who has not come yet", () => {
    expect(known().find(guest => guest.name === "Bapak Andi Contoh")!.carry.firstVisit).toBe("");
  });
});

describe("suggesting while typing", () => {
  it("needs two letters, matches the name or the company, and keeps persons and companies apart", () => {
    expect(suggestGuests(known(), "m", "orang")).toEqual([]);
    expect(suggestGuests(known(), "may", "orang").map(guest => guest.name)).toEqual(["Ibu Maya Contoh"]);
    expect(suggestGuests(known(), "bank", "orang").map(guest => guest.name).sort()).toEqual(["Bapak Rudi Contoh", "Ibu Maya Contoh"]);
    expect(suggestGuests(known(), "dinas", "orang")).toEqual([]);
    expect(suggestGuests(known(), "dinas", "perusahaan").map(guest => guest.name)).toEqual(["Dinas Pariwisata Contoh"]);
  });
  it("leaves out the guests already in the form", () => {
    const maya = known().find(guest => guest.name === "Ibu Maya Contoh")!;
    expect(suggestGuests(known(), "maya", "orang", new Set([maya.key]))).toEqual([]);
  });
});

describe("carrying into a new visit", () => {
  it("says what was filled in, in words", () => {
    const maya = known().find(guest => guest.name === "Ibu Maya Contoh")!;
    expect(carriedWords(maya.carry)).toEqual(["perusahaan", "hubungan", "kunjungan pertama", "selera", "kenyamanan", "riwayat"]);
  });
  it("joins several guests: the first answer wins, and not-first only when all have been", () => {
    const [maya, rudi] = ["Ibu Maya Contoh", "Bapak Rudi Contoh"].map(name => known().find(guest => guest.name === name)!);
    expect(mergeCarry([maya.carry, rudi.carry])?.firstVisit).toBe("tidak");
    const andi = known().find(guest => guest.name === "Bapak Andi Contoh")!;
    expect(mergeCarry([maya.carry, andi.carry])?.firstVisit).toBe("");
    expect(mergeCarry([])).toBeUndefined();
  });
  it("makes the visit start from it", () => {
    const maya = known().find(guest => guest.name === "Ibu Maya Contoh")!;
    const draft: Draft = { title: "Kunjungan lagi", date: "2026-12-20", time: "10:00", endTime: "", place: "", pic: "", mode: "orang", minisite: "panduan", guests: [{ name: maya.name, phone: maya.phone }], carry: maya.carry };
    const visit = visitFromDraft(draft, "Dita Contoh");
    expect(visit.company).toBe("Bank Contoh");
    expect(visit.firstVisit).toBe("tidak");
    expect(visit.details.relation).toBe("Klien");
    expect(visit.details.agenda).toBe("");
  });
});
