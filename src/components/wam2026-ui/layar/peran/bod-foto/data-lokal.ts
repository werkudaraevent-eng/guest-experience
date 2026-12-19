import type { IdKelompok } from "../../../data/types";
import { PORTAL_FOTOGRAFER, SKOR_PER_GAME_BOD } from "../../../data/peran";

/*
 * Data dummy tambahan untuk sub-area bod-foto. Angka dan teks persis desain halaman 32 dan 33.
 * Nama orang hanya lewat id dari data/orang.ts. Usulan fondasi: pindahkan ke data/peran.ts.
 */

/* ------------------------------ BOD ------------------------------ */

export type IdGameSkor = "spot" | "karaoke" | "bingo" | "wahana";
export type NadaStatus = "sukses" | "peringatan";

/** Status per game (84837 STATUS GAME), urutan desain: Spot, Bingo, Karaoke, Wahana (keputusan 17 Des). */
export const STATUS_GAME_BOD: { game: IdGameSkor; judul: string; keterangan: string; chip: string; nada: NadaStatus }[] = [
  { game: "spot", ...SKOR_PER_GAME_BOD.statusGame[0], nada: "peringatan" },
  { game: "bingo", ...SKOR_PER_GAME_BOD.statusGame[2], nada: "sukses" },
  { game: "karaoke", ...SKOR_PER_GAME_BOD.statusGame[1], nada: "sukses" },
  { game: "wahana", ...SKOR_PER_GAME_BOD.statusGame[3], nada: "peringatan" },
];

/** Tab Skor per game. Hanya Karaoke punya catatan di desain; tab lain memakai keterangan status game. */
export const TAB_SKOR_BOD: { id: IdGameSkor; label: string; catatan: string }[] = [
  { id: "spot", label: SKOR_PER_GAME_BOD.tab[0], catatan: "Hari 1 · di kereta" },
  { id: "karaoke", label: SKOR_PER_GAME_BOD.tab[1], catatan: SKOR_PER_GAME_BOD.contoh.keterangan },
  { id: "bingo", label: SKOR_PER_GAME_BOD.tab[2], catatan: "Hari 2 malam" },
  { id: "wahana", label: SKOR_PER_GAME_BOD.tab[3], catatan: "Hari 3 · 09.00 sampai 13.00" },
];

// 85549 BOD · Jejak karbon acara, total
export const KARBON_ACARA_BOD = {
  label: "TOTAL ACARA  ·  60 PESERTA",
  total: "7.740",
  satuan: "kg CO₂e",
  teks: "Rata-rata 129 kg per peserta. 48 dari 60 peserta sudah lengkap.",
  rincian: [
    { label: "Kamar", nilai: "5.650 kg · 73%", persen: 73 },
    { label: "Perjalanan", nilai: "697 kg · 9%", persen: 9 },
    { label: "Makan", nilai: "1.393 kg · 18%", persen: 18 },
  ],
  perKelompok: [
    { kelompok: "paralayang" as IdKelompok, kg: "1.300 kg" },
    { kelompok: "jodipan" as IdKelompok, kg: "1.270 kg" },
    { kelompok: "tugu" as IdKelompok, kg: "1.310 kg" },
    { kelompok: "kayutangan" as IdKelompok, kg: "1.290 kg" },
    { kelompok: "cangar" as IdKelompok, kg: "1.160 kg" },
    { kelompok: "coban-rondo" as IdKelompok, kg: "1.410 kg" },
  ],
  catatan: "Diisi panitia dan intern. Angka berubah sampai semua peserta lengkap.",
} as const;

/** MBTI fiktif untuk kelompok selain Paralayang (Paralayang ada di data/peran.ts MBTI_PARALAYANG). */
export const MBTI_LAIN: Record<string, string> = {
  ayu: "ISFJ", citra: "ESFJ", eko: "ESTJ", gilang: "ISTP", wulan: "INFP", indra: "ISTJ", maya: "ENFP", arga: "ESTP", sinta: "ESFP", teddy: "ENTJ",
  dewi: "INFJ", galih: "ESTJ", reza: "ENFP", rangga: "INTP", kirana: "ISTJ", salsa: "ISFJ", joko: "ESFJ", budi: "ISTJ", lukman: "INTJ", vina: "ISFP",
  putra: "ESTP", nina: "ENFP", hana: "ESFJ", yudha: "ISTJ", tiara: "ESFP", dedi: "ESTJ", dian: "ISFJ", bayu: "INTP", sekar: "INFP", harun: "ENTP",
  laras: "ISFJ", rina: "ISTJ", putri: "ENFJ", ardi: "ISTP", mega: "ESFJ", fikri: "ESTJ", rosa: "ISFP", tomi: "ISTJ", ratna: "INTJ", irfan: "ESFP",
  yoga: "ENFP", wira: "ISTJ", andi: "ENTP", febri: "INFP", rudi: "ESTJ", siska: "ENFJ", hadi: "ESTP", lia: "ISFJ", nur: "ESFJ", wawan: "INFJ",
};

/* --------------------------- FOTOGRAFER --------------------------- */

export type StatusBerkas = "mengirim" | "mengecilkan" | "menunggu" | "terkirim" | "gagal";
export type Berkas = { nama: string; status: StatusBerkas; persen?: number; alasan?: string; geser: number };

export const ANTREAN_MENGUNGGAH: Berkas[] = [
  { nama: "IMG_2041.jpg", status: "mengirim", persen: 45, geser: 20 },
  { nama: "IMG_2042.jpg", status: "mengecilkan", geser: 55 },
  { nama: "IMG_2043.jpg", status: "menunggu", geser: 35 },
  { nama: "IMG_2040.jpg", status: "terkirim", geser: 70 },
];
export const ANTREAN_SELESAI: Berkas[] = [
  { nama: "IMG_2090.jpg", status: "terkirim", geser: 75 },
  { nama: "IMG_2089.jpg", status: "terkirim", geser: 40 },
  { nama: "IMG_2088.jpg", status: "terkirim", geser: 65 },
];
export const ANTREAN_GAGAL: Berkas[] = [
  { nama: "IMG_2098.heic", status: "gagal", alasan: "Foto lebih dari 60 MB", geser: 75 },
  { nama: "IMG_2101.jpg", status: "gagal", alasan: "Tidak ada sinyal", geser: 40 },
  { nama: "IMG_2102.jpg", status: "gagal", alasan: "Foto ini belum bisa dibuka. Coba ekspor ke JPEG", geser: 65 },
];
export const ANTREAN_OFFLINE: Berkas[] = [
  { nama: "IMG_2071.jpg", status: "mengirim", persen: 80, geser: 30 },
  { nama: "IMG_2072.jpg", status: "menunggu", geser: 60 },
];
export const OFFLINE_HITUNG = { terkirim: 30, dilewati: 0, gagal: 0, menunggu: 20, total: 50, lainnya: 18 };

export const TEKS_PORTAL = {
  pilihAlbum: { judul: "Pilih album", teks: "Sesi, seluruh hari, atau Umum." },
  albumCatatan: "Foto yang kamu unggah masuk ke album ini. Ganti albumnya sebelum memilih foto berikutnya.",
  unggah: { judul: "Unggah foto", ajakan: "Tarik foto atau folder ke sini", format: "Ratusan foto sekaligus boleh. JPEG, PNG, WebP, atau HEIC." },
  terputus: "Terputus atau halaman dimuat ulang? Pilih lagi fotonya: yang sudah terkirim dilewati sendiri.",
  offline: "Daftar belum termuat. Periksa sambunganmu, lalu coba lagi. Pengiriman tetap berjalan.",
  tautanMati: { judul: "Tautan tidak berlaku", teks: "Tautan unggah ini tidak bisa dipakai. Minta tautan baru kepada panitia WAM." },
  fotomu: "Fotomu yang sudah terkirim",
  ukuranUnduhan: "Ukuran unduhan 2560 × 1707 px.",
  hapus: { judul: "Hapus foto ini?", teks: "Fotonya hilang dari Momen dan dari penyimpanan. Berkas aslinya di perangkatmu tidak terpengaruh, dan fotonya bisa dikirim lagi." },
} as const;

/** Album di sheet Pilih album: Umum dulu, lalu per hari. `info` = baris kedua di kartu Album tujuan. */
export type Album = { id: string; judul: string; keterangan: string; hari?: string; info: string };

const judulHari = (h: string) => h.toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase());

export const ALBUM_PORTAL: Album[] = [
  { id: "umum", judul: PORTAL_FOTOGRAFER.albumAwal.judul, keterangan: PORTAL_FOTOGRAFER.albumAwal.keterangan, info: PORTAL_FOTOGRAFER.albumAwal.keterangan },
  ...PORTAL_FOTOGRAFER.album.map((a, i) => ({
    id: `album-${i}`,
    judul: a.judul,
    keterangan: a.keterangan,
    hari: a.hari,
    // 55987: "Selasa, 5 Jan · 20.00 sampai 20.15" (hari dan jam, tanpa tempat)
    info: `${judulHari(a.hari)} · ${a.keterangan.split(" · ")[0]}`,
  })),
];
export const ID_ALBUM_OPENING = "album-1";

/** 48 foto terkirim: 12 di Umum, 36 di Opening dan introduction. */
export type FotoTerkirim = { id: string; album: "umum" | "opening"; jam: string; geser: number };
export const FOTO_TERKIRIM: FotoTerkirim[] = Array.from({ length: 48 }, (_, i) => {
  const opening = i % 4 !== 3;
  return {
    id: `foto-${i + 1}`,
    album: opening ? "opening" : "umum",
    jam: opening ? `Selasa, 5 Jan · 20.${String(8 + (i % 7)).padStart(2, "0")}` : `Selasa, 5 Jan · 19.${String(30 + (i % 20)).padStart(2, "0")}`,
    geser: (i * 37) % 100,
  };
});
export const FOTO_PORTAL = "/dev/wam2026-ui/kv-shaping-tomorrow.jpg";

/**
 * 84616 Beranda BOD, kartu "Sementara" pukul 15.10 (keputusan R9): angka sementara desain, bukan klasemen final.
 * Klasemen final (4.170, 3.934, 3.859) baru dipakai di layar klasemen lengkap dan Award Night.
 */
export const KLASEMEN_SEMENTARA_BOD: { peringkat: number; kelompok: IdKelompok; total: number }[] = [
  { peringkat: 1, kelompok: "tugu", total: 3920 },
  { peringkat: 2, kelompok: "coban-rondo", total: 3774 },
  { peringkat: 3, kelompok: "paralayang", total: 3704 },
];
