import type { IdKelompok, Orang } from "../../../data/types";

/*
 * Data lokal layar Panitia Kelompok (halaman 18) dan Persetujuan Misi (halaman 19).
 * Angka dan teks yang hanya ada di desain dan belum ada di data/. Nama orang hanya dari data/orang.ts.
 */

/** Batas ukuran kelompok di desain: 9 sampai 11 orang. */
export const UKURAN_MIN = 9;
export const UKURAN_MAKS = 11;

/**
 * [20382] dan [20464] menggambar Coban Rondo seolah sudah berisi 11 (pindah ke sana jadi 12, di luar batas),
 * padahal daftar [19827] menulis 10 orang. Dipilih: Coban Rondo membawa satu kursi cadangan demo, supaya alur
 * Tukar dengan bisa dicoba. Kursi cadangan ikut hitungan batas, tidak tampil sebagai anggota.
 */
export const KURSI_CADANGAN: Partial<Record<IdKelompok, number>> = { "coban-rondo": 1 };

/** Desain menulis nama lengkap untuk Rani (persona) dan nama panggilan untuk yang lain. */
export function namaTampil(o: Orang): string {
  return o.id === "rani" ? o.nama : o.panggilan;
}

export type ButirRiwayat = { ikon: "arrows-left-right" | "pencil-simple" | "sliders-horizontal"; teks: string; oleh: string };

// [21055] Riwayat perubahan, tiga perubahan terakhir.
export const RIWAYAT_AWAL: ButirRiwayat[] = [
  { ikon: "arrows-left-right", teks: "Rani dipindah dari Paralayang ke Coban Rondo", oleh: "Dian, panitia · Hari ini 10.42" },
  { ikon: "pencil-simple", teks: "Kelompok 1 diganti nama dari Para Layang jadi Paralayang", oleh: "Yudha, admin · Kemarin 16.05" },
  { ikon: "sliders-horizontal", teks: "60 peserta dibagi otomatis jadi 6 kelompok", oleh: "Yudha, admin · Senin 09.30" },
];

/** Panitia yang memakai layar ini (data/peran.ts: Reza panitia). */
export const PANITIA_DEMO = "Reza";

// [20995] Contoh keadaan Belum punya kelompok. Id dari orang.ts.
export const BELUM_PUNYA_CONTOH = ["joko", "salsa"];

// [72870] Dasar pembagian.
export const DASAR_PEMBAGIAN = [
  { id: "mbti", judul: "MBTI", info: "Campur tipe I dan E di tiap kelompok" },
  { id: "kuesioner", judul: "Kuesioner", info: "Satukan jawaban yang saling melengkapi" },
  { id: "gm", judul: "GM", info: "Disebar rata ke semua kelompok" },
  { id: "bod", judul: "BOD", info: "Disebar rata ke semua kelompok" },
  { id: "hod", judul: "HOD", info: "Disebar rata ke semua kelompok" },
  { id: "leader", judul: "Leader", info: "Disebar rata ke semua kelompok" },
];

// [72956] Pratinjau keseimbangan per kelompok (skor kuesioner DRAF).
export const PRATINJAU: { kelompok: IdKelompok; mbti: string; pimpinan: number; kuesioner: number; rincian: string }[] = [
  { kelompok: "paralayang", mbti: "I 5 · E 5", pimpinan: 5, kuesioner: 84, rincian: "GM 1 · BOD 1 · HOD 1 · Leader 2" },
  { kelompok: "jodipan", mbti: "I 5 · E 5", pimpinan: 5, kuesioner: 81, rincian: "GM 1 · BOD 1 · HOD 1 · Leader 2" },
  { kelompok: "tugu", mbti: "I 4 · E 6", pimpinan: 5, kuesioner: 86, rincian: "GM 0 · BOD 1 · HOD 2 · Leader 2" },
  { kelompok: "kayutangan", mbti: "I 5 · E 5", pimpinan: 5, kuesioner: 83, rincian: "GM 0 · BOD 1 · HOD 2 · Leader 2" },
  { kelompok: "cangar", mbti: "I 5 · E 5", pimpinan: 4, kuesioner: 79, rincian: "GM 0 · BOD 1 · HOD 1 · Leader 2" },
  { kelompok: "coban-rondo", mbti: "I 5 · E 5", pimpinan: 4, kuesioner: 85, rincian: "GM 0 · BOD 1 · HOD 2 · Leader 1" },
];

// [24262] Lebar isi bar Papan Misi di desain (px dari jalur 330). Tidak sebanding dengan jumlah misi; disalin apa adanya.
export const LEBAR_BAR_TV: Record<IdKelompok, number> = {
  cangar: 76, "coban-rondo": 152, jodipan: 51, kayutangan: 127, paralayang: 76, tugu: 102,
};
export const JALUR_BAR_TV = 330;

/** Foto kiriman misi (desain 24016 memakai gambar KV). */
export const FOTO_KIRIMAN = "/dev/wam2026-ui/kv-shaping-tomorrow.jpg";
