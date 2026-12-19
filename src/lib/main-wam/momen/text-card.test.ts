import { describe, expect, it } from "vitest";
import { TEXT_CARD_FONTS, TEXT_CARD_PRESETS, textCardFont, textCardPreset, wrapTextLines } from "./text-card";

describe("text-card", () => {
  it("exposes 6 distinct WAM 2026 color presets with safe fallback", () => {
    expect(TEXT_CARD_PRESETS).toHaveLength(6);
    expect(new Set(TEXT_CARD_PRESETS.map(p => p.id)).size).toBe(6);
    expect(textCardPreset("malam").label).toBe("Malam");
    expect(textCardPreset("tidak-ada" as never).id).toBe(TEXT_CARD_PRESETS[0].id);
  });

  it("exposes 6 distinct quote font styles with safe fallback", () => {
    expect(TEXT_CARD_FONTS).toHaveLength(6);
    expect(new Set(TEXT_CARD_FONTS.map(f => f.id)).size).toBe(6);
    expect(textCardFont("puitis").italic).toBe(true);
    expect(textCardFont("tegas").uppercase).toBe(true);
    expect(textCardFont("tidak-ada" as never).id).toBe(TEXT_CARD_FONTS[0].id);
  });

  it("wraps long sentences cleanly and preserves manual newlines", () => {
    expect(wrapTextLines("")).toEqual([]);
    expect(wrapTextLines("Baris satu\nBaris dua", 24)).toEqual(["Baris satu", "Baris dua"]);
    const wrapped = wrapTextLines("Semangat hari kedua WAM 2026 di Kota Batu bersama semua tim", 18);
    expect(wrapped.length).toBeGreaterThan(2);
    for (const line of wrapped) {
      expect(line.length).toBeLessThanOrEqual(18);
    }
  });

  it("caps output at maxLines", () => {
    const many = Array.from({ length: 12 }, (_, i) => `Baris ${i + 1}`).join("\n");
    expect(wrapTextLines(many, 24, 5)).toHaveLength(5);
  });
});
