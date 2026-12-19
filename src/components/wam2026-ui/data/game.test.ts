import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { KELOMPOK, SEMUA_ORANG, anggotaKelompok } from "./orang";
import { SESI } from "./agenda";
import * as G from "./game";
import type { IdKelompok } from "./types";

const FOLDER_FOTO = fileURLToPath(new URL("../../../../public/dev/wam2026-ui/", import.meta.url));
const ID_KELOMPOK = KELOMPOK.map((k) => k.id);

/** Semua string di dalam nilai, ditelusuri sampai dalam. */
function semuaString(nilai: unknown, hasil: string[] = []): string[] {
  if (typeof nilai === "string") hasil.push(nilai);
  else if (Array.isArray(nilai)) nilai.forEach((n) => semuaString(n, hasil));
  else if (nilai && typeof nilai === "object") Object.values(nilai).forEach((n) => semuaString(n, hasil));
  return hasil;
}

const jumlah = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

describe("info game", () => {
  it("nomor klasemen 1 sampai 4 dan sesi agenda cocok", () => {
    expect(G.GAME_KLASEMEN.map((g) => [g.id, g.nomor])).toEqual([
      ["guess-the-spot", 1], ["night-bingo", 2], ["karaoke-battle", 3], ["wahana", 4],
    ]);
    expect(G.VOTE_INFO.nomor).toBeNull();
    expect(G.KUIS_INFO.nomor).toBeNull();
    for (const g of Object.values(G.GAME)) {
      for (const idSesi of g.sesi) {
        const s = SESI.find((x) => x.id === idSesi);
        expect(s, idSesi).toBeDefined();
        expect(s!.game).toBe(g.id);
      }
    }
    expect(G.GTS_INFO.sesi).toEqual(["h1-gts-1", "h1-gts-2"]);
  });
});

describe("Guess the Spot", () => {
  it("rangkuman Rani 456 dengan bonus, 406 tanpa bonus", () => {
    const h = G.GTS_HASIL_RANI_SESI_1;
    const tiap = h.map((t) => t.susun + t.tebak);
    expect(jumlah(tiap)).toBe(G.GTS_SKOR_RANI_SESI_1.denganBonus);
    expect(jumlah(tiap.slice(0, 4))).toBe(G.GTS_SKOR_RANI_SESI_1.tanpaBonus);
    expect(G.GTS_SKOR_RANI_SESI_1.denganBonus - G.GTS_SKOR_RANI_SESI_1.tanpaBonus).toBe(G.GTS_SKOR_RANI_SESI_1.bonus);
    const berjalan = tiap.slice(0, 4).map((_, i) => jumlah(tiap.slice(0, i + 1)));
    expect(berjalan).toEqual([...G.GTS_SKOR_RANI_SESI_1.totalBerjalan]);
  });

  it("poin susun mengikuti target dan tebak mengikuti jawaban", () => {
    for (const h of G.GTS_HASIL_RANI_SESI_1) {
      const a = G.GTS_ATURAN_TINGKAT.find((x) => x.tingkat === h.tingkat)!;
      expect(h.susun).toBe(h.waktu <= a.target ? a.susunCepat : a.susunLewat);
      const spot = G.GTS_SPOT_SESI_1.find((s) => s.tingkat === h.tingkat)!;
      expect(h.benar).toBe(h.jawabanDipilih === spot.jawaban);
      expect(h.tebak).toBe(h.benar ? a.tebakBenar : 0);
    }
  });

  it("tiap spot punya 4 pilihan berbeda dan jawaban ada di pilihan", () => {
    expect(G.GTS_SPOT_SESI_1).toHaveLength(5);
    for (const s of G.GTS_SPOT_SESI_1) {
      expect(new Set(s.pilihan).size).toBe(4);
      expect(s.pilihan).toContain(s.jawaban);
    }
  });

  it("status Paralayang sesi 1: 7 selesai dari 9 yang ikut", () => {
    const st = G.GTS_STATUS_PARALAYANG_SESI_1;
    const hitung = (s: string) => st.filter((x) => x.status === s).length;
    const r = G.GTS_RINGKAS_PARALAYANG_SESI_1;
    expect(st.map((x) => x.idOrang).sort()).toEqual(anggotaKelompok("paralayang").map((o) => o.id).sort());
    expect([hitung("selesai"), hitung("menunggu-sinkron"), hitung("belum-main"), hitung("tidak-ikut")]).toEqual([r.selesai, r.menungguSinkron, r.belumMain, r.tidakIkut]);
    expect(st.length - r.tidakIkut).toBe(r.yangIkut);
  });

  it("pantauan panitia berjumlah 60 peserta", () => {
    const p = G.GTS_PANTAUAN_PANITIA;
    expect(p.tersinkron + p.menungguSinkron + p.belumMain + p.tidakIkut).toBe(p.peserta);
  });
});

describe("Night Bingo", () => {
  it("papan 4 x 4 seimbang: tiap baris, kolom, diagonal satu per kategori", () => {
    const m = G.BINGO_MISI;
    expect(m).toHaveLength(16);
    const di = (b: number, k: number) => m.find((x) => x.baris === b && x.kolom === k)!.kategori;
    const garis: [number, number][][] = [];
    for (let i = 1; i <= 4; i++) {
      garis.push([1, 2, 3, 4].map((k) => [i, k] as [number, number]));
      garis.push([1, 2, 3, 4].map((b) => [b, i] as [number, number]));
    }
    garis.push([1, 2, 3, 4].map((i) => [i, i] as [number, number]));
    garis.push([1, 2, 3, 4].map((i) => [i, 5 - i] as [number, number]));
    for (const g of garis) expect(new Set(g.map(([b, k]) => di(b, k))).size).toBe(4);
    for (const x of m) expect(x.poin).toBe(G.BINGO_KATEGORI.find((k) => k.kategori === x.kategori)!.poin);
  });

  it("Paralayang 4 dari 16 kotak sah, 1 garis, 750 poin", () => {
    const papan = G.BINGO_PAPAN_PARALAYANG;
    expect(new Set(papan.map((k) => k.misi)).size).toBe(16);
    const sah = papan.filter((k) => k.status === "sah");
    expect(sah).toHaveLength(4);
    const r = G.BINGO_RINGKAS_PARALAYANG;
    expect([r.kotakSah, r.kotak, r.garis, r.poin]).toEqual([4, 16, 1, 750]);
    for (const g of G.BINGO_GARIS_PARALAYANG) for (const id of g.misi) expect(sah.map((k) => k.misi)).toContain(id);
    const poinKotak = jumlah(sah.map((k) => G.BINGO_MISI.find((x) => x.id === k.misi)!.poin));
    expect(poinKotak + G.BINGO_POIN.garis * G.BINGO_GARIS_PARALAYANG.length).toBe(750);
    expect(G.BINGO_INFO.kartu!.baris).toContain("4 dari 16 kotak sah · 1 garis");
  });

  it("tahap skor 375, 750, 825 sesuai catatan desain", () => {
    const [a, b, c] = G.BINGO_TAHAP_PARALAYANG;
    expect(a.poin).toBe(150 + 100 + 125);
    expect(b.poin).toBe(a.poin + 75 + 300);
    expect(c.poin).toBe(b.poin + 75);
    expect(G.BINGO_GARIS_PERTAMA.didapat).toBe(G.BINGO_GARIS_PERTAMA.kotak + G.BINGO_GARIS_PERTAMA.bonusGaris);
    const t = G.BINGO_TINJAUAN_PANITIA;
    expect(t.rekap.lolosAi + t.rekap.disetujuiPanitia).toBe(t.rekap.kotakSah);
    expect(G.BINGO_TV.kotakSah).toBe(t.rekap.kotakSah);
  });
});

describe("Karaoke Battle", () => {
  it("41 dari 50 penonton menilai penampilan 4", () => {
    const l = G.KARAOKE_LIVE;
    expect([l.urutan, l.kelompok, l.suara, l.penonton]).toEqual([4, "paralayang", 41, 50]);
    expect(Math.round((l.suara / l.penonton) * 100)).toBe(l.persen);
    expect(G.KARAOKE_INFO.kartu!.baris).toContain("41 dari 50 penonton sudah menilai");
  });

  it("6 penampilan, 288 suara = 276 penonton + 12 BOD", () => {
    const u = G.KARAOKE_URUTAN;
    expect(u.map((x) => x.urutan)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(new Set(u.map((x) => x.kelompok)).size).toBe(6);
    const t = G.KARAOKE_TOTAL_SUARA;
    expect(jumlah(u.map((x) => x.suaraAkhir))).toBe(t.penonton);
    expect(t.penonton + t.bod).toBe(t.total);
    expect(t.bod).toBe(6 * G.KARAOKE_JURI_BOD.length);
  });

  it("rata-rata slider dan bobot BOD 60%", () => {
    const rata = (n: Record<string, number>) => Math.round(jumlah(Object.values(n)) / 3);
    expect(rata(G.KARAOKE_PENILAIAN_PENONTON.nilai)).toBe(G.KARAOKE_PENILAIAN_PENONTON.rataRata);
    expect(rata(G.KARAOKE_PENILAIAN_BOD.nilai)).toBe(G.KARAOKE_PENILAIAN_BOD.rataRata);
    expect(G.KARAOKE_BOBOT.bod + G.KARAOKE_BOBOT.penonton).toBe(100);
    expect(jumlah(G.KARAOKE_JURI_BOD.map((j) => j.bobot))).toBe(G.KARAOKE_BOBOT.bod);
    expect(G.KARAOKE_KRITERIA).toHaveLength(3);
  });
});

describe("Wahana Jatim Park 1", () => {
  const tingkatPoin = (id: string) => G.WAHANA_DAFTAR.find((w) => w.id === id)!.poin;
  const slot = G.WAHANA_SLOT_PARALAYANG;

  it("Paralayang 413 poin tim = rata-rata 338 dari 10 anggota + 75 bonus jelajah, 17 wahana sah", () => {
    const s = G.WAHANA_SKOR_PARALAYANG;
    expect(s.skorTim).toBe(413);
    expect(s.wahanaSah).toBe(17);
    expect(s.rataRata).toBe(338);
    expect(jumlah(slot.map((x) => x.sah.length))).toBe(17);
    expect(jumlah(G.WAHANA_ANGGOTA_PARALAYANG.map((a) => a.wahana))).toBe(17);
    const total = jumlah(slot.flatMap((x) => x.sah.map(() => tingkatPoin(x.wahana))));
    expect(total).toBe(s.totalPoinAnggota);
    expect(total / s.anggota).toBe(338);
    expect(s.rataRata + s.bonusJelajah).toBe(413);
  });

  it("hitungan per anggota cocok dengan slot, maksimal 3 wahana, slot maksimal 3", () => {
    for (const a of G.WAHANA_ANGGOTA_PARALAYANG) {
      const naik = slot.filter((x) => x.sah.includes(a.idOrang)).length;
      expect(naik, a.idOrang).toBe(a.wahana);
      expect(naik).toBeLessThanOrEqual(G.WAHANA_ATURAN.maksPerOrang);
    }
    for (const x of slot) expect(x.sah.length + (x.memegang ? 1 : 0)).toBeLessThanOrEqual(G.WAHANA_ATURAN.slotPerWahana);
    const belum = G.WAHANA_ANGGOTA_PARALAYANG.filter((a) => a.wahana < 2).map((a) => a.idOrang).sort();
    expect(belum).toEqual([...G.WAHANA_SKOR_PARALAYANG.belumDuaWahana].sort());
    expect(G.WAHANA_SKOR_PARALAYANG.bonusKompakTeks).toBe(`${belum.length} anggota lagi capai 2 wahana`);
    expect(slot.map((x) => x.wahana)).not.toContain("science-center");
  });

  it("bonus jelajah tercapai: keempat tingkat tersentuh", () => {
    const tingkat = new Set(slot.filter((x) => x.sah.length > 0).map((x) => G.WAHANA_DAFTAR.find((w) => w.id === x.wahana)!.tingkat));
    expect(tingkat.size).toBe(4);
  });

  it("Flying Tornado milik Dimas: 413 naik ke 443, 18 wahana, rata-rata 368", () => {
    const f = G.WAHANA_SESUDAH_FLYING_TORNADO;
    expect(slot.find((x) => x.wahana === "flying-tornado")!.memegang).toBe("dimas");
    expect(f.poin).toBe(tingkatPoin("flying-tornado"));
    expect((G.WAHANA_SKOR_PARALAYANG.totalPoinAnggota + f.poin) / 10).toBe(f.rataRata);
    expect(f.rataRata + G.WAHANA_SKOR_PARALAYANG.bonusJelajah).toBe(f.skorSesudah);
    expect(f.wahanaSah).toBe(18);
  });
});

describe("Kuis dan Vote", () => {
  it("skor kuis dijumlah per kelompok", () => {
    const k = G.KUIS_KAMU;
    expect(k.sebelumSoal7.skormu + k.hasilSoal7.poin).toBe(k.hasilSoal7.skormu);
    expect(k.sebelumSoal7.skorTim + k.hasilSoal7.tambahTim).toBe(k.hasilSoal7.skorTim);
    const papan = G.KUIS_SKOR_SOAL_7;
    expect(papan.map((p) => p.skor)).toEqual([...papan.map((p) => p.skor)].sort((a, b) => b - a));
    expect(papan.find((p) => p.kelompok === "paralayang")).toEqual({ peringkat: 5, kelompok: "paralayang", skor: k.hasilSoal7.skorTim });
    expect(new Set(papan.map((p) => p.kelompok)).size).toBe(6);
    const akhir = G.KUIS_SKOR_AKHIR;
    expect(akhir.map((p) => p.skor)).toEqual([...akhir.map((p) => p.skor)].sort((a, b) => b - a));
    expect(akhir.find((p) => p.kelompok === "paralayang")!.skor).toBe(k.akhir.skorTim);
    expect(new Set(akhir.map((p) => p.kelompok)).size).toBe(6);
    expect(jumlah(G.KUIS_SOAL_CONTOH.opsi.map((o) => o.persen))).toBe(100);
  });

  it("vote kostum 38 dari 60 (63%), ide terbaik rata-rata 85", () => {
    expect(Math.round((G.VOTE_KOSTUM.sudahMemilih / G.VOTE_KOSTUM.pemilih) * 100)).toBe(G.VOTE_KOSTUM.persen);
    const ide = G.VOTE_IDE_TERBAIK;
    expect(jumlah(ide.kriteria.map((k) => k.nilai)) / ide.kriteria.length).toBe(ide.rataRata);
    expect(G.VOTE_KOSTUM_KANDIDAT.filter((k) => !k.bisaDipilih).map((k) => k.idOrang)).toEqual(["yoga"]);
  });
});

describe("skor semua kelompok per game", () => {
  const skor = { spot: G.GTS_SKOR_KELOMPOK, bingo: G.BINGO_SKOR_KELOMPOK, karaoke: G.KARAOKE_SKOR_KELOMPOK, wahana: G.WAHANA_SKOR_KELOMPOK };
  const peringkat = (s: Record<IdKelompok, number>, id: IdKelompok) => 1 + ID_KELOMPOK.filter((k) => s[k] > s[id]).length;

  it("tiap game berisi 6 kelompok", () => {
    for (const s of Object.values(skor)) expect(Object.keys(s).sort()).toEqual([...ID_KELOMPOK].sort());
  });

  it("peringkat Paralayang sama dengan Rapor Kelompokku", () => {
    expect(peringkat(skor.spot, "paralayang")).toBe(G.GTS_RAPOR_PARALAYANG.peringkat);
    expect(G.GTS_RAPOR_PARALAYANG.sesi1 + G.GTS_RAPOR_PARALAYANG.sesi2).toBe(skor.spot.paralayang);
    expect(peringkat(skor.karaoke, "paralayang")).toBe(2);
    expect(peringkat(skor.bingo, "paralayang")).toBe(G.BINGO_RAPOR_PARALAYANG.peringkat);
    expect(peringkat(skor.wahana, "paralayang")).toBe(G.WAHANA_RAPOR_PARALAYANG.peringkat);
  });

  it("juara Karaoke Tugu 982, Paralayang 923, Jodipan 868", () => {
    const urut = [...ID_KELOMPOK].sort((a, b) => skor.karaoke[b] - skor.karaoke[a]);
    expect(urut.slice(0, 3).map((k) => [k, skor.karaoke[k]])).toEqual([["tugu", 982], ["paralayang", 923], ["jodipan", 868]]);
  });
});

describe("rujukan dan teks", () => {
  it("semua id orang ada di orang.ts", () => {
    const ids = new Set(SEMUA_ORANG.map((o) => o.id));
    const dirujuk = [
      ...Object.values(G.GAME).map((g) => g.pesertaContoh).filter((x): x is string => !!x),
      ...G.GTS_STATUS_PARALAYANG_SESI_1.map((x) => x.idOrang),
      ...G.BINGO_PAPAN_PARALAYANG.map((k) => k.dikirimOleh).filter((x): x is string => !!x),
      ...G.BINGO_TANDAI_ANGGOTA.map((x) => x.idOrang),
      ...G.BINGO_TINJAUAN_PANITIA.ditandai,
      ...G.BINGO_TINJAUAN_PANITIA.antrean.map((a) => a.dikirimOleh).filter((x): x is string => !!x),
      ...G.KARAOKE_JURI_BOD.map((j) => j.idOrang),
      G.KARAOKE_PENILAIAN_PENONTON.idOrang,
      ...G.WAHANA_SLOT_PARALAYANG.flatMap((x) => [...x.sah, ...(x.memegang ? [x.memegang] : [])]),
      ...G.WAHANA_ANGGOTA_PARALAYANG.map((a) => a.idOrang),
      ...G.WAHANA_SKOR_PARALAYANG.belumDuaWahana,
      G.WAHANA_SESUDAH_FLYING_TORNADO.idOrang,
      G.WAHANA_TEKS_SHEET.fotokanTeman.teman,
      ...G.WAHANA_TINJAUAN_PANITIA.antrean.map((a) => a.pemegang).filter((x): x is string => !!x),
      ...G.VOTE_KOSTUM_KANDIDAT.map((k) => k.idOrang),
      G.VOTE_KOSTUM.pilihanYoga.idOrang,
      ...G.VOTE_KOSTUM.hasil.map((h) => h.idOrang),
    ];
    for (const id of dirujuk) expect(ids.has(id), id).toBe(true);
  });

  it("semua foto ada di folder public", () => {
    const foto = semuaString(G).filter((s) => s.startsWith("/dev/wam2026-ui/"));
    expect(foto.length).toBeGreaterThan(5);
    for (const f of foto) expect(existsSync(FOLDER_FOTO + f.slice("/dev/wam2026-ui/".length)), f).toBe(true);
  });

  it("tanpa em dash, en dash, tanda seru, elipsis, emoji", () => {
    for (const s of semuaString(G)) {
      expect(s, s).not.toMatch(/[\u2014\u2013!\u2026]|\.\.\.|\p{Extended_Pictographic}/u);
    }
  });
});
