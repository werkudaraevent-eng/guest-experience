import { describe, expect, it } from "vitest";
import { createVisitSchema, guestTokenSchema, patchVisitSchema, roomsQuerySchema, settingsSchema } from "./schemas";

const visit = { title: "Kunjungan A", date: "2026-12-10", time: "10:00", mode: "orang", minisite: "lengkap", guests: [{ name: "Andi", phone: "0812 0000 0001" }] };
const issues = (result: { success: boolean; error?: { issues: { message: string }[] } }) => result.error?.issues.map(issue => issue.message) ?? [];

describe("a new visit", () => {
  it("takes the event and at least one guest with a usable number", () => {
    expect(createVisitSchema.safeParse(visit).success).toBe(true);
    expect(issues(createVisitSchema.safeParse({ ...visit, guests: [] }))).toContain("Isi paling sedikit satu tamu.");
    expect(issues(createVisitSchema.safeParse({ ...visit, guests: [{ name: "Andi", phone: "123" }] }))).toContain("Nomor WhatsApp belum benar. Tulis seperti 0812 3456 7890.");
    expect(issues(createVisitSchema.safeParse({ ...visit, time: "25:00" }))).toContain("Jam tidak sesuai, tulis seperti 10:00.");
  });
  it("keeps to ten guests and a real date", () => {
    const many = Array.from({ length: 11 }, (_, i) => ({ name: `Tamu ${i}`, phone: "0812 0000 0001" }));
    expect(issues(createVisitSchema.safeParse({ ...visit, guests: many }))).toContain("Paling banyak 10 tamu dalam satu kunjungan.");
    expect(createVisitSchema.safeParse({ ...visit, date: "2026-13-40" }).success).toBe(false);
  });
  it("needs how many people come from each company (12 Dec 2026)", () => {
    const company = { ...visit, mode: "perusahaan", guests: [{ name: "PT A", phone: "0812 0000 0001" }] };
    expect(issues(createVisitSchema.safeParse(company))).toContain("Isi jumlah orang tiap perusahaan.");
    expect(createVisitSchema.safeParse({ ...company, guests: [{ ...company.guests[0], people: 6 }] }).success).toBe(true);
  });
});

describe("a change to a visit", () => {
  it("is one of the known kinds, and an unknown one is refused", () => {
    expect(patchVisitSchema.safeParse({ kind: "ga" }).success).toBe(true);
    expect(patchVisitSchema.safeParse({ kind: "hapus-semua" }).success).toBe(false);
  });
  it("keeps the lobby TV photo an address, never the picture itself", () => {
    expect(patchVisitSchema.safeParse({ kind: "tv", tv: { photo: "data:image/png;base64,AAAA" } }).success).toBe(false);
    expect(patchVisitSchema.safeParse({ kind: "tv", tv: { photo: "https://cdn.example/foto.webp", design: "foto" } }).success).toBe(true);
  });
  it("keeps the thank-you card on the TV from 5 minutes to an hour (12 Dec 2026)", () => {
    expect(patchVisitSchema.safeParse({ kind: "tv", tv: { thanksMin: 60 } }).success).toBe(true);
    expect(patchVisitSchema.safeParse({ kind: "tv", tv: { thanksMin: 5 } }).success).toBe(true);
    expect(issues(patchVisitSchema.safeParse({ kind: "tv", tv: { thanksMin: 120 } }))).toContain("Lama paling lama 1 jam.");
    expect(issues(patchVisitSchema.safeParse({ kind: "tv", tv: { thanksMin: 4 } }))).toContain("Lama paling sedikit 5 menit.");
  });
  it("drops a detail key it does not know", () => {
    const parsed = patchVisitSchema.parse({ kind: "details", details: { agenda: "Rencana", admin: "x" } });
    expect(parsed).toEqual({ kind: "details", details: { agenda: "Rencana" } });
  });
  it("needs a guest id that is an id", () => {
    expect(patchVisitSchema.safeParse({ kind: "guest-sent", guestId: "g1" }).success).toBe(false);
  });
});

describe("the settings", () => {
  it("take only a WhatsApp group link or nothing", () => {
    const base = { relations: ["Klien"], venues: ["Limasan"] };
    expect(settingsSchema.safeParse({ ...base, gaGroup: "" }).success).toBe(true);
    expect(settingsSchema.safeParse({ ...base, gaGroup: "https://chat.whatsapp.com/AbCdEf1234567890" }).success).toBe(true);
    expect(settingsSchema.safeParse({ ...base, gaGroup: "https://evil.example/x" }).success).toBe(false);
  });
});

describe("the meal options and the rooms of the plan (10 Dec 2026)", () => {
  const base = { gaGroup: "", relations: ["Klien"], venues: ["Limasan"] };
  it("are optional, so an app opened before the change still saves the rest", () => {
    const parsed = settingsSchema.parse(base);
    expect(parsed.meals).toBeUndefined();
    expect(parsed.venueRooms).toBeUndefined();
  });
  it("keep no meal, give a new option its key, and refuse a list without no meal", () => {
    const parsed = settingsSchema.parse({ ...base, meals: [{ key: "tidak", name: "Tanpa makanan" }, { name: "Nasi kotak", description: "Untuk rapat panjang" }] });
    expect(parsed.meals).toEqual([{ key: "tidak", name: "Tanpa makanan", description: "" }, { key: "nasi-kotak", name: "Nasi kotak", description: "Untuk rapat panjang" }]);
    expect(issues(settingsSchema.safeParse({ ...base, meals: [{ key: "kopi", name: "Coffee break" }] }))).toContain("Pilihan Tanpa makanan tidak bisa dihapus.");
    expect(settingsSchema.safeParse({ ...base, meals: [{ key: "tidak", name: "" }] }).success).toBe(false);
    expect(settingsSchema.safeParse({ ...base, meals: [{ key: "Tidak!", name: "x" }] }).success).toBe(false);
  });
  it("take rooms by their id, each once", () => {
    const id = "6f1c2d3e-4b5a-4c7d-8e9f-0a1b2c3d4e5f";
    expect(settingsSchema.parse({ ...base, venueRooms: [id, id] }).venueRooms).toEqual([id]);
    expect(settingsSchema.safeParse({ ...base, venueRooms: ["Limasan"] }).success).toBe(false);
  });
  it("let a visit keep any key in the database's shape; the server checks it is still offered", () => {
    expect(patchVisitSchema.safeParse({ kind: "extras", meal: "sore" }).success).toBe(true);
    expect(patchVisitSchema.safeParse({ kind: "extras", meal: "Makan Siang" }).success).toBe(false);
  });
});

describe("the rooms query", () => {
  it("takes a date and a start together, or neither", () => {
    expect(roomsQuerySchema.parse({ end: "" })).toEqual({ end: "" });
    expect(roomsQuerySchema.parse({ date: "2026-12-10", time: "10:00", end: "" })).toEqual({ date: "2026-12-10", time: "10:00", end: "" });
    expect(roomsQuerySchema.safeParse({ date: "2026-12-10" }).success).toBe(false);
    expect(roomsQuerySchema.safeParse({ date: "2026-12-10", time: "25:00" }).success).toBe(false);
  });
});

describe("a guest's own address", () => {
  it("knows a token only when it is 32 lower-case hex", () => {
    expect(guestTokenSchema.safeParse("a".repeat(32)).success).toBe(true);
    for (const code of ["maju1012-k7q2mx", "andi0501-23456a"]) expect(guestTokenSchema.safeParse(code).success).toBe(true);
    for (const bad of ["maju1012-k7q2m", "maju1012-k7q2mxx", "maju1012-k7q2m0", "maju1012-K7Q2MX", "m1012-k7q2mx", "maju10-k7q2mx", "maju1012k7q2mx"]) expect(guestTokenSchema.safeParse(bad).success).toBe(false);
    for (const bad of ["", "abc", "A".repeat(32), "g".repeat(32), "a".repeat(33), "../../etc"]) expect(guestTokenSchema.safeParse(bad).success).toBe(false);
  });
});
