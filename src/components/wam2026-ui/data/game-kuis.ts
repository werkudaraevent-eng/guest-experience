import type { IdKelompok } from "./types";
import type { InfoGame, KeadaanGame, LayarGame } from "./game-tipe";

/*
 * Kuis live (cadangan): 18 soal, skor dijumlah per kelompok. Tidak ada baris agenda dan tidak bernomor game.
 * Sumber: desain 25 Kuis (cadangan). Semua aturan bertanda DRAF, perlu persetujuan pemilik.
 */

// 16653 Aturan main, 16449 Lobi
export const KUIS_INFO: InfoGame = {
  id: "kuis",
  nama: "Kuis live",
  nomor: null,
  sesi: [],
  waktu: "Sekitar 15 menit",
  tempat: "Layar besar",
  judul: "Aturan main",
  ringkas: "Jawab di HP, baca soal di layar besar.",
  aturan: [
    "Satu kelompok, satu skor. Kalian bermain sebagai kelompok. Skor tim adalah jumlah skor semua anggota.",
    "18 soal, satu sesi. 5 soal mudah, 5 sedang, 5 sulit, dan 3 sangat sulit. Sekitar 15 menit.",
    "Jawaban benar. Bernilai 500 poin, turun sampai 300 mengikuti waktu.",
    "Salah atau tidak menjawab. Bernilai 0 poin. Jawaban salah tidak mengurangi skor.",
    "Jawaban terkunci. Satu jawaban per anggota per soal. Setelah dipilih, jawaban tidak bisa diganti.",
    "Juara dan hadiah. 3 kelompok dengan skor tim tertinggi menjadi juara. Hadiah diumumkan saat Award Night.",
  ],
  draf: ["Semua butir aturan main", "Cara menilai di Lobi", "Juara dan hadiah di layar Akhir"],
  kelompokContoh: "paralayang",
};

// 16449 Lobi (Cara menilai), 16653 Aturan main
export const KUIS_POIN = {
  benarMaks: 500,
  benarMin: 300,
  salah: 0,
  tidakMenjawab: 0,
  jumlahSoal: 18,
  komposisi: { mudah: 5, sedang: 5, sulit: 5, sangatSulit: 3 },
} as const;

export type OpsiKuis = { huruf: "A" | "B" | "C" | "D"; teks: string; /** Sebaran jawaban di layar Hasil soal. */ persen: number };

// 16502 Pertanyaan, 16552 Terjawab, 16598 Hasil soal (teks soal hanya di layar besar, tidak ada di desain HP)
export const KUIS_SOAL_CONTOH = {
  nomor: 7,
  dari: 18,
  tingkat: "Sedang",
  petunjuk: "Baca soal di layar besar",
  opsi: [
    { huruf: "A", teks: "Batu", persen: 74 },
    { huruf: "B", teks: "Malang", persen: 16 },
    { huruf: "C", teks: "Surabaya", persen: 7 },
    { huruf: "D", teks: "Yogyakarta", persen: 3 },
  ] as OpsiKuis[],
  jawaban: "A" as const,
  nilaiSaatIni: 440,
  sisaDetik: 14,
  teksWaktu: "14 detik lagi · turun sampai 300",
  terkunci: 437,
  teksTerkunci: "Pilihanmu A · terkunci 437. Timmu: 7 dari 10 sudah menjawab.",
};

// 16449 Lobi, 16502, 16598, 16648 Akhir: skor pemain contoh (Kelompok Paralayang)
export const KUIS_KAMU = {
  lobi: { masuk: 53, dari: 60, timMasuk: "7 dari 10 anggota sudah masuk. Skor tim adalah jumlah skor semua anggota." },
  sebelumSoal7: { skormu: 1960, skorTim: 17320 },
  hasilSoal7: { benar: "Benar, Batu", poin: 437, skormu: 2397, skorTim: 20730, tambahTim: 3410 },
  akhir: { sumbangan: 5980, benar: 15, dari: 18, peringkat: 4, skorTim: 53260 },
} as const;

// 16644 Papan skor setelah soal 7 dari 18
export const KUIS_SKOR_SOAL_7: { peringkat: number; kelompok: IdKelompok; skor: number }[] = [
  { peringkat: 1, kelompok: "coban-rondo", skor: 23940 },
  { peringkat: 2, kelompok: "tugu", skor: 22610 },
  { peringkat: 3, kelompok: "kayutangan", skor: 21880 },
  { peringkat: 4, kelompok: "jodipan", skor: 21150 },
  { peringkat: 5, kelompok: "paralayang", skor: 20730 },
  { peringkat: 6, kelompok: "cangar", skor: 18470 },
];

/**
 * Skor akhir 6 kelompok, satu sumber untuk layar peserta (16648), admin Hasil permainan 1 (66972), dan Juara TV (44200).
 * Urutan ikut hasil peserta 16648 (Kayutangan juara 2, Paralayang ke-4). Coban Rondo dan Cangar dari 66972.
 * Layar peserta hanya menampilkan 3 juara dan Paralayang.
 */
// 16648 Akhir, 66972 Hasil permainan 1, 44200 Juara TV
export const KUIS_SKOR_AKHIR: { peringkat: number; kelompok: IdKelompok; skor: number }[] = [
  { peringkat: 1, kelompok: "jodipan", skor: 57420 },
  { peringkat: 2, kelompok: "kayutangan", skor: 56180 },
  { peringkat: 3, kelompok: "tugu", skor: 55040 },
  { peringkat: 4, kelompok: "paralayang", skor: 53260 },
  { peringkat: 5, kelompok: "coban-rondo", skor: 52870 },
  { peringkat: 6, kelompok: "cangar", skor: 47910 },
];

// 16449 Lobi, 16502 Pertanyaan, 16648 Akhir
export const KUIS_LAYAR: Record<KeadaanGame, LayarGame> = {
  "belum-dibuka": {
    chip: "53 dari 60 anggota", judul: "Lobi", teks: "Menunggu MC memulai kuis", tombol: "Aturan main Kuis", frame: 16449,
  },
  berlangsung: {
    chip: "SOAL 7 DARI 18", judul: "Baca soal di layar besar", teks: "14 detik lagi · turun sampai 300", frame: 16502,
  },
  selesai: {
    chip: "Skor tim 53.260", judul: "4", teks: "Paralayang di peringkat 4 dari 6 kelompok", tombol: "Lihat papan skor lengkap", frame: 16648,
  },
};

// 16648 Akhir
export const KUIS_JUARA = { teks: "Juara: Jodipan, Kayutangan, Tugu", hadiah: "Hadiah diumumkan saat Award Night." } as const;
