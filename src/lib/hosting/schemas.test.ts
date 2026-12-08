import { describe, expect, it } from "vitest";
import { createVisitSchema, guestAnswerSchema, guestTokenSchema, patchVisitSchema, settingsSchema } from "./schemas";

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

describe("what a guest sends from their own page", () => {
  it("knows a token only when it is 32 lower-case hex", () => {
    expect(guestTokenSchema.safeParse("a".repeat(32)).success).toBe(true);
    for (const bad of ["", "abc", "A".repeat(32), "g".repeat(32), "a".repeat(33), "../../etc"]) expect(guestTokenSchema.safeParse(bad).success).toBe(false);
  });
  it("takes open, a reply, and a food answer, and nothing else", () => {
    expect(guestAnswerSchema.safeParse({ kind: "open" }).success).toBe(true);
    expect(guestAnswerSchema.safeParse({ kind: "rsvp", answer: "ya" }).success).toBe(true);
    expect(guestAnswerSchema.safeParse({ kind: "rsvp", answer: "mungkin" }).success).toBe(false);
    expect(guestAnswerSchema.safeParse({ kind: "state", state: "hadir" }).success).toBe(false);
  });
  it("asks what the allergy is, drops what was not picked, and keeps a short empty answer", () => {
    expect(issues(guestAnswerSchema.safeParse({ kind: "food", food: { needs: ["allergy"] } }))).toContain("Tulis alergi apa.");
    expect(issues(guestAnswerSchema.safeParse({ kind: "food", food: { needs: ["other"] } }))).toContain("Tulis makanan apa.");
    const parsed = guestAnswerSchema.parse({ kind: "food", food: { needs: ["vegetarian", "vegetarian"], allergy: "udang", other: "x" } });
    expect(parsed).toEqual({ kind: "food", food: { needs: ["vegetarian"] } });
    expect(guestAnswerSchema.parse({ kind: "food", food: { needs: [] } })).toEqual({ kind: "food", food: { needs: [] } });
  });
});
