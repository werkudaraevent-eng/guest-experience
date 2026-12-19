import { describe, expect, it } from "vitest";
import { KARAOKE_URUTAN } from "../../../data";
import { barisUrutan, batasiNilai, persenSuara, rataRata, semuaTerisi } from "./penilaian";

const ID = ["vokal", "aksi", "kekompakan"];

describe("penilaian slider", () => {
  it("rata-rata muncul hanya bila semua kriteria terisi", () => {
    expect(rataRata({ vokal: 82, aksi: null, kekompakan: 85 }, ID)).toBeNull();
    expect(semuaTerisi({ vokal: 82, aksi: 88, kekompakan: 85 }, ID)).toBe(true);
    expect(rataRata({ vokal: 82, aksi: 88, kekompakan: 85 }, ID)).toBe(85);
    expect(rataRata({ a: 82, b: 88 }, ["a", "b"])).toBe(85);
  });

  it("nilai dibatasi 0 sampai 100", () => {
    expect(batasiNilai(-4)).toBe(0);
    expect(batasiNilai(100.6)).toBe(100);
    expect(batasiNilai(84.4)).toBe(84);
  });

  it("persen bilah suara masuk", () => {
    expect(persenSuara(42, 50)).toBe(84);
    expect(persenSuara(39, 60)).toBe(65);
    expect(persenSuara(1, 0)).toBe(0);
  });
});

describe("urutan tampil", () => {
  it("P03: Paralayang sedang dinilai, Coban Rondo kelompokmu, Kayutangan menunggu", () => {
    const b = barisUrutan(KARAOKE_URUTAN, { dinilaiKe: 4, kelompokmu: "coban-rondo", suaraSekarang: 42, ditutup: false });
    expect(b.map((x) => x.status)).toEqual([
      "Selesai · kamu sudah menilai · 46 dari 50 suara",
      "Selesai · kamu sudah menilai · 44 dari 51 suara",
      "Selesai · kamu sudah menilai · 47 dari 50 suara",
      "Sedang dinilai · kamu sudah menilai · 42 dari 50 suara",
      "Kelompokmu · tampil berikutnya",
      "Menunggu giliran",
    ]);
  });

  it("P03b: vote ditutup, Paralayang selesai 48 dari 50", () => {
    const b = barisUrutan(KARAOKE_URUTAN, { dinilaiKe: 4, kelompokmu: "coban-rondo", suaraSekarang: 48, ditutup: true });
    expect(b[3].status).toBe("Selesai · kamu sudah menilai · 48 dari 50 suara");
    expect(b[4].status).toBe("Kelompokmu · bersiap tampil");
  });
});
