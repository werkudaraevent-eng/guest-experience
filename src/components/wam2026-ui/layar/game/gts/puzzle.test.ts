import { describe, expect, it } from "vitest";
import { GTS_ATURAN_TINGKAT, GTS_HASIL_RANI_SESI_1, GTS_SKOR_RANI_SESI_1, type TingkatGts } from "../../../data/game-gts";
import {
  buatSusunan, formatWaktu, jumlahPas, keDetik, kepingPas, poinTingkat, selesai, sisiGrid, tingkatBerikut,
  tingkatDariParam, totalSesi, tukar,
} from "./puzzle";

/** Selesaikan susunan dengan menukar tiap slot yang salah dengan slot tempat kepingnya berada. */
function selesaikan(awal: number[]): { susunan: number[]; langkah: number } {
  let s = awal;
  let langkah = 0;
  for (let slot = 0; slot < s.length; slot++) {
    if (kepingPas(s, slot)) continue;
    const dari = s.indexOf(slot);
    s = tukar(s, slot, dari);
    langkah++;
  }
  return { susunan: s, langkah };
}

describe("puzzle Guess the Spot", () => {
  it("lima ukuran dari GTS_ATURAN_TINGKAT: 4x4, 5x5, 6x6, 7x7, 8x8", () => {
    expect(GTS_ATURAN_TINGKAT.map((a) => sisiGrid(a.keping))).toEqual([4, 5, 6, 7, 8]);
  });

  it.each(GTS_ATURAN_TINGKAT.map((a) => [a.tingkat, a.keping] as const))("tingkat %s (%i keping): permutasi sah, tidak langsung selesai, bisa diselesaikan", (_t, keping) => {
    for (const semai of [1, 7, 42, 2026]) {
      const s = buatSusunan(keping, semai);
      expect(s.slice().sort((a, b) => a - b)).toEqual(Array.from({ length: keping }, (_, i) => i));
      expect(selesai(s)).toBe(false);
      expect(jumlahPas(s)).toBe(0);
      const { susunan, langkah } = selesaikan(s);
      expect(selesai(susunan)).toBe(true);
      expect(langkah).toBe(keping - 1);
    }
  });

  it("jumlah keping pas di awal bisa diatur (angka desain 9/16, 14/25, 20/36, 31/49, 40/64)", () => {
    const pas: [number, number][] = [[16, 9], [25, 14], [36, 20], [49, 31], [64, 40]];
    for (const [keping, p] of pas) {
      const s = buatSusunan(keping, keping, p);
      expect(jumlahPas(s)).toBe(p);
      expect(selesai(s)).toBe(false);
    }
    // Tidak pernah langsung selesai walau diminta semua pas.
    expect(jumlahPas(buatSusunan(16, 3, 16))).toBe(14);
  });

  it("semai sama memberi susunan sama", () => {
    expect(buatSusunan(25, 5, 14)).toEqual(buatSusunan(25, 5, 14));
    expect(buatSusunan(25, 5, 14)).not.toEqual(buatSusunan(25, 6, 14));
  });

  it("tukar menukar dua slot tanpa mengubah larik asal", () => {
    const awal = [1, 0, 2, 3];
    const baru = tukar(awal, 0, 1);
    expect(baru).toEqual([0, 1, 2, 3]);
    expect(awal).toEqual([1, 0, 2, 3]);
    expect(selesai(baru)).toBe(true);
    expect(tukar(awal, 2, 2)).toEqual(awal);
  });

  it("waktu MM:SS", () => {
    expect(keDetik("05:48")).toBe(348);
    expect(formatWaktu(52)).toBe("00:52");
    expect(formatWaktu(134)).toBe("02:14");
  });

  it("poin tingkat cocok dengan hasil Rani di desain (P07a, P07b, P07c, P08a)", () => {
    for (const h of GTS_HASIL_RANI_SESI_1) {
      const aturan = GTS_ATURAN_TINGKAT.find((a) => a.tingkat === h.tingkat)!;
      const p = poinTingkat(aturan, keDetik(h.waktu), h.benar);
      expect(p.susun).toBe(h.susun);
      expect(p.tebak).toBe(h.tebak);
    }
    const aturan1 = GTS_ATURAN_TINGKAT[0];
    expect(poinTingkat(aturan1, 52, true)).toEqual({ susun: 45, tebak: 50, total: 95, cepat: true });
    expect(poinTingkat(aturan1, 60, false)).toEqual({ susun: 45, tebak: 0, total: 45, cepat: true });
    expect(poinTingkat(aturan1, 61, false)).toEqual({ susun: 27, tebak: 0, total: 27, cepat: false });
  });

  it("total sesi 406 tanpa bonus, 456 dengan bonus +50", () => {
    const daftar = GTS_HASIL_RANI_SESI_1.map((h) => ({ tingkat: h.tingkat, total: h.susun + h.tebak }));
    expect(totalSesi(daftar.slice(0, 4))).toEqual({ tanpaBonus: GTS_SKOR_RANI_SESI_1.tanpaBonus, bonus: 0, total: 406 });
    expect(totalSesi(daftar)).toEqual({ tanpaBonus: 406, bonus: GTS_SKOR_RANI_SESI_1.bonus, total: GTS_SKOR_RANI_SESI_1.denganBonus });
  });

  it("urutan tingkat dan param rute", () => {
    const urut: (TingkatGts | null)[] = [1];
    while (urut[urut.length - 1] !== null) urut.push(tingkatBerikut(urut[urut.length - 1]!));
    expect(urut).toEqual([1, 2, 3, 4, "bonus", null]);
    expect(tingkatDariParam("bonus")).toBe("bonus");
    expect(tingkatDariParam("3")).toBe(3);
    expect(tingkatDariParam("5")).toBeNull();
  });
});
