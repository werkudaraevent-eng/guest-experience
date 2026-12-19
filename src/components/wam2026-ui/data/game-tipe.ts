import type { IdGame, IdKelompok } from "./types";

/*
 * Tipe bersama data game WAM 2026. Isi tiap game ada di game-gts.ts, game-bingo.ts, game-karaoke.ts,
 * game-wahana.ts, game-vote.ts, dan game-kuis.ts; game.ts mengekspor ulang semuanya.
 */

/** Tiga keadaan layar game yang dipakai pengalih demo. */
export type KeadaanGame = "belum-dibuka" | "berlangsung" | "selesai";

/** Teks kunci satu keadaan layar, persis seperti di desain. */
export type LayarGame = {
  /** Chip status, mis. "Belum dibuka" atau "Dibuka, sisa 42 menit". */
  chip: string;
  judul?: string;
  teks: string;
  tombol?: string;
  /** Catatan kecil di bawah kartu. */
  catatan?: string;
  /** Id frame desain sumber. */
  frame: number;
};

/** Kartu game di Detail sesi dan Beranda (blok berlabel kapital di bawah info sesi). */
export type KartuGame = {
  label: string;
  judul: string;
  baris: string[];
  /** Chip kanan atas kartu, mis. "Sisa 00:32" atau "Tutup 13.00". */
  sisa?: string;
  tombol: string;
};

export type InfoGame = {
  id: IdGame;
  nama: string;
  /** Nomor game di klasemen: 1 sampai 4. Vote dan Kuis cadangan tidak bernomor. */
  nomor: 1 | 2 | 3 | 4 | null;
  /** Id sesi di agenda.ts. Kosong bila game tidak punya baris agenda sendiri. */
  sesi: string[];
  /** Teks waktu seperti di Detail sesi. */
  waktu: string;
  tempat: string;
  /** Judul ajakan di layar pembuka. */
  judul: string;
  /** Satu baris ringkas di bawah judul. */
  ringkas: string;
  /** Langkah bernomor di layar pembuka atau aturan main. */
  aturan: string[];
  /** Baris yang di desain diberi tanda DRAF, perlu persetujuan pemilik. */
  draf?: string[];
  /** Kelompok yang dicontohkan di layar peserta. */
  kelompokContoh?: IdKelompok;
  /** Id orang yang dicontohkan di layar peserta. */
  pesertaContoh?: string;
  kartu?: KartuGame;
};

/** Skor tiap kelompok untuk satu game. */
export type SkorKelompok = Record<IdKelompok, number>;
