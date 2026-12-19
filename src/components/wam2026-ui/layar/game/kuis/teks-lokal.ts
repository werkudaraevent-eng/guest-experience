import type { IconName } from "../../../ui";
import type { NamaIkonLokal } from "./ikon-lokal";

/*
 * Teks dan ikon Kuis yang ada di desain halaman 25 tetapi belum ada di data/game-kuis.ts.
 * Usul: pindahkan ke data/game-kuis.ts.
 */

export type IkonKuis = IconName | NamaIkonLokal;

/** Ikon baris Aturan main (16653), urut sama dengan KUIS_INFO.aturan. */
export const IKON_ATURAN: IkonKuis[] = ["map-pin", "list-checks", "check-circle", "warning-circle", "shield-check", "trophy"];

/** Cara menilai di Lobi (16449). Data hanya punya angka poin, bukan kalimatnya. */
export const CARA_MENILAI: { ikon: IkonKuis; judul: string; isi: string }[] = [
  { ikon: "check-circle", judul: "Benar", isi: "300 sampai 500 poin. Makin cepat dijawab, makin besar." },
  { ikon: "warning-circle", judul: "Salah", isi: "0 poin. Tidak mengurangi skor." },
  { ikon: "clock", judul: "Tidak menjawab", isi: "0 poin." },
];

export const TEKS_KUIS = {
  judulBilah: "Kuis live",
  kickerAturan: "KUIS LIVE",
  eyebrowLobi: "SHAPING TOMORROW  ·  KUIS LIVE",
  eyebrowPapan: "SHAPING TOMORROW  ·  PAPAN SKOR",
  eyebrowAkhir: "SHAPING TOMORROW  ·  KUIS SELESAI",
  kelompokmu: "KELOMPOKMU",
  caraMenilai: "Cara menilai",
  okeSiap: "Oke, siap",
  nilaiSaatIni: "nilai saat ini",
  untukmu: "untukmu",
  hasil: "Hasil",
  skormu: "Skormu",
  skorTimmu: "Skor timmu",
  terputus: "Koneksi terputus. Mencoba lagi.",
  menyambung: "Menyambung kembali sebelum soal berikutnya.",
  catatanPapan: "Skor tim adalah jumlah skor semua anggota. Tiap kelompok berisi 10 orang.",
  anggotaPerKelompok: 10,
  jumlahKelompok: 6,
} as const;
