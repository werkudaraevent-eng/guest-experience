import { describe, expect, it } from "vitest";
import { KUIS_KAMU, KUIS_SOAL_CONTOH } from "../../../data/game-kuis";
import { SISA_AWAL_MS, angka, bacaKunci, detikTersisa, hasilSoal, isiBilah, nilaiSaatIni, teksTerkunci, tulisKunci } from "./logika";

describe("logika Kuis live", () => {
  it("nilai turun dari 440 (14 detik lagi) sampai 300", () => {
    expect(nilaiSaatIni(SISA_AWAL_MS)).toBe(440);
    expect(nilaiSaatIni(13_700)).toBe(437);
    expect(nilaiSaatIni(0)).toBe(300);
    expect(nilaiSaatIni(-500)).toBe(300);
    expect(detikTersisa(SISA_AWAL_MS)).toBe(14);
    expect(detikTersisa(13_100)).toBe(14);
    expect(detikTersisa(0)).toBe(0);
    expect(Math.round(isiBilah(SISA_AWAL_MS) * 358)).toBe(215);
    expect(isiBilah(0)).toBe(0);
  });

  it("angka memakai titik ribuan", () => {
    expect(angka(17320)).toBe("17.320");
    expect(angka(437)).toBe("437");
    expect(angka(53260)).toBe("53.260");
  });

  it("kunci rute pulang-pergi, rute tidak sah memberi contoh desain", () => {
    expect(tulisKunci({ huruf: "B", nilai: 412 })).toBe("b-412");
    expect(bacaKunci("b-412")).toEqual({ huruf: "B", nilai: 412 });
    expect(bacaKunci("kosong")).toBeNull();
    expect(bacaKunci("x")).toEqual({ huruf: "A", nilai: 437 });
    expect(bacaKunci("a-999")).toEqual({ huruf: "A", nilai: 437 });
    expect(teksTerkunci({ huruf: "A", nilai: 437 })).toBe(KUIS_SOAL_CONTOH.teksTerkunci);
  });

  it("hasil soal: jawaban contoh sama persis dengan desain", () => {
    const h = hasilSoal({ huruf: "A", nilai: 437 });
    const c = KUIS_KAMU.hasilSoal7;
    expect(h).toEqual({ benar: true, judul: c.benar, poin: c.poin, skormu: c.skormu, skorTim: c.skorTim, tambahTim: c.tambahTim });
  });

  it("salah dan tidak menjawab bernilai 0", () => {
    expect(hasilSoal({ huruf: "B", nilai: 420 })).toMatchObject({ benar: false, judul: "Salah", poin: 0, skormu: 1960 });
    expect(hasilSoal(null)).toMatchObject({ benar: false, judul: "Tidak menjawab", poin: 0, skormu: 1960, tambahTim: 2973 });
  });
});
