import { AWARD_NIGHT_PESERTA, KELOMPOK_SAYA, KLASEMEN_FINAL, KLASEMEN_TERKUNCI, KOMPONEN_KLASEMEN, RAPOR_PARALAYANG, type IdKomponenKlasemen } from "../../../data/klasemen";
import { cariKelompok } from "../../../data/orang";
import type { IdKelompok } from "../../../data/types";

/*
 * Turunan data klasemen untuk layar peserta (desain 24). Urutan game dan rumus diambil dari data/klasemen.ts
 * (Game 1 Guess the Spot, Game 2 Night Bingo, Game 3 Karaoke Battle, Game 4 Wahana Jatim Park 1).
 */

/** Urutan game di Award Night (79112, 79229, 79355, 79496), dari nomor game di data. */
export const URUTAN_GAME = KOMPONEN_KLASEMEN.filter((k) => k.nomorGame !== null).map((k) => k.id) as Exclude<IdKomponenKlasemen, "misi">[];
export const JUMLAH_TAHAP = 5;

const komponen = (id: IdKomponenKlasemen) => KOMPONEN_KLASEMEN.find((k) => k.id === id)!;
export const namaKomponen = (id: IdKomponenKlasemen) => komponen(id).nama;
export const labelKomponen = (id: IdKomponenKlasemen) => komponen(id).label;
export const nomorGame = (id: IdKomponenKlasemen) => komponen(id).nomorGame ?? 0;

/** Angka gaya Indonesia: 1400 jadi "1.400". */
export const angka = (n: number) => n.toLocaleString("id-ID");

export const namaKelompok = (id: IdKelompok) => `Kelompok ${cariKelompok(id).nama}`;

/** Juara satu komponen dan peringkat kelompokmu, dihitung dari skor final. */
export function hasilKomponen(id: IdKomponenKlasemen, kelompokSaya: IdKelompok = KELOMPOK_SAYA) {
  const urut = [...KLASEMEN_FINAL].sort((a, b) => b.skor[id] - a.skor[id]);
  const juara = urut[0];
  const saya = urut.find((b) => b.kelompok === kelompokSaya)!;
  return {
    juara: { kelompok: juara.kelompok, poin: juara.skor[id] },
    kelompokmu: { kelompok: kelompokSaya, poin: saya.skor[id], peringkat: urut.indexOf(saya) + 1, dari: urut.length },
  };
}

/** P01a: progres yang sudah diikuti, urut seperti data (dan desain). */
export function progresTerkunci() {
  return KLASEMEN_TERKUNCI.progres.map((p) => ({ ...p, misi: p.judul === "Misi kelompok" }));
}

/** P01b: tahap yang belum dibuka saat `dibuka` tahap sudah tampil. */
export function tahapMenunggu(dibuka: number) {
  const game = URUTAN_GAME.slice(dibuka).map((id) => ({
    judul: `Game ${nomorGame(id)} · ${namaKomponen(id)}`,
    tahap: `Tahap ${nomorGame(id)} dari ${JUMLAH_TAHAP}`,
  }));
  const akhir = AWARD_NIGHT_PESERTA.menunggu[AWARD_NIGHT_PESERTA.menunggu.length - 1];
  return dibuka >= JUMLAH_TAHAP ? [] : [...game, { judul: akhir.judul, tahap: akhir.tahap }];
}

/** P02: rincian rapor urut seperti desain; Spot berlabel "rata-rata kelompok". */
export function rincianRapor() {
  const maks = Math.max(...RAPOR_PARALAYANG.rincian.map((r) => r.poin));
  return RAPOR_PARALAYANG.rincian.map((r) => {
    const id = r.komponen;
    return {
      ...r,
      judul: id === "spot" ? `${namaKomponen(id)}, rata-rata kelompok` : namaKomponen(id),
      /** Bilah terhadap komponen tertinggi kelompok ini (desain: Spot 75%, Wahana 59%, Misi 29%). */
      isi: r.poin / maks,
    };
  });
}

/** P03: tiga baris rincian skor satu kelompok, seperti desain. */
export function barisRincian(skor: Record<IdKomponenKlasemen, number>): string[] {
  const s = (id: IdKomponenKlasemen) => `${labelKomponen(id)} ${angka(skor[id])}`;
  return [`${s("spot")} · ${s("bingo")}`, `${s("karaoke")} · ${s("wahana")}`, s("misi")];
}
