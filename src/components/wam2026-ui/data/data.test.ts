import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { HARI, SESI, sesiHari } from "./agenda";
import { cariKondisiBatu } from "./batu";
import { RINCIAN_WLM_RANI } from "./klasemen";
import { nomorHari, progresSesi, sesiBerikutnya, sesiSekarang, sorotanBeranda, statusSesi } from "./keadaan";
import { MOZAIK } from "./momen";
import { BOD, FOTOGRAFER, INTERN, KELOMPOK, PESERTA, SEMUA_ORANG, cariOrang } from "./orang";
import { RANI_ANGKA } from "./rani";

const DIR = join(process.cwd(), "src/components/wam2026-ui/data");
const PUBLIK = join(process.cwd(), "public/dev/wam2026-ui");

describe("orang dan kelompok", () => {
  it("60 peserta, 6 kelompok x 10, id unik", () => {
    expect(PESERTA).toHaveLength(60);
    expect(KELOMPOK).toHaveLength(6);
    for (const k of KELOMPOK) expect(PESERTA.filter((p) => p.kelompok === k.id)).toHaveLength(10);
    const id = SEMUA_ORANG.map((o) => o.id);
    expect(new Set(id).size).toBe(id.length);
  });
  it("Rani di Paralayang, kamar 214 bersama Sari; ada BOD, intern, fotografer, panitia", () => {
    const rani = cariOrang("rani");
    expect(rani?.kelompok).toBe("paralayang");
    expect(rani?.kamar).toBe("214");
    expect(BOD.length).toBeGreaterThan(0);
    expect(INTERN.length).toBeGreaterThan(0);
    expect(FOTOGRAFER.length).toBeGreaterThan(0);
    expect(PESERTA.some((p) => p.peranLain.includes("panitia"))).toBe(true);
  });
  it("nomor kelompok 1 sampai 6 dan warna lencana sesuai desain", () => {
    expect(KELOMPOK.map((k) => k.nomor)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(KELOMPOK.map((k) => k.warnaHex)).toEqual(["#CC3206", "#1551A0", "#9A273D", "#1B6E45", "#975700", "#DD1A7E"]);
  });
});

describe("angka kunci", () => {
  it("poin WLM Rani 1.672 = 1.420 + 2.520 / 10", () => {
    expect(RINCIAN_WLM_RANI.totalWlm).toBe(1672);
    expect(RINCIAN_WLM_RANI.totalPribadi + RINCIAN_WLM_RANI.totalBonus / 10).toBe(1672);
  });
  it("Mozaik 842 dari 1.200, 60 peserta", () => {
    expect([MOZAIK.terkumpul, MOZAIK.target, MOZAIK.pesertaIkut]).toEqual([842, 1200, 60]);
  });
  it("Beranda Rani: 320 poin, 4 dari 13, misi mandiri 90, karbon 129 kg 73/9/18", () => {
    expect(RANI_ANGKA.poinKelompok).toBe(320);
    expect([RANI_ANGKA.misiKelompokSelesai, RANI_ANGKA.misiKelompokTotal, RANI_ANGKA.poinMisiMandiri]).toEqual([4, 13, 90]);
    expect(RANI_ANGKA.jejakKarbon.totalKg).toBe(129);
    expect(RANI_ANGKA.jejakKarbon.rincian.reduce((a, r) => a + r.persen, 0)).toBe(100);
  });
});

describe("agenda", () => {
  it("Kondisi Batu Hari 3 memakai tanggal dan cuaca Hari 3", () => {
    const k = cariKondisiBatu(3);
    expect(k.tanggal).toBe("Kam 7 Jan");
    expect(k.peluangHujan).toContain("40%");
    expect(HARI[3].cuaca?.suhu).toContain("40%");
  });
  it("absen opsional: hanya Pemaparan departemen yang menyala (K10)", () => {
    expect(SESI.filter((x) => x.absen).map((x) => x.id)).toEqual(["h2-pemaparan"]);
  });
  it("tab H-3 dan 4 hari, jumlah sesi per hari seperti desain 08", () => {
    expect(HARI.map((h) => h.tab)).toEqual(["H-3", "5", "6", "7", "8"]);
    expect([0, 1, 2, 3, 4].map((n) => sesiHari(n).length)).toEqual([1, 13, 7, 8, 7]);
  });
  it("setiap sesi punya jenis sah, cuaca, dan urut jam", () => {
    const jenis = ["Sesi", "Makan", "Perjalanan", "Game", "Jeda", "Persiapan"];
    for (const s of SESI) {
      expect(jenis).toContain(s.jenis);
      expect(s.cuaca.suhu).toBeGreaterThan(0);
    }
    for (const n of [1, 2, 3, 4]) {
      const jam = sesiHari(n).map((s) => s.mulai);
      expect([...jam].sort()).toEqual(jam);
    }
  });
});

describe("pemilih keadaan", () => {
  it("Hari 2 pukul 08.20: Pemaparan berlangsung, Sarapan selesai, Makan siang berikutnya, carousel ke Night Bingo", () => {
    expect(nomorHari("hari-2")).toBe(2);
    expect(sesiSekarang("hari-2")?.id).toBe("h2-pemaparan");
    expect(sesiBerikutnya("hari-2")?.id).toBe("h2-makan-siang");
    const sarapan = SESI.find((s) => s.id === "h2-sarapan")!;
    expect(statusSesi(sarapan, "hari-2")).toBe("selesai");
    expect(sorotanBeranda("hari-2").nanti?.id).toBe("h2-bingo");
    expect(progresSesi(sesiSekarang("hari-2")!, "hari-2")).toBeCloseTo(20 / 240);
  });
  it("Hari 1 10.20: kereta berlangsung, GTS sesi 1 berikutnya; Hari 3 10.45: Wahana berlangsung", () => {
    expect(sesiSekarang("hari-1")?.id).toBe("h1-kereta");
    expect(sesiBerikutnya("hari-1")?.id).toBe("h1-gts-1");
    expect(sesiSekarang("hari-3")?.id).toBe("h3-wahana");
  });
  it("hari lain: yang lewat selesai, yang belum datang mendatang; sesudah acara semua selesai", () => {
    const kereta = SESI.find((s) => s.id === "h1-kereta")!;
    expect(statusSesi(kereta, "hari-3")).toBe("selesai");
    expect(statusSesi(kereta, "h-3")).toBe("mendatang");
    expect(SESI.every((s) => statusSesi(s, "sesudah") === "selesai")).toBe(true);
  });
});

describe("aturan teks dan aset", () => {
  const berkas = readdirSync(DIR).filter((f) => f.endsWith(".ts") && !f.endsWith(".test.ts"));
  it("data tanpa em dash, en dash, elipsis, dan emoji", () => {
    for (const f of berkas) {
      const isi = readFileSync(join(DIR, f), "utf8");
      expect(isi, f).not.toMatch(/[\u2013\u2014\u2026]/);
      expect(isi, f).not.toMatch(/\p{Emoji_Presentation}/u);
    }
  });
  it("semua foto /dev/wam2026-ui yang dirujuk ada di public", () => {
    for (const f of berkas) {
      const isi = readFileSync(join(DIR, f), "utf8");
      for (const m of isi.matchAll(/\/dev\/wam2026-ui\/([\w.-]+\.jpg)/g)) expect(existsSync(join(PUBLIK, m[1])), `${f}: ${m[1]}`).toBe(true);
    }
  });
});
