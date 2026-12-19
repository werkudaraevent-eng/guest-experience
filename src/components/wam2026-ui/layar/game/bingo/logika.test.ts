import { describe, expect, it } from "vitest";
import { garisJadi, garisYangDilengkapi, keDetik, keHms, papanTahap, ringkasPapan, ruteHasil, ruteKetuk, RUTE_BINGO, ubahStatus, ukuranNama } from "./logika";
import { LAYAR_BINGO } from "./registri";
import { cocokPola } from "../../tipe";

describe("papan Night Bingo per tahap desain", () => {
  it("angka tim cocok dengan frame: P03 375/0/3, P09 750/1/4, P12 750/1/4, P13 825/1/5", () => {
    expect(ringkasPapan(papanTahap("awal"))).toEqual({ poin: 375, garis: 0, sah: 3, total: 16 });
    expect(ringkasPapan(papanTahap("garis-baru"))).toEqual({ poin: 750, garis: 1, sah: 4, total: 16 });
    expect(ringkasPapan(papanTahap("ditinjau"))).toEqual({ poin: 750, garis: 1, sah: 4, total: 16 });
    expect(ringkasPapan(papanTahap("garis"))).toEqual({ poin: 750, garis: 1, sah: 4, total: 16 });
    expect(ringkasPapan(papanTahap("candid-sah"))).toEqual({ poin: 825, garis: 1, sah: 5, total: 16 });
  });

  it("garis Baris 1 jadi sesudah Street Food sah", () => {
    expect(garisJadi(papanTahap("awal"))).toEqual([]);
    expect(garisJadi(papanTahap("garis")).map((g) => g.nama)).toEqual(["Baris 1"]);
  });

  it("petunjuk: Street Food melengkapi Baris 1, kotak lain tidak", () => {
    const awal = papanTahap("awal");
    expect(garisYangDilengkapi(awal, "street-food").map((g) => g.nama)).toEqual(["Baris 1"]);
    expect(garisYangDilengkapi(awal, "maze-escape")).toEqual([]);
  });

  it("kotak diperiksa tidak dihitung sah", () => {
    expect(ringkasPapan(ubahStatus(papanTahap("awal"), "street-food", "diperiksa")).sah).toBe(3);
  });
});

describe("rute hasil verifikasi deterministik", () => {
  it("mengikuti contoh desain", () => {
    expect(ruteHasil("street-food")).toBe(RUTE_BINGO.garisPertama);
    expect(ruteHasil("candid-duo")).toBe(RUTE_BINGO.ditinjau);
    expect(ruteHasil("speed-gravity")).toBe(RUTE_BINGO.ditolak);
    expect(ruteHasil("maze-escape")).toBe("game/night-bingo/papan/hasil/maze-escape");
  });

  it("ketuk kotak: papan awal ke sheet misi atau hasil, papan garis ke Ditinjau dan Ulangi", () => {
    const awal = papanTahap("awal");
    expect(ruteKetuk("awal", awal.find((k) => k.misi === "street-food")!)).toBe(RUTE_BINGO.misi("street-food"));
    expect(ruteKetuk("awal", awal.find((k) => k.misi === "sharpshooter")!)).toBe(RUTE_BINGO.hasil("sharpshooter"));
    const garis = papanTahap("garis");
    expect(ruteKetuk("garis", garis.find((k) => k.misi === "candid-duo")!)).toBe(RUTE_BINGO.ditinjau);
    expect(ruteKetuk("garis", garis.find((k) => k.misi === "speed-gravity")!)).toBe(RUTE_BINGO.ditolak);
    expect(ruteKetuk("garis", garis.find((k) => k.misi === "maze-escape")!)).toBeNull();
  });
});

describe("waktu dan teks", () => {
  it("hitung mundur", () => {
    expect(keDetik("00:41:00")).toBe(2460);
    expect(keHms(2459)).toBe("00:40:59");
    expect(keHms(-3)).toBe("00:00:00");
  });
  it("ukuran nama kotak", () => {
    expect(ukuranNama("Street Food")).toBe(13);
    expect(ukuranNama("Speed & Gravity")).toBe(12);
  });
});

describe("registri", () => {
  it("13 frame peserta, pola tidak bertabrakan, contoh cocok dengan polanya sendiri saja", () => {
    expect(LAYAR_BINGO).toHaveLength(13);
    expect(new Set(LAYAR_BINGO.map((e) => e.frame)).size).toBe(13);
    for (const e of LAYAR_BINGO) {
      const jalur = (e.contoh ?? e.pola).split("/");
      const cocok = LAYAR_BINGO.filter((x) => cocokPola(x.pola, jalur));
      expect(cocok.map((x) => x.frame)).toEqual([e.frame]);
    }
  });
});
