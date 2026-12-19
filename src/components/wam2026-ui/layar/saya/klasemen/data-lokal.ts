import { AWARD_NIGHT_PESERTA, KELOMPOK_SAYA, KLASEMEN_FINAL, KLASEMEN_TERKUNCI, KOMPONEN_KLASEMEN, RAPOR_PARALAYANG, type IdKomponenKlasemen } from "../../../data/klasemen";
import { cariKelompok } from "../../../data/orang";
import type { IdKelompok } from "../../../data/types";

/*
 * Turunan data klasemen untuk layar peserta, mengikuti desain 24 terbaru (desain-ba).
 * Desain sudah memakai urutan game 17 Des: Game 2 Night Bingo, Game 3 Karaoke Battle, dan rumus
 * "Spot + Bingo + Karaoke + Wahana + Misi". data/klasemen.ts masih menulis urutan lama
 * (Karaoke Game 2) di KOMPONEN_KLASEMEN, KLASEMEN_TERKUNCI.progres, AWARD_NIGHT_PESERTA, dan RUMUS_TOTAL.
 * Angka tetap diambil dari data; hanya urutan dan nomor game yang disusun ulang di sini.
 * Usul fondasi: perbarui urutan di data/klasemen.ts lalu hapus berkas ini.
 */

/** Urutan game di Award Night menurut desain 79112, 79229, 79355, 79496. */
export const URUTAN_GAME: Exclude<IdKomponenKlasemen, "misi">[] = ["spot", "bingo", "karaoke", "wahana"];
export const URUTAN_KOMPONEN: IdKomponenKlasemen[] = [...URUTAN_GAME, "misi"];
export const JUMLAH_TAHAP = 5;
export const RUMUS_TOTAL_DESAIN = "Total = Spot + Bingo + Karaoke + Wahana + Misi";

const komponen = (id: IdKomponenKlasemen) => KOMPONEN_KLASEMEN.find((k) => k.id === id)!;
export const namaKomponen = (id: IdKomponenKlasemen) => komponen(id).nama;
export const labelKomponen = (id: IdKomponenKlasemen) => komponen(id).label;
export const nomorGame = (id: IdKomponenKlasemen) => URUTAN_GAME.indexOf(id as (typeof URUTAN_GAME)[number]) + 1;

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

/** P01a: progres yang sudah diikuti, urut seperti desain. Keterangan dicari dari data per nama game. */
export function progresTerkunci() {
  const game = URUTAN_GAME.map((id) => {
    const p = KLASEMEN_TERKUNCI.progres.find((x) => x.judul.includes(namaKomponen(id)))!;
    return { ...p, judul: `Game ${nomorGame(id)} · ${namaKomponen(id)}`, misi: false };
  });
  const misi = KLASEMEN_TERKUNCI.progres.find((x) => x.judul === "Misi kelompok")!;
  return [...game, { ...misi, misi: true }];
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
  return URUTAN_KOMPONEN.map((id) => {
    const r = RAPOR_PARALAYANG.rincian.find((x) => x.komponen === id)!;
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
