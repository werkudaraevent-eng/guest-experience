import { describe, expect, it } from "vitest";
import { dayCode, GUEST_CODE, makeGuestCode, nameStem, randomCode } from "./code";

describe("a guest's short address", () => {
  it("reads as the first meaningful word of the name", () => {
    expect(nameStem("PT Maju Bersama")).toBe("maju");
    expect(nameStem("Bapak Andi Contoh")).toBe("andi");
    expect(nameStem("Ibu Dr. Siti Nurhaliza")).toBe("siti");
    expect(nameStem("Universitas Gadjah Mada")).toBe("univer");
    expect(nameStem("Édouard")).toBe("edouar");
    expect(nameStem("日本")).toBe("tamu");
    expect(nameStem("")).toBe("tamu");
  });
  it("puts the day before the month", () => {
    expect(dayCode("2026-12-10")).toBe("1012");
    expect(dayCode("2027-01-05")).toBe("0501");
    expect(dayCode("nonsense")).toBe("0000");
  });
  it("ends in six characters without the ones that are mistaken for others", () => {
    for (let i = 0; i < 200; i++) expect(randomCode()).toMatch(/^[a-hj-km-np-z2-9]{6}$/);
  });
  it("is made of the name, the day and the random part, and matches its own pattern", () => {
    const code = makeGuestCode("PT Maju Bersama", "2026-12-10", () => "k7q2mx");
    expect(code).toBe("maju1012-k7q2mx");
    expect(GUEST_CODE.test(code)).toBe(true);
    expect(GUEST_CODE.test(makeGuestCode("日本", "2026-12-10"))).toBe(true);
  });
  it("does not repeat: the random part alone separates two guests of the same name and day", () => {
    const seen = new Set(Array.from({ length: 500 }, () => makeGuestCode("Andi", "2026-12-10")));
    expect(seen.size).toBe(500);
  });
});
