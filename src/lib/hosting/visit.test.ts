import { describe, expect, it } from "vitest";
import { beoDocumentOf, beoFileName, beoText } from "./beo";
import { rsvpLine, gaMessage, gaTarget, hostingLink, isGaGroup, parsePeople, draftMissing, guestCounts, stateCounts, inviteMessage, isDone, nextToSend, sampleVisits, sayDay, sayLongDate, sayThanksMin, sayTime, tvOf, tvTimes, visitFromDraft, visitStatus, waLink, waNumber, type Draft } from "./visit";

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
    expect(text).toContain("journey.example/u/v1-g1");
    expect(waLink(visit, visit.guests[0])).toMatch(/^https:\/\/wa\.me\/6281200000001\?text=/);
  });
  it("says a guest's answer in a few words", () => {
    expect(rsvpLine({})).toBe("");
    expect(rsvpLine({ rsvp: "ya" })).toBe("Bisa hadir");
    expect(rsvpLine({ rsvp: "ya", party: 3 })).toBe("Bisa hadir, 3 orang");
    expect(rsvpLine({ rsvp: "tidak", party: 3 })).toBe("Tidak bisa hadir");
  });
  it("points a real guest to their own page by token, on this site", () => {
    const visit = sampleVisits()[0];
    const guest = { ...visit.guests[0], token: "c".repeat(32) };
    const text = inviteMessage(visit, guest, "https://journey.test");
    expect(text).toContain(`https://journey.test/k/${"c".repeat(32)}`);
    expect(text).not.toContain("journey.example");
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
    expect(draftMissing(draft({ title: " ", guests: [{ name: "", phone: "" }] }))).toEqual(["nama kunjungan", "satu tamu"]);
    expect(draftMissing(draft({ guests: [{ name: "Andi", phone: "123" }] }))).toEqual(["nama dan nomor WhatsApp tamu"]);
  });
  it("makes a visit with the office as the place and the maker as PIC, dropping empty guest rows", () => {
    const visit = visitFromDraft(draft({ guests: [{ name: "Andi", phone: "0812 0000 0001" }, { name: "", phone: "" }] }), "Dita Contoh");
    expect(visit).toMatchObject({ place: "Kantor Werkudara", pic: "Dita Contoh", owner: "Dita Contoh" });
    expect(visit.guests).toEqual([{ id: "g1", name: "Andi", phone: "0812 0000 0001", state: "belum" }]);
  });
});

describe("by company", () => {
  it("asks for a company and a contact number, keeps the contact only for a company and the people for every guest", () => {
    expect(draftMissing(draft({ mode: "perusahaan", guests: [{ name: "", phone: "" }] }))).toEqual(["satu perusahaan"]);
    expect(draftMissing(draft({ mode: "perusahaan", guests: [{ name: "PT A", phone: "1", people: "8" }] }))).toEqual(["nama perusahaan dan nomor WhatsApp kontak"]);
    // GA prepares food and seats by it (12 Dec 2026): a company's head count is required.
    expect(draftMissing(draft({ mode: "perusahaan", guests: [{ name: "PT A", phone: "0812 0000 0001" }] }))).toEqual(["jumlah orang"]);
    expect(draftMissing(draft({ mode: "perusahaan", guests: [{ name: "PT A", phone: "0812 0000 0001", people: "8" }] }))).toEqual([]);
    expect(draftMissing(draft({ guests: [{ name: "Andi", phone: "0812 0000 0001" }] }))).toEqual([]);
    const company = visitFromDraft(draft({ mode: "perusahaan", guests: [{ name: "PT A", phone: "0812 0000 0001", contact: " Ibu Wulan ", people: "8" }] }), "Dita Contoh");
    expect(company.guests[0]).toMatchObject({ name: "PT A", contact: "Ibu Wulan", people: 8 });
    const person = visitFromDraft(draft({ guests: [{ name: "Andi", phone: "0812 0000 0001", contact: "x", people: "3" }] }), "Dita Contoh");
    // A guest's party size is kept for every mode since 12 Dec 2026; the contact stays a company's.
    expect(person.guests[0]).toMatchObject({ name: "Andi", people: 3 });
    expect(person.guests[0]).not.toHaveProperty("contact");
  });
  it("words the invitation for the company and asks the contact to pass it on", () => {
    const visit = sampleVisits()[1];
    const text = inviteMessage(visit, visit.guests[0]);
    expect(text).toContain("Halo Ibu Rina Contoh");
    expect(text).toContain("Dinas Pariwisata Contoh (6 orang)");
    expect(text).toContain("diteruskan");
  });
  it("reads the number of people only when it is a sensible one", () => {
    expect([parsePeople("8"), parsePeople(" 12 "), parsePeople(""), parsePeople("0"), parsePeople("abc"), parsePeople("999"), parsePeople("1000")]).toEqual([8, 12, undefined, undefined, undefined, 999, undefined]);
  });
});

describe("the mini site choice", () => {
  it("ends the invitation in the guest's own link: the guide, the full invitation, or none", () => {
    const [guide, full, none] = (["panduan", "lengkap", "tidak"] as const).map(minisite => visitFromDraft(draft({ minisite }), "Dita"));
    expect(inviteMessage(guide, guide.guests[0])).toContain("Panduan menuju kantor ada di sini: https://journey.example/your-visit");
    expect(inviteMessage(full, full.guests[0])).toContain("Undangan lengkap dan konfirmasi hadir ada di sini: https://journey.example/u/");
    const plain = inviteMessage(none, none.guests[0]);
    expect(plain).not.toContain("http");
    expect(plain).toContain("di Kantor Werkudara. Sampai bertemu!");
  });
  it("keeps the choice on the visit", () => {
    expect(visitFromDraft(draft({ minisite: "tidak" }), "Dita").minisite).toBe("tidak");
    expect(visitFromDraft(draft({ minisite: "lengkap" }), "Dita").minisite).toBe("lengkap");
    expect(sampleVisits().map(visit => visit.minisite)).toEqual(["lengkap", "lengkap", "panduan", "tidak"]);
  });
});

describe("the BEO", () => {
  it("is one complete BEO: the guests, the background, the food and the room", () => {
    const text = beoText(sampleVisits()[0]);
    expect(text).toContain("Bapak Andi Contoh, Direktur (0812 0000 0001)");
    expect(text).toContain("Hubungan                : Calon klien");
    expect(text).toContain("Riwayat kerja sama      : -");
    expect(text).toContain("Jumlah tamu             : 3");
    expect(text).toContain("Ruang                   : Limasan");
    expect(text).toContain("Makanan dan minuman     : Makan siang, lunch bersama karyawan");
    expect(text).toContain("Yang disukai            : Kopi hitam, tidak makan pedas");
  });
  it("names the meal through the options GA/HR keep, and a removed one by its built-in name (10 Dec 2026)", () => {
    const visit = { ...sampleVisits()[0], meal: "sore", mealNote: "" };
    expect(beoText(visit, [{ key: "tidak", name: "Tanpa makanan", description: "" }, { key: "sore", name: "Makan malam awal", description: "" }])).toContain("Makanan dan minuman     : Makan malam awal");
    expect(beoText(visit, [{ key: "tidak", name: "Tanpa makanan", description: "" }])).toContain("Makanan dan minuman     : Early dinner");
    expect(beoDocumentOf({ ...visit, meal: "tidak" }, "").tables[2].rows[0]).toEqual(["Makanan dan minuman", "-"]);
  });
  it("lists what the guests answered about food, and who has not answered", () => {
    const text = beoText(sampleVisits()[0]);
    expect(text).toContain("JAWABAN TAMU SOAL MAKANAN");
    expect(text).toContain("- Bapak Andi Contoh: Vegetarian; Alergi: udang");
    expect(text).toContain("- Belum menjawab: Ibu Sari Contoh, Bapak Budi Contoh");
    expect(beoText(sampleVisits()[3])).toContain("Tamu belum ditanya");
  });
  it("names the file after the visit", () => {
    expect(beoFileName(sampleVisits()[0])).toBe("beo-kunjungan-pt-maju-bersama.txt");
    expect(beoFileName(sampleVisits()[0], "pdf")).toBe("beo-kunjungan-pt-maju-bersama.pdf");
  });
  it("becomes the sheet the PDF is drawn from, with every part and a dash for what is empty", () => {
    const doc = beoDocumentOf(sampleVisits()[0], "08-12-2026 09.15 WIB");
    expect(doc).toMatchObject({ version: "internal", banner: "", title: "Kunjungan PT Maju Bersama", when: "10-12-2026, 10.00 - 11.30 WIB", place: "Kantor Werkudara" });
    expect(doc.numbers.map(item => [item.label, item.value])).toEqual([["Jumlah tamu", "3"], ["Konfirmasi hadir", "1"], ["Jawaban makanan", "1/3"]]);
    expect(doc.tables.map(table => table.title)).toEqual(["Tamu", "Latar kunjungan", "Selera dan kenyamanan", "Jawaban tamu soal makanan", "Ruang dan perlengkapan"]);
    const [guests, background, , food] = doc.tables;
    expect(guests.rows[0]).toEqual(["Bapak Andi Contoh", "Direktur", "0812 0000 0001", "Bisa hadir"]);
    expect(background.rows.find(row => row[0] === "Riwayat kerja sama")).toEqual(["Riwayat kerja sama", "-"]);
    expect(food.rows).toContainEqual(["Bapak Andi Contoh", "Vegetarian; Alergi: udang"]);
    expect(food.rows).toContainEqual(["Ibu Sari Contoh", "Belum menjawab"]);
    expect(beoDocumentOf(sampleVisits()[3], "x").tables[3].note).toContain("Tamu belum ditanya");
    for (const table of doc.tables) for (const row of table.rows) expect(row).toHaveLength(table.columns.length);
  });
});

describe("where the message to GA goes", () => {
  it("opens the group GA/HR set, without text (a group link cannot carry it), and lets the sender pick a group when none is set", () => {
    expect(isGaGroup("https://chat.whatsapp.com/AbCdEf1234567890")).toBe(true);
    expect(gaTarget("Halo", " https://chat.whatsapp.com/AbCdEf1234567890 ")).toEqual({ href: "https://chat.whatsapp.com/AbCdEf1234567890", prefilled: false });
    expect(gaTarget("Halo", "")).toEqual({ href: "https://wa.me/?text=Halo", prefilled: true });
  });
  it("does not take anything but a WhatsApp group link", () => {
    expect(isGaGroup("0812 0000 0099")).toBe(false);
    expect(isGaGroup("https://example.com/chat.whatsapp.com/AbCdEf1234567890")).toBe(false);
    expect(isGaGroup("http://chat.whatsapp.com/AbCdEf1234567890")).toBe(false);
    expect(gaTarget("Halo a&b", "https://wa.me/6281200000099").href).toBe("https://wa.me/?text=Halo%20a%26b");
  });
});

describe("the message to GA", () => {
  it("is short: what, when, who, the PIC, and where the detail is", () => {
    const visit = visitFromDraft(draft({ title: "Pembahasan Christmas Tree Lighting", date: "2026-12-08", time: "12:00", endTime: "13:00", pic: "Enggar", guests: [{ name: "Mba Anin", phone: "0812 0000 0001", position: "Manager" }] }), "Enggar");
    const text = gaMessage(visit);
    expect(text.split("\n")).toEqual([
      "Dear team GA, mohon dibantu hosting untuk Pembahasan Christmas Tree Lighting.", "",
      `${sayDay("2026-12-08")} · 12.00 - 13.00 · 1 tamu · Mba Anin`, "PIC: Enggar", "",
      `Cek detailnya di aplikasi Hosting: ${hostingLink(visit)}`,
    ]);
    expect(text.split("\n").length).toBeLessThanOrEqual(6);
  });
  it("does not carry the long request form any more: the detail is read in the app", () => {
    const text = gaMessage(sampleVisits()[0]);
    expect(text).not.toContain("Guest Profile");
    expect(text).not.toContain("Known Preferences");
    expect(text).toContain("Cek detailnya di aplikasi Hosting: https://journey.example/hosting/v1");
  });
  it("names two guests and counts the rest", () => {
    expect(gaMessage(sampleVisits()[0])).toContain("3 tamu · Bapak Andi Contoh dan Team");
  });
  it("counts the people of a company, not the one contact", () => {
    expect(gaMessage(sampleVisits()[1])).toContain("6 tamu · Dinas Pariwisata Contoh");
  });
  it("says there are no guests yet without a stray separator", () => {
    expect(gaMessage({ ...sampleVisits()[0], guests: [] })).toContain("· 0 tamu\n");
  });
});

describe("the lobby TV's times", () => {
  it("runs the welcome from 30 minutes before the visit to its end, the thanks for the hour after", () => {
    const times = tvTimes(sampleVisits()[0]);
    expect(times.sambutan).toEqual({ day: "Kam, 10 Des", range: "09.30 - 11.30" });
    expect(times["terima-kasih"]).toEqual({ day: "Kam, 10 Des", range: "11.30 - 12.30" });
    expect(times.estimated).toBe(false);
  });
  it("takes two hours when no end time is given, and says it is an estimate", () => {
    const times = tvTimes({ ...sampleVisits()[0], time: "10:00", endTime: "" });
    expect(times.sambutan.range).toBe("09.30 - 12.00");
    expect(times.estimated).toBe(true);
  });
  it("never runs past midnight or before it", () => {
    expect(tvTimes({ ...sampleVisits()[0], time: "00:10", endTime: "23:30" }).sambutan.range).toBe("00.00 - 23.30");
    expect(tvTimes({ ...sampleVisits()[0], time: "22:00", endTime: "23:30" })["terima-kasih"].range).toBe("23.30 - 23.59");
  });
  it("keeps the thank-you card for an hour unless set otherwise, and can leave it out", () => {
    const visit = sampleVisits()[0];
    expect(tvOf(visit)).toMatchObject({ thanksOn: true, thanksMin: 60 });
    expect(tvTimes({ ...visit, tv: { thanksMin: 30 } })["terima-kasih"].range).toBe("11.30 - 12.00");
    expect(tvTimes({ ...visit, tv: { thanksMin: 5 } })["terima-kasih"].range).toBe("11.30 - 11.35");
    // At most an hour (12 Dec 2026): a longer length stored before is cut to the hour.
    expect(tvTimes({ ...visit, tv: { thanksMin: 180 } })["terima-kasih"].range).toBe("11.30 - 12.30");
    expect(tvOf({ ...visit, tv: { thanksMin: 180 } }).thanksMin).toBe(60);
    expect(tvTimes({ ...visit, tv: { thanksOn: false } })["terima-kasih"].range).toBe("");
    // A length that makes no sense falls back to the hour.
    expect(tvOf({ ...visit, tv: { thanksMin: 0 } }).thanksMin).toBe(60);
    expect(tvOf({ ...visit, tv: { thanksMin: 9999 } }).thanksMin).toBe(60);
  });
  it("names a group of three or more after its lead, the first guest unless another is picked", () => {
    const visit = sampleVisits()[0];
    expect(visit.guests.length).toBeGreaterThanOrEqual(3);
    expect(tvOf(visit).name).toBe(`${visit.guests[0].name} dan Team`);
    const second = visit.guests[1];
    expect(tvOf({ ...visit, tv: { lead: second.id } })).toMatchObject({ name: `${second.name} dan Team`, thanksName: `${second.name} dan Team`, lead: second.id });
    expect(tvOf({ ...visit, guests: visit.guests.slice(0, 2) }).name).toBe(`${visit.guests[0].name} dan ${visit.guests[1].name}`);
  });
  it("gives the thank-you card its own name and company, filled from the welcome until changed", () => {
    const visit = sampleVisits()[0];
    const welcome = tvOf({ ...visit, tv: { name: "Royal Ambarrukmo", note: "Yogyakarta" } });
    expect(welcome).toMatchObject({ thanksName: "Royal Ambarrukmo", thanksNote: "Yogyakarta" });
    const own = tvOf({ ...visit, tv: { name: "Royal Ambarrukmo", thanksName: "Keluarga Besar\nRoyal Ambarrukmo", thanksNote: "Tim Sales" } });
    expect(own).toMatchObject({ name: "Royal Ambarrukmo", thanksName: "Keluarga Besar\nRoyal Ambarrukmo", thanksNote: "Tim Sales" });
  });
  it("says the date long and the length plainly", () => {
    expect(sayLongDate("2026-12-10")).toBe("10 Desember 2026");
    expect(sayThanksMin(30)).toBe("30 menit");
    expect(sayThanksMin(120)).toBe("2 jam");
  });
  it("keeps a photo of its own and none by default", () => {
    expect(tvOf(sampleVisits()[0]).photo).toBe("");
    expect(tvOf({ ...sampleVisits()[0], tv: { photo: "data:image/png;base64,AAA" } }).photo).toBe("data:image/png;base64,AAA");
  });
  it("reads a visit saved with the plain background as the photo one (12 Dec 2026: Polos is gone)", () => {
    expect(tvOf({ ...sampleVisits()[0], tv: { design: "polos" } }).design).toBe("foto");
    expect(tvOf({ ...sampleVisits()[0], tv: { design: "werkudara" } }).design).toBe("werkudara");
    expect(tvOf(sampleVisits()[0]).design).toBe("werkudara");
  });
});
