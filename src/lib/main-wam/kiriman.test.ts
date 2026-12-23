import { describe, expect, it } from "vitest";
import { kirimanInputSchema, serialLabel, specialStatus } from "./kiriman";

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
});
