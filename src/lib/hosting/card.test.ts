import { describe, expect, it } from "vitest";
import { BIRTHDAY_LAYOUTS, BIRTHDAY_SLOTS, boardCardCopy, CARD_LAYOUTS, CARD_SLOTS, cardCopy, companyScale, cardLayout, cardTheme, messageScale, photoCount, titleScale } from "./card";
import { focalPoint } from "./photo-fit";
import { tvOf, type Visit } from "./visit";

describe("signage cards", () => {
  it("has as many slots as the layout says, inside the 1920 x 1080 canvas, in both themes", () => {
    const count = { tunggal: 1, tengah: 1, kolase2: 2, kolase3: 3, kolase4: 4 };
    for (const theme of ["casual", "corporate"] as const) {
      for (const layout of CARD_LAYOUTS) {
        const slots = CARD_SLOTS[theme][layout];
        expect(slots).toHaveLength(count[layout]);
        expect(photoCount(layout)).toBe(count[layout]);
        for (const slot of slots) expect(slot.x + slot.w <= 1920 && slot.y + slot.h <= 1080 && slot.x >= 0 && slot.y >= 0).toBe(true);
      }
    }
    for (const layout of BIRTHDAY_LAYOUTS) expect(BIRTHDAY_SLOTS[layout].w).toBeGreaterThan(0);
  });
  it("falls back to the classic card and the single photo for anything unknown", () => {
    expect(cardTheme("casual")).toBe("casual");
    expect(cardTheme("neon")).toBe("klasik");
    expect(cardLayout("kolase3")).toBe("kolase3");
    expect(cardLayout(undefined)).toBe("tunggal");
  });
  it("sets long names and messages smaller, never cut", () => {
    expect(titleScale("PT Maju")).toBe(1);
    expect(titleScale("x".repeat(40))).toBeLessThan(1);
    expect(titleScale("x".repeat(60))).toBeLessThan(titleScale("x".repeat(40)));
    expect(messageScale("Singkat")).toBe(1);
    expect(messageScale("x".repeat(240))).toBeLessThan(1);
  });
  it("words the welcome and the thanks: the name, then the company, then the message; the welcome without hours", () => {
    expect(cardCopy("sambutan", { name: "Bapak Andi", company: " PT Maju ", message: "", date: "09.00 WIB" })).toEqual({ eyebrow: "Welcome", title: "Bapak Andi", company: "PT Maju", message: "Selamat datang di Werkudara.", sub: "Office Visit · Werkudara Group", date: "" });
    expect(cardCopy("terima-kasih", { name: "PT Maju", company: "", message: "Terima kasih.", date: "9 Desember 2026" })).toMatchObject({ eyebrow: "Thank You", company: "", message: "Terima kasih.", date: "9 Desember 2026" });
  });
  it("reads a board welcome: the welcome's note is the company, the thanks keeps its company apart from its message", () => {
    expect(boardCardCopy({ name: "Bapak Andi", note: "PT Maju" })).toMatchObject({ title: "Bapak Andi", company: "PT Maju", message: "Selamat datang di Werkudara.", date: "" });
    expect(boardCardCopy({ name: "Bapak Andi", note: "Sampai jumpa.", company: "PT Maju", thanks: true, date: "10 Desember 2026" })).toMatchObject({ company: "PT Maju", message: "Sampai jumpa.", date: "10 Desember 2026" });
  });
  it("sets a long company smaller, never cut", () => {
    expect(companyScale("PT Maju")).toBe(1);
    expect(companyScale("x".repeat(50))).toBeLessThan(1);
    expect(companyScale("x".repeat(80))).toBeLessThan(companyScale("x".repeat(50)));
  });
  it("starts every visit on the classic card with no photos", () => {
    const visit = { mode: "perusahaan", company: "", guests: [{ name: "PT Maju" }], title: "" } as unknown as Visit;
    expect(tvOf(visit)).toMatchObject({ theme: "klasik", layout: "tunggal", photos: [] });
    expect(tvOf({ ...visit, tv: { theme: "corporate", layout: "kolase2", photos: [{ src: "/a.jpg", x: 40, y: 30 }] } })).toMatchObject({ theme: "corporate", layout: "kolase2", photos: [{ src: "/a.jpg", x: 40, y: 30 }] });
  });
});

describe("focalPoint", () => {
  const image = (width: number, height: number, paint: (x: number, y: number) => [number, number, number]) => {
    const data = new Uint8ClampedArray(width * height * 4);
    for (let y = 0; y < height; y += 1) for (let x = 0; x < width; x += 1) { const [r, g, b] = paint(x, y); data.set([r, g, b, 255], (y * width + x) * 4); }
    return data;
  };
  it("stays in the middle of a flat image", () => {
    expect(focalPoint(image(40, 30, () => [120, 120, 120]), 40, 30)).toEqual({ x: 50, y: 50 });
  });
  it("moves toward a detailed patch off to one side, but never to the very edge", () => {
    const data = image(60, 40, (x, y) => x >= 6 && x < 20 && y >= 20 && y < 34 && (x + y) % 2 === 0 ? [255, 255, 255] : [20, 20, 20]);
    const point = focalPoint(data, 60, 40);
    expect(point.x).toBeLessThan(40);
    expect(point.y).toBeGreaterThan(50);
    expect(point.x).toBeGreaterThanOrEqual(12);
    expect(point.y).toBeLessThanOrEqual(88);
  });
  it("keeps to the middle for images too small to read", () => {
    expect(focalPoint(new Uint8ClampedArray(8), 2, 1)).toEqual({ x: 50, y: 50 });
  });
});
