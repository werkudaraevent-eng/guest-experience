import { describe, expect, it } from "vitest";
import { beoFileName, beoText } from "./beo";
import { gaLink, gaMessage, parsePeople, draftMissing, guestCounts, stateCounts, inviteMessage, isDone, nextToSend, sampleVisits, sayDay, sayTime, visitFromDraft, visitStatus, waLink, waNumber, type Draft } from "./visit";

const draft = (patch: Partial<Draft> = {}): Draft => ({ title: "Kunjungan A", date: "2026-12-10", time: "10:00", endTime: "", place: "", pic: "", mode: "orang", minisite: "panduan", guests: [{ name: "Andi", phone: "0812 0000 0001" }], ...patch });

describe("waNumber", () => {
  it("turns the usual ways of writing a number into 62…", () => {
    expect(waNumber("0812 0000 0001")).toBe("6281200000001");
    expect(waNumber("+62 812-0000-0001")).toBe("6281200000001");
    expect(waNumber("6281200000001")).toBe("6281200000001");
    expect(waNumber("81200000001")).toBe("6281200000001");
  });
  it("refuses what cannot be a mobile number", () => {
    expect(waNumber("")).toBeNull();
    expect(waNumber("021 555 1234")).toBeNull();
    expect(waNumber("0812")).toBeNull();
  });
});

describe("dates", () => {
  it("says the day and the time the way people write them", () => {
    expect(sayDay("2026-12-10")).toBe("Kam, 10 Des");
    expect(sayTime("09:30")).toBe("09.30");
  });
});

describe("message", () => {
  it("names the guest, the visit, the day, the time and the place, with the guest's own link", () => {
    const visit = sampleVisits()[0];
    const text = inviteMessage(visit, visit.guests[0]);
    expect(text).toContain("Bapak Andi Contoh");
    expect(text).toContain("Kam, 10 Des");
    expect(text).toContain("10.00");
    expect(text).toContain("Kantor Werkudara");
    expect(text).toContain("journey.example/k/v1-g1");
    expect(waLink(visit, visit.guests[0])).toMatch(/^https:\/\/wa\.me\/6281200000001\?text=/);
  });
});

describe("progress", () => {
  it("counts the guests and finds who is next", () => {
    const visit = sampleVisits()[0];
    expect(guestCounts(visit)).toEqual({ total: 3, sent: 2, present: 0, unsent: 1 });
    expect(nextToSend(visit)?.name).toBe("Bapak Budi Contoh");
  });
  it("counts guests per state", () => expect(stateCounts(sampleVisits()[0])).toEqual({ belum: 1, terkirim: 1, dibuka: 1, hadir: 0 }));
  it("describes a visit in a word, never by colour alone", () => {
    const [soon, , , done] = sampleVisits();
    expect(visitStatus(soon, "2026-12-08")).toEqual({ word: "2 dari 3 terkirim", tone: "menunggu" });
    expect(visitStatus(done, "2026-12-08")).toEqual({ word: "2 dari 2 hadir", tone: "sah" });
    expect(visitStatus({ ...soon, guests: [] }, "2026-12-08").word).toBe("Belum ada tamu");
    expect(isDone(done, "2026-12-08")).toBe(true);
    expect(isDone(soon, "2026-12-08")).toBe(false);
  });
});

describe("draft", () => {
  it("is ready with a name, a day, a time and one guest", () => expect(draftMissing(draft())).toEqual([]));
  it("lists what is missing", () => {
    expect(draftMissing(draft({ title: " ", guests: [{ name: "", phone: "" }] }))).toEqual(["nama acara", "satu tamu"]);
    expect(draftMissing(draft({ guests: [{ name: "Andi", phone: "123" }] }))).toEqual(["nama dan nomor WhatsApp tamu"]);
  });
  it("makes a visit with the office as the place and the maker as PIC, dropping empty guest rows", () => {
    const visit = visitFromDraft(draft({ guests: [{ name: "Andi", phone: "0812 0000 0001" }, { name: "", phone: "" }] }), "Dita Contoh");
    expect(visit).toMatchObject({ place: "Kantor Werkudara", pic: "Dita Contoh", owner: "Dita Contoh" });
    expect(visit.guests).toEqual([{ id: "g1", name: "Andi", phone: "0812 0000 0001", state: "belum" }]);
  });
});

describe("by company", () => {
  it("asks for a company and a contact number, and keeps contact and people only for a company", () => {
    expect(draftMissing(draft({ mode: "perusahaan", guests: [{ name: "", phone: "" }] }))).toEqual(["satu perusahaan"]);
    expect(draftMissing(draft({ mode: "perusahaan", guests: [{ name: "PT A", phone: "1" }] }))).toEqual(["nama perusahaan dan nomor WhatsApp kontak"]);
    const company = visitFromDraft(draft({ mode: "perusahaan", guests: [{ name: "PT A", phone: "0812 0000 0001", contact: " Ibu Wulan ", people: "8" }] }), "Dita Contoh");
    expect(company.guests[0]).toMatchObject({ name: "PT A", contact: "Ibu Wulan", people: 8 });
    const person = visitFromDraft(draft({ guests: [{ name: "Andi", phone: "0812 0000 0001", contact: "x", people: "3" }] }), "Dita Contoh");
    expect(person.guests[0]).not.toHaveProperty("people", 3);
  });
  it("words the invitation for the company and asks the contact to pass it on", () => {
    const visit = sampleVisits()[1];
    const text = inviteMessage(visit, visit.guests[0]);
    expect(text).toContain("Halo Ibu Rina Contoh");
    expect(text).toContain("Dinas Pariwisata Contoh (6 orang)");
    expect(text).toContain("diteruskan");
  });
  it("reads the number of people only when it is a sensible one", () => {
    expect([parsePeople("8"), parsePeople(" 12 "), parsePeople(""), parsePeople("0"), parsePeople("abc"), parsePeople("900")]).toEqual([8, 12, undefined, undefined, undefined, undefined]);
  });
});

describe("the mini site choice", () => {
  it("ends the invitation in the guest's own link: the guide, the full invitation, or none", () => {
    const [guide, full, none] = (["panduan", "lengkap", "tidak"] as const).map(minisite => visitFromDraft(draft({ minisite }), "Dita"));
    expect(inviteMessage(guide, guide.guests[0])).toContain("Panduan dan detailnya ada di sini: https://journey.example/k/");
    expect(inviteMessage(full, full.guests[0])).toContain("Undangan lengkap dan konfirmasi hadir ada di sini: https://journey.example/u/");
    const plain = inviteMessage(none, none.guests[0]);
    expect(plain).not.toContain("http");
    expect(plain).toContain("di Kantor Werkudara. Sampai bertemu!");
  });
  it("keeps the choice on the visit", () => {
    expect(visitFromDraft(draft({ minisite: "tidak" }), "Dita").minisite).toBe("tidak");
    expect(visitFromDraft(draft({ minisite: "lengkap" }), "Dita").minisite).toBe("lengkap");
    expect(sampleVisits().map(visit => visit.minisite)).toEqual(["panduan", "lengkap", "panduan", "tidak"]);
  });
});

describe("the BEO", () => {
  it("full version carries the guests and the background", () => {
    const text = beoText(sampleVisits()[0], "lengkap");
    expect(text).toContain("Bapak Andi Contoh, Direktur (0812 0000 0001)");
    expect(text).toContain("Hubungan                : Calon klien");
    expect(text).toContain("Riwayat kerja sama      : -");
  });
  it("vendor version has what to prepare, and neither names, numbers nor the deal", () => {
    const text = beoText(sampleVisits()[0], "penyedia");
    expect(text).toContain("Jumlah tamu             : 3");
    expect(text).toContain("Ruang                   : Limasan");
    expect(text).toContain("Makanan dan minuman     : Makan siang, lunch bersama karyawan");
    expect(text).toContain("Selera dan pantangan    : Kopi hitam, tidak makan pedas");
    for (const secret of ["Andi", "0812", "Calon klien", "Rencana acara akhir tahun"]) expect(text).not.toContain(secret);
  });
  it("names the file after the visit and the version", () => {
    expect(beoFileName(sampleVisits()[0], "penyedia")).toBe("beo-kunjungan-pt-maju-bersama-penyedia.txt");
  });
});

describe("the link to GA", () => {
  it("goes to GA's number when it is set, and lets the sender pick a group when it is not", () => {
    expect(gaLink("Halo", "0812 0000 0099")).toBe("https://wa.me/6281200000099?text=Halo");
    expect(gaLink("Halo", "")).toBe("https://wa.me/?text=Halo");
    expect(gaLink("Halo", "123")).toBe("https://wa.me/?text=Halo");
  });
});

describe("the request to GA", () => {
  it("follows the request form, line by line, with a dash for what is not known", () => {
    const visit = visitFromDraft(draft({ title: "Pembahasan Christmas Tree Lighting", date: "2026-12-08", time: "12:00", endTime: "13:00", pic: "Enggar", guests: [{ name: "Mba Anin", phone: "0812 0000 0001", position: "Manager" }] }), "Enggar");
    Object.assign(visit, { company: "L'Union Pizza", companions: "2 orang panitia Christmas (Enggar & Esti)", purpose: "Membahas kerja sama untuk kegiatan Christmas Tree Lighting", firstVisit: "ya", meal: "kopi", mealNote: "lunch ikut dengan karyawan" });
    expect(gaMessage(visit)).toBe([
      "Dear team GA, mohon dibantu untuk hosting nanti.", "", "Guest Profile and Hosting Information", "",
      "PIC Request  : Enggar", "Full Name and Preferred Name : Mba Anin", "Position and Company : Manager, L'Union Pizza", "Jumlah tamu : 1",
      "Visit Date : 08-12-2026", "Visit Time : 12.00 - 13.00", "Who is accompanying the guest? : 2 orang panitia Christmas (Enggar & Esti)",
      "Purpose of Visit : Membahas kerja sama untuk kegiatan Christmas Tree Lighting", "Hubungan dengan Werkudara (Partner/Rekanan) : -", "Is this the guest's first visit? : Yes",
      "Previous Interactions or Projects : -", "Agenda/project yang sedang dibahas : -", "Outcome yang diharapkan : -", "Known Preferences (Food/Drink/Dietary) : -",
      "Food/Meals Request : coffee break, lunch ikut dengan karyawan", "Personal/Dietary Reference : -", "Interests and Conversation Topics : -", "Relationship History : -",
      "Hospitality and Comfort Needs : -", "Venue Request & Logistical Needs : -",
    ].join("\n"));
  });
  it("puts the detail in its place, and the venue with the logistics", () => {
    const text = gaMessage(sampleVisits()[0]);
    expect(text).toContain("Hubungan dengan Werkudara (Partner/Rekanan) : Calon klien");
    expect(text).toContain("Agenda/project yang sedang dibahas : Rencana acara akhir tahun untuk 200 karyawan");
    expect(text).toContain("Known Preferences (Food/Drink/Dietary) : Kopi hitam, tidak makan pedas");
    expect(text).toContain("Venue Request & Logistical Needs : Limasan, Setup muat 4 orang dengan TV");
  });
  it("names each guest with the position when several come, and the company on its own line", () => {
    const text = gaMessage(sampleVisits()[0]);
    expect(text).toContain("Full Name and Preferred Name : Bapak Andi Contoh - Direktur, Ibu Sari Contoh, Bapak Budi Contoh");
    expect(text).toContain("Position and Company : PT Maju Bersama");
    expect(text).toContain("Jumlah tamu : 3");
  });
  it("counts the people of a company and names the company as the position", () => {
    const company = sampleVisits()[1];
    const text = gaMessage(company);
    expect(text).toContain("Full Name and Preferred Name : Ibu Rina Contoh");
    expect(text).toContain("Position and Company : Dinas Pariwisata Contoh");
    expect(text).toContain("Jumlah tamu : 6");
  });
});
