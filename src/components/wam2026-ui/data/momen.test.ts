import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import * as batu from "./batu";
import * as karbon from "./karbon";
import * as momen from "./momen";
import { SEMUA_ORANG } from "./orang";

const idOrang = new Set(SEMUA_ORANG.map((o) => o.id));
const folderPublik = join(__dirname, "../../../../public");

describe("data momen, karbon, batu", () => {
  it("mozaik 842 dari 1.200 foto, 60 peserta, 8 foto Rani", () => {
    expect(momen.MOZAIK.terkumpul).toBe(842);
    expect(momen.MOZAIK.target).toBe(1200);
    expect(momen.MOZAIK.pesertaIkut).toBe(60);
    expect(momen.MOZAIK.teksTerkumpul).toBe("842 dari 1.200 foto");
    expect(momen.FOTOKU_DI_MOZAIK).toHaveLength(momen.MOZAIK.fotoku);
  });

  it("reaksi foto Rani berjumlah 24 dan sheet komentar 12", () => {
    const pos = momen.cariPos("rani-kereta")!;
    expect(momen.totalReaksi(pos.reaksi)).toBe(24);
    expect(pos.jumlahKomentar).toBe(12);
    expect(momen.URUTAN_TIMELINE.every((id) => momen.cariPos(id))).toBe(true);
    expect(momen.URUTAN_INSTAN.every((id) => momen.cariPos(id))).toBe(true);
  });

  it("jejak karbon Rani 129 kg, rincian 100%", () => {
    expect(karbon.KARBON_RANI.totalKg).toBe(129);
    expect(karbon.RINCIAN_RANI.reduce((s, b) => s + b.persen, 0)).toBe(100);
    expect(Math.round(karbon.RINCIAN_RANI.reduce((s, b) => s + b.kg, 0))).toBe(130);
    expect(karbon.UBIN_RANI.map((u) => u.id)).toEqual(["perjalanan", "kamar", "makan", "botol", "laptop", "hp"]);
    expect(karbon.FAKTOR_EMISI).toHaveLength(13);
    expect(karbon.DASBOR_KARBON.perSumber.reduce((s, b) => s + b.persen, 0)).toBe(100);
  });

  it("peta: jumlah kategori menjumlah ke Semua", () => {
    const [semua, ...lain] = batu.KATEGORI_TEMPAT;
    expect(lain.reduce((s, k) => s + k.jumlah, 0)).toBe(semua.jumlah);
    expect(batu.cariKondisiBatu(2).suhuSekarang).toBe("21°C");
  });

  it("semua id orang yang dirujuk ada di orang.ts", () => {
    const ids: string[] = [
      ...momen.POS_MOMEN.flatMap((p) => [p.penulis, ...p.komentar.flatMap((k) => [k.penulis, ...(k.balasan ?? []).map((b) => b.penulis)])]),
      ...momen.REAKSI_ORANG.map((r) => r.orang),
      momen.PEMIRSA_KOMENTAR, momen.PEMILIK_FOTOKU, momen.DRAF_BALASAN.ke, momen.KOMENTAR_TERTUNDA.penulis,
      ...momen.EDITOR.tagDipilih, ...momen.EDITOR.tagDaftarAtas,
      karbon.KARBON_RANI.orang, karbon.KARBON_RANI.dicatatOleh, karbon.BERANGKAT_SENDIRI.orang, karbon.BERANGKAT_SENDIRI.dicatatOleh,
      ...karbon.ISIAN_PESERTA.map((i) => i.orang), ...karbon.REKAP_ISIAN.menungguKirim,
    ];
    expect(ids.filter((id) => !idOrang.has(id))).toEqual([]);
  });

  it("semua foto yang dirujuk ada di folder public", () => {
    const teks = JSON.stringify([momen, karbon, batu]);
    const foto = [...new Set(teks.match(/\/dev\/wam2026-ui\/[\w-]+\.jpg/g) ?? [])];
    expect(foto.length).toBeGreaterThan(30);
    expect(foto.filter((f) => !existsSync(join(folderPublik, f)))).toEqual([]);
  });

  it("tanpa em dash, en dash, tanda seru, elipsis", () => {
    const teks = JSON.stringify([momen, karbon, batu]);
    expect(teks).not.toMatch(/[\u2014\u2013!\u2026]|\.\.\./);
  });
});
