import { describe, expect, it } from "vitest";
import { boardCardCopy } from "@/lib/hosting/card";
import { liteThemedCardHtml } from "./tv-lite-card";

/* The signage card for old TVs says the same as the board's, in the same order (10 Dec 2026). */
describe("a signage card on an old TV", () => {
  const card = { theme: "corporate" as const, layout: "tunggal" as const, photos: [] };
  it("puts the name, then the company, then the message, with no hours", () => {
    const html = liteThemedCardHtml(card, boardCardCopy({ name: "Bapak Andi", note: "PT Maju" }));
    expect(html.indexOf("Bapak Andi")).toBeLessThan(html.indexOf("PT Maju"));
    expect(html.indexOf("PT Maju")).toBeLessThan(html.indexOf("Selamat datang di Werkudara."));
    expect(html).not.toContain("WIB");
  });
  it("keeps the date on the thanks, after its message", () => {
    const html = liteThemedCardHtml({ ...card, theme: "casual" }, boardCardCopy({ name: "Bapak Andi", note: "Sampai jumpa.", company: "PT Maju", thanks: true, date: "10 Desember 2026" }));
    expect(html.indexOf("PT Maju")).toBeLessThan(html.indexOf("Sampai jumpa."));
    expect(html.indexOf("Sampai jumpa.")).toBeLessThan(html.indexOf("10 Desember 2026"));
  });
});
