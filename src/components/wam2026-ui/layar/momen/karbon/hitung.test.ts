import { describe, expect, it } from "vitest";
import { KARBON_RANI, KARTU_BERANDA } from "../../../data/karbon";
import { ISIAN_AWAL, catatanKamar, catatanPerjalanan, hitungKarbon, kgPerjalanan, periksaIsian, teksKg, uraiIsian, type IsianKarbon } from "./hitung";

describe("hitung jejak karbon peserta", () => {
  it("isian awal sama dengan angka panitia di desain (129 kg dan empat bagian)", () => {
    const h = hitungKarbon(ISIAN_AWAL);
    expect(Math.round(h.total)).toBe(KARBON_RANI.totalKg);
    expect([teksKg(h.perjalanan), teksKg(h.kamar), teksKg(h.makan), teksKg(h.perangkat)]).toEqual(KARTU_BERANDA.map((b) => b.teksKg));
  });

  it("motor dihitung per kendaraan: 90 km pulang-pergi jadi 20 kg", () => {
    const motor: IsianKarbon = { ...ISIAN_AWAL, berangkat: { moda: "motor", km: 90 } };
    expect(teksKg(hitungKarbon(motor).perjalanan)).toBe("20 kg");
    expect(catatanPerjalanan(motor)).toBe("Motor 90 km sekali jalan, pulang-pergi");
  });

  it("pulang berbeda dan kamar sendiri", () => {
    const i: IsianKarbon = { ...ISIAN_AWAL, pulangSama: false, pulang: { moda: "mobil", km: 100 }, penghuni: 1 };
    expect(kgPerjalanan(i.pulang)).toBeCloseTo(21.007, 3);
    expect(catatanPerjalanan(i)).toBe("Berangkat Kereta rombongan, pulang Mobil 100 km");
    expect(catatanKamar(i)).toBe("3 malam, kamar sendiri");
    expect(Math.round(hitungKarbon(i).total)).toBe(239);
  });

  it("teks kg memakai koma desimal di bawah 10 kg", () => {
    expect(teksKg(0.7)).toBe("0,7 kg");
    expect(teksKg(5.904)).toBe("5,9 kg");
    expect(teksKg(94.05)).toBe("94 kg");
  });

  it("periksa isian: jarak 1 sampai 2000 km, porsi 0 sampai 30", () => {
    expect(periksaIsian(ISIAN_AWAL)).toEqual({});
    expect(periksaIsian({ ...ISIAN_AWAL, berangkat: { moda: "mobil", km: Number.NaN } }).kmBerangkat).toBe("Isi 1 sampai 2000 km.");
    expect(periksaIsian({ ...ISIAN_AWAL, pulangSama: false, pulang: { moda: "kereta", km: 3000 } }).kmPulang).toBeDefined();
    expect(periksaIsian({ ...ISIAN_AWAL, pulangSama: true, pulang: { moda: "kereta", km: 3000 } }).kmPulang).toBeUndefined();
    expect(periksaIsian({ ...ISIAN_AWAL, porsi: 31 }).porsi).toBe("Isi 0 sampai 30 porsi.");
    expect(periksaIsian({ ...ISIAN_AWAL, porsi: 2.5 }).porsi).toBeDefined();
  });

  it("urai isian tersimpan menolak data rusak", () => {
    expect(uraiIsian(null)).toBeNull();
    expect(uraiIsian("bukan json")).toBeNull();
    expect(uraiIsian(JSON.stringify({ ...ISIAN_AWAL, penghuni: 4 }))).toBeNull();
    expect(uraiIsian(JSON.stringify({ ...ISIAN_AWAL, berangkat: { moda: "pesawat", km: 1 } }))).toBeNull();
    expect(uraiIsian(JSON.stringify(ISIAN_AWAL))).toEqual(ISIAN_AWAL);
  });
});
