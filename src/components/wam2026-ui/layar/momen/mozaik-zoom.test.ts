import { describe, expect, it } from "vitest";
import { FOTOKU_DI_MOZAIK } from "../../data/momen";
import { TAMPILAN_AWAL, batasi, cubit, fotoKotak, kotakDiTitik, kotakTerisi, zoomDi } from "./mozaik-zoom";

describe("zoom Mozaik", () => {
  it("skala dibatasi 1 sampai 4 dan gambar selalu menutup bingkai", () => {
    expect(batasi({ s: 0.5, x: 20, y: 20 }, 300, 300)).toEqual({ s: 1, x: 0, y: 0 });
    expect(batasi({ s: 9, x: -5000, y: 10 }, 300, 300)).toEqual({ s: 4, x: -900, y: 0 });
  });

  it("zoom di satu titik menahan titik itu di tempat", () => {
    const t = zoomDi(TAMPILAN_AWAL, 2, { x: 150, y: 150 }, 300, 300);
    expect(t).toEqual({ s: 2, x: -150, y: -150 });
    expect(zoomDi(t, 1, { x: 150, y: 150 }, 300, 300)).toEqual({ s: 1, x: 0, y: 0 });
  });

  it("cubit dua jari: jarak dua kali lipat berarti skala dua kali lipat", () => {
    const t = cubit({ t: TAMPILAN_AWAL, jarak: 50, tengah: { x: 100, y: 100 } }, 100, { x: 100, y: 100 }, 300, 300);
    expect(t).toEqual({ s: 2, x: -100, y: -100 });
  });

  it("ketukan dipetakan ke kotak kisi 30 x 40, juga saat diperbesar", () => {
    expect(kotakDiTitik({ x: 0, y: 0 }, TAMPILAN_AWAL, 300, 400)).toEqual({ kolom: 0, baris: 0 });
    expect(kotakDiTitik({ x: 299, y: 399 }, TAMPILAN_AWAL, 300, 400)).toEqual({ kolom: 29, baris: 39 });
    expect(kotakDiTitik({ x: 0, y: 0 }, { s: 2, x: -150, y: -200 }, 300, 400)).toEqual({ kolom: 7, baris: 10 });
    expect(kotakDiTitik({ x: -1, y: 5 }, TAMPILAN_AWAL, 300, 400)).toBeNull();
  });

  it("kotak kosong di mozaik 842 foto tidak membuka foto; mozaik lengkap terisi semua", () => {
    expect(kotakTerisi(5, 3, false)).toBe(false);
    expect(kotakTerisi(9, 9, false)).toBe(true);
    expect(kotakTerisi(0, 12, false)).toBe(false);
    expect(kotakTerisi(5, 30, false)).toBe(true);
    expect(kotakTerisi(5, 3, true)).toBe(true);
  });

  it("kotak berpenanda fotoku membuka foto Rani bernomor itu; kotak lain membuka foto contoh tetap", () => {
    const f = FOTOKU_DI_MOZAIK[3];
    const k = fotoKotak(Math.floor(f.x * 30), Math.floor(f.y * 40));
    expect(k).toMatchObject({ foto: f.foto, fotoku: true });
    expect(fotoKotak(2, 30)).toEqual(fotoKotak(2, 30));
    expect(fotoKotak(2, 30).foto).toMatch(/^\/dev\/wam2026-ui\/.+\.jpg$/);
  });
});
