import { FOTOKU_DI_MOZAIK, FOTOKU_STATUS, PEMILIK_FOTOKU, POS_MOMEN } from "../../data/momen";

/*
 * Hitungan zoom dan kotak Mozaik (revisi pemilik 19 Des): cubit dua jari, geser, dan ketuk satu kotak untuk membuka fotonya.
 * Gambar mozaik 1080 x 1080 berisi kisi 30 kolom x 40 baris (langkah 36 x 27).
 */

export const KOLOM = 30;
export const BARIS = 40;
export const SKALA_MIN = 1;
export const SKALA_MAKS = 4;

/** Geser (x, y) dalam px dan skala lapisan gambar; titik asal transformasi di kiri atas. */
export type Tampilan = { s: number; x: number; y: number };
export type Titik = { x: number; y: number };

export const TAMPILAN_AWAL: Tampilan = { s: 1, x: 0, y: 0 };

/** Skala dibatasi 1 sampai 4, geser dibatasi supaya gambar selalu menutup bingkai. */
export function batasi(t: Tampilan, lebar: number, tinggi: number): Tampilan {
  const s = Math.min(SKALA_MAKS, Math.max(SKALA_MIN, t.s));
  const x = Math.min(0, Math.max(lebar - lebar * s, t.x));
  const y = Math.min(0, Math.max(tinggi - tinggi * s, t.y));
  return { s, x, y };
}

/** Ganti skala dengan `titik` (koordinat bingkai) tetap di tempat. */
export function zoomDi(t: Tampilan, skalaBaru: number, titik: Titik, lebar: number, tinggi: number): Tampilan {
  const s = Math.min(SKALA_MAKS, Math.max(SKALA_MIN, skalaBaru));
  const k = s / t.s;
  return batasi({ s, x: titik.x - (titik.x - t.x) * k, y: titik.y - (titik.y - t.y) * k }, lebar, tinggi);
}

/**
 * Cubit: dari keadaan awal (tampilan, jarak dua jari, titik tengah) ke keadaan sekarang.
 * Titik gambar di bawah tengah jari awal mengikuti tengah jari sekarang (zoom sekaligus geser).
 */
export function cubit(awal: { t: Tampilan; jarak: number; tengah: Titik }, jarak: number, tengah: Titik, lebar: number, tinggi: number): Tampilan {
  const s = Math.min(SKALA_MAKS, Math.max(SKALA_MIN, awal.t.s * (jarak / Math.max(1, awal.jarak))));
  const k = s / awal.t.s;
  return batasi({ s, x: tengah.x - (awal.tengah.x - awal.t.x) * k, y: tengah.y - (awal.tengah.y - awal.t.y) * k }, lebar, tinggi);
}

/** Kotak di bawah titik ketuk (koordinat bingkai), atau null bila di luar gambar. */
export function kotakDiTitik(p: Titik, t: Tampilan, lebar: number, tinggi: number): { kolom: number; baris: number } | null {
  const fx = (p.x - t.x) / t.s / lebar;
  const fy = (p.y - t.y) / t.s / tinggi;
  if (fx < 0 || fy < 0 || fx >= 1 || fy >= 1) return null;
  return { kolom: Math.floor(fx * KOLOM), baris: Math.floor(fy * BARIS) };
}

/*
 * Kotak kosong di mozaik-70.jpg (842 dari 1.200): baris 0 sampai 8 kosong semua; baris 9 sampai 13 kosong sebagian.
 * Diukur dari warna kotak kosong #E3D7CA di gambar.
 */
const KOSONG_SEBAGIAN: Record<number, number[]> = {
  9: [0, 1, 2, 3, 4, 5, 6, 7, 8, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29],
  10: [0, 1, 2, 4, 7, 8, 9, 10, 11, 12, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29],
  11: [0, 2, 4, 5, 6, 7, 8, 10, 11, 13, 17, 18, 19, 20, 21, 23, 25, 26, 27, 28, 29],
  12: [0, 4, 6, 7, 10, 13, 15, 21, 26],
  13: [1, 10, 11, 28],
};

export function kotakTerisi(kolom: number, baris: number, lengkap: boolean): boolean {
  if (lengkap) return true;
  if (baris <= 8) return false;
  return !(KOSONG_SEBAGIAN[baris] ?? []).includes(kolom);
}

export type FotoKotak = { foto: string; penulis: string; waktu: string | null; pos: string | null; fotoku: boolean };

/** Foto contoh yang tersedia di data; kotak memakai salah satunya secara tetap (data dummy). */
const KUMPULAN: FotoKotak[] = [
  ...POS_MOMEN.flatMap((p) => p.foto.map((foto) => ({ foto, penulis: p.penulis, waktu: p.waktu, pos: p.id, fotoku: p.penulis === PEMILIK_FOTOKU }))),
  ...FOTOKU_STATUS.map((f) => ({ foto: f.foto, penulis: PEMILIK_FOTOKU, waktu: null, pos: null, fotoku: true })),
];

/** Foto di kotak (kolom, baris). Kotak yang memuat penanda fotoku membuka foto Rani yang bernomor itu. */
export function fotoKotak(kolom: number, baris: number): FotoKotak {
  const milikku = FOTOKU_DI_MOZAIK.find((f) => Math.floor(f.x * KOLOM) === kolom && Math.floor(f.y * BARIS) === baris);
  if (milikku) return { foto: milikku.foto, penulis: PEMILIK_FOTOKU, waktu: null, pos: null, fotoku: true };
  return KUMPULAN[(kolom * 7 + baris * 13) % KUMPULAN.length];
}
