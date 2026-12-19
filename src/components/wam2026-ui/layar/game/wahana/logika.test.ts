import { describe, expect, it } from "vitest";
import {
  ambilSlot,
  bisaAmbil,
  hasilBerikut,
  hitungSkor,
  keadaanAwal,
  kuotaSaya,
  lepasSlot,
  pastikanSesudahFlyingTornado,
  sisaKirimUlang,
  slotSaya,
  statusWahana,
  terapkanHasil,
} from "./logika";

describe("logika wahana", () => {
  it("keadaan awal sama dengan desain P03: 413 pt, 17 wahana, rata-rata 338", () => {
    const k = keadaanAwal();
    const s = hitungSkor(k);
    expect(s.total).toBe(3380);
    expect(s.rataRata).toBe(338);
    expect(s.skorTim).toBe(413);
    expect(s.wahanaSah).toBe(17);
    expect(s.bonusJelajahTercapai).toBe(true);
    expect(s.belumDua).toEqual(["dimas", "raka", "nadia", "fajar", "hendra"]);
    expect(s.anggota.map((a) => a.wahana)).toEqual([3, 3, 1, 3, 2, 1, 1, 2, 1, 0]);
    expect(slotSaya(k)).toBe("flying-tornado");
    expect(kuotaSaya(k)).toBe(1);
  });

  it("sisa slot tim sama dengan sheet P04a dan P04c", () => {
    const k = keadaanAwal();
    expect(statusWahana(k, "froggy").sisa).toBe(2);
    expect(statusWahana(k, "gold-mining-coaster").sisa).toBe(1);
    expect(statusWahana(k, "froggy").pemegangLain).toBe("nadia");
  });

  it("kiriman Flying Tornado: pertama ditolak (4 dari 5), kedua sah dan skor 413 ke 443", () => {
    let k = keadaanAwal();
    expect(hasilBerikut(k, "flying-tornado")).toBe("ditolak");
    k = terapkanHasil(k, "flying-tornado", "ditolak");
    expect(sisaKirimUlang(k, "flying-tornado")).toBe(4);
    expect(slotSaya(k)).toBe("flying-tornado");
    expect(hasilBerikut(k, "flying-tornado")).toBe("sah");
    k = terapkanHasil(k, "flying-tornado", "sah");
    const s = hitungSkor(k);
    expect(s.skorTim).toBe(443);
    expect(s.wahanaSah).toBe(18);
    expect(s.rataRata).toBe(368);
    expect(s.belumDua).toHaveLength(4);
    expect(k.hasilTerakhir).toMatchObject({ jenis: "sah", idOrang: "dimas", poin: 300, skorSebelum: 413, skorSesudah: 443 });
    expect(slotSaya(k)).toBeUndefined();
    // dipanggil ulang tidak menghitung dua kali
    expect(hitungSkor(terapkanHasil(k, "flying-tornado", "sah")).skorTim).toBe(443);
  });

  it("foto untuk teman masuk tinjauan panitia", () => {
    const k = keadaanAwal();
    expect(hasilBerikut(k, "froggy")).toBe("ditinjau");
    const b = terapkanHasil(k, "froggy", "ditinjau");
    expect(b.ditinjau).toEqual(["froggy"]);
    expect(hitungSkor(b).skorTim).toBe(413);
  });

  it("ambil slot hanya bila tidak memegang slot lain; sesudah P04a kuota 2 dari 3", () => {
    let k = keadaanAwal();
    expect(bisaAmbil(k, "gold-mining-coaster")).toBe(false);
    k = pastikanSesudahFlyingTornado(k);
    expect(kuotaSaya(k)).toBe(2);
    expect(bisaAmbil(k, "gold-mining-coaster")).toBe(true);
    k = ambilSlot(k, "gold-mining-coaster");
    expect(slotSaya(k)).toBe("gold-mining-coaster");
    expect(statusWahana(k, "gold-mining-coaster").sisa).toBe(0);
    k = lepasSlot(k, "gold-mining-coaster");
    expect(slotSaya(k)).toBeUndefined();
  });
});
