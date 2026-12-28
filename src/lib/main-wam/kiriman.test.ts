import { describe, expect, it } from "vitest";
import { WELCOME_TEXT, fillName, kirimanInputSchema, reachOf, serialLabel, specialStatus, welcomeTextOf, withoutName } from "./kiriman";

describe("Kiriman spesial", () => {
  it("numbers the invitation with three digits, or more when the total needs them", () => {
    expect(serialLabel(14, 60)).toBe("NO. 014 / 060");
    expect(serialLabel(3, 5)).toBe("NO. 003 / 005");
    expect(serialLabel(7, 1200)).toBe("NO. 0007 / 1200");
  });

  it("reads its status from when it went out or is scheduled", () => {
    expect(specialStatus({ sentAt: null, sendAt: null })).toBe("draf");
    expect(specialStatus({ sentAt: null, sendAt: "2027-01-07T08:00:00.000Z" })).toBe("terjadwal");
    expect(specialStatus({ sentAt: "2027-01-07T08:00:00.000Z", sendAt: null })).toBe("terkirim");
  });

  it("takes a save with its text, audience and times, and refuses an empty title or a too long body", () => {
    const base = { action: "simpan", kind: "undangan", title: "Undanganmu sudah tiba", body: "Buka amplopmu.", audience: "semua", sendAt: "2027-01-07T15:00:00+07:00", cardUntil: null };
    expect(kirimanInputSchema.safeParse(base).success).toBe(true);
    expect(kirimanInputSchema.safeParse({ ...base, title: " " }).success).toBe(false);
    expect(kirimanInputSchema.safeParse({ ...base, body: "x".repeat(201) }).success).toBe(false);
    expect(kirimanInputSchema.safeParse({ ...base, audience: "bod" }).success).toBe(false);
    expect(kirimanInputSchema.safeParse({ action: "kirim", kind: "wrapped" }).success).toBe(true);
    expect(kirimanInputSchema.safeParse({ action: "kirim", kind: "kuis" }).success).toBe(false);
  });

  it("says each person's name on their phone, and reads well without it in the bell", () => {
    expect(fillName("{nama}, selamat datang di kamarmu", "Rani")).toBe("Rani, selamat datang di kamarmu");
    expect(withoutName("{nama}, selamat datang di kamarmu")).toBe("Selamat datang di kamarmu");
    expect(withoutName("Selamat datang, {nama}!")).toBe("Selamat datang!");
    expect(withoutName("Halo {nama}, kartumu sudah tiba")).toBe("Halo kartumu sudah tiba");
    expect(withoutName("Kartumu sudah tiba")).toBe("Kartumu sudah tiba");
  });

  it("shows the approved wording for a part of the card that is not stored", () => {
    expect(welcomeTextOf({})).toEqual(WELCOME_TEXT);
    expect(welcomeTextOf(null)).toEqual(WELCOME_TEXT);
    expect(welcomeTextOf({ snack: "Ada buah.", wish: " " })).toEqual({ ...WELCOME_TEXT, snack: "Ada buah." });
  });

  it("the welcome card: refuses an empty sentence, and counts interns only when they receive it", () => {
    const base = { action: "simpan", kind: "kamar", title: "{nama}, selamat datang", body: "Buka.", audience: "semua", sendAt: null, cardUntil: null, interns: true };
    expect(kirimanInputSchema.safeParse({ ...base, card: WELCOME_TEXT }).success).toBe(true);
    expect(kirimanInputSchema.safeParse({ ...base, card: { ...WELCOME_TEXT, snack: " " } }).success).toBe(false);
    const data = { reach: { penguji: 5, semua: 60 }, internReach: { penguji: 1, semua: 10 } };
    expect([reachOf(data, "semua"), reachOf(data, "semua", true), reachOf(data, "penguji", true)]).toEqual([60, 70, 6]);
  });
});
