import type { IdKelompok } from "./types";

/*
 * Klasemen WAM, Award Night, rapor kelompok, dan poin WLM. Sumber: desain 24 Award Night dan Klasemen,
 * 27 Wrapped (rincian poin WLM), 34b Admin game (Kirim poin ke WLM). Angka persis seperti di desain.
 * Urutan game ikut keputusan 17 Des dan desain 24 terbaru: Game 1 Guess the Spot, Game 2 Night Bingo,
 * Game 3 Karaoke Battle, Game 4 Wahana Jatim Park 1. Total = Spot + Bingo + Karaoke + Wahana + Misi.
 */

/** Komponen klasemen: 4 game dan Misi kelompok. */
export type IdKomponenKlasemen = "spot" | "karaoke" | "bingo" | "wahana" | "misi";

export type KomponenKlasemen = {
  id: IdKomponenKlasemen;
  /** Label pendek di baris klasemen, mis. "Spot". */
  label: string;
  /** Nama game lengkap, mis. "Guess the Spot". */
  nama: string;
  /** Nomor game di Award Night. Misi tidak punya tahap sendiri. */
  nomorGame: 1 | 2 | 3 | 4 | null;
};

export type BarisKlasemen = {
  peringkat: 1 | 2 | 3 | 4 | 5 | 6;
  kelompok: IdKelompok;
  skor: Record<IdKomponenKlasemen, number>;
  total: number;
};

export type JuaraGame = { komponen: IdKomponenKlasemen; kelompok: IdKelompok; poin: number };

// 79112, 79229, 79355, 79496 urutan game; urut nomor game, Misi terakhir
export const KOMPONEN_KLASEMEN: KomponenKlasemen[] = [
  { id: "spot", label: "Spot", nama: "Guess the Spot", nomorGame: 1 },
  { id: "bingo", label: "Bingo", nama: "Night Bingo", nomorGame: 2 },
  { id: "karaoke", label: "Karaoke", nama: "Karaoke Battle", nomorGame: 3 },
  { id: "wahana", label: "Wahana", nama: "Wahana Jatim Park 1", nomorGame: 4 },
  { id: "misi", label: "Misi", nama: "Misi", nomorGame: null },
];

export const RUMUS_TOTAL = "Total = Spot + Bingo + Karaoke + Wahana + Misi";

// 79496 Klasemen lengkap, 80180 Grand Reveal, 79596 BOD (angka sama)
export const KLASEMEN_FINAL: BarisKlasemen[] = [
  { peringkat: 1, kelompok: "tugu", skor: { spot: 895, karaoke: 982, bingo: 1400, wahana: 653, misi: 240 }, total: 4170 },
  { peringkat: 2, kelompok: "coban-rondo", skor: { spot: 796, karaoke: 836, bingo: 1225, wahana: 617, misi: 460 }, total: 3934 },
  { peringkat: 3, kelompok: "paralayang", skor: { spot: 836, karaoke: 923, bingo: 1125, wahana: 655, misi: 320 }, total: 3859 },
  { peringkat: 4, kelompok: "jodipan", skor: { spot: 830, karaoke: 868, bingo: 1000, wahana: 622, misi: 160 }, total: 3480 },
  { peringkat: 5, kelompok: "kayutangan", skor: { spot: 758, karaoke: 807, bingo: 1100, wahana: 545, misi: 200 }, total: 3410 },
  { peringkat: 6, kelompok: "cangar", skor: { spot: 870, karaoke: 802, bingo: 1000, wahana: 522, misi: 130 }, total: 3324 },
];

/** Kelompok peserta contoh (Rani). */
export const KELOMPOK_SAYA: IdKelompok = "paralayang";

// 79596 BOD · Juara per game
export const JUARA_PER_GAME: JuaraGame[] = [
  { komponen: "spot", kelompok: "tugu", poin: 895 },
  { komponen: "bingo", kelompok: "tugu", poin: 1400 },
  { komponen: "karaoke", kelompok: "tugu", poin: 982 },
  { komponen: "wahana", kelompok: "paralayang", poin: 655 },
  { komponen: "misi", kelompok: "coban-rondo", poin: 460 },
];

/** Status klasemen untuk peserta, intern, dan BOD. */
export type StatusKlasemen = "terkunci" | "award-night" | "final";

// 79112 P01a Terkunci sebelum Award Night
export const KLASEMEN_TERKUNCI = {
  status: "terkunci" as StatusKlasemen,
  judul: "Diumumkan di Award Night",
  waktu: "Hari 3, Kamis 7 Januari, mulai pukul 18.00",
  teks: "Sampai saat itu kamu hanya melihat progres Kelompok Paralayang. Juara tiap game dibuka satu per satu di panggung.",
  chip: "Terkunci sampai 18.00",
  judulProgres: "Yang sudah diikuti Paralayang",
  progres: [
    { judul: "Game 1 · Guess the Spot", keterangan: "Hari 1 · 2 sesi", ikut: "Selesai diikuti", status: "Menunggu pengumuman" },
    { judul: "Game 2 · Night Bingo", keterangan: "Hari 2 malam · Batu Night Spectacular", ikut: "Selesai diikuti", status: "Menunggu pengumuman" },
    { judul: "Game 3 · Karaoke Battle", keterangan: "Hari 2 malam · Paralayang tampil ke-4", ikut: "Selesai diikuti", status: "Menunggu pengumuman" },
    { judul: "Game 4 · Wahana Jatim Park 1", keterangan: "Hari 3 · 09.00 sampai 13.00", ikut: "Selesai diikuti", status: "Menunggu pengumuman" },
    { judul: "Misi kelompok", keterangan: "Misi kelompok yang disetujui panitia", ikut: "Ikut dihitung", status: "Menunggu pengumuman" },
  ],
  catatanHadiah: "Hadiah diumumkan saat Award Night",
  catatanWlm: "Poin WLM tiap orang: poin pribadi ditambah bagian bonus kelompok. Angkanya muncul di Wrapped",
} as const;

export type StatusTahap = "sudah-dibuka" | "sedang-tampil" | "terkunci";

export type TahapAwardNight = {
  nomor: 1 | 2 | 3 | 4 | 5;
  /** Judul tahap di kendali panitia (A02). */
  judul: string;
  /** Game yang dibuka; null untuk Grand Reveal. */
  komponen: IdKomponenKlasemen | null;
  keterangan: string;
};

// 79959 A02 Kendali layar Award Night (5 tahap; Misi tampil sebagai kolom di Grand Reveal)
export const TAHAP_AWARD_NIGHT: TahapAwardNight[] = [
  { nomor: 1, judul: "Game 1 · Guess the Spot", komponen: "spot", keterangan: "Juara Kelompok Tugu · 895 poin" },
  { nomor: 2, judul: "Game 2 · Night Bingo", komponen: "bingo", keterangan: "Layar besar dan HP peserta menampilkan podium Night Bingo." },
  { nomor: 3, judul: "Game 3 · Karaoke Battle", komponen: "karaoke", keterangan: "Buka Game 3 di layar" },
  { nomor: 4, judul: "Game 4 · Wahana Jatim Park 1", komponen: "wahana", keterangan: "Bisa dibuka setelah tahap 3" },
  { nomor: 5, judul: "Grand Reveal · Juara umum WAM 2026", komponen: null, keterangan: "Podium juara umum dan klasemen 6 kelompok, termasuk kolom Misi." },
];

// 79959 A02 contoh keadaan tahap saat tahap 2 tampil
export const STATUS_TAHAP_CONTOH: Record<TahapAwardNight["nomor"], StatusTahap> = {
  1: "sudah-dibuka", 2: "sedang-tampil", 3: "terkunci", 4: "terkunci", 5: "terkunci",
};

// 79959 dan 80063 teks kendali layar
export const KENDALI_AWARD_NIGHT = {
  judul: "Kendali Layar Award Night",
  status: "Skor final terkunci · Layar besar terhubung",
  petunjuk: "Buka tahap sesuai aba-aba MC. Tiap tahap membuka layar besar dan HP peserta bersamaan, dan tidak bisa ditutup lagi.",
  catatanMisi: "Misi tidak punya tahap sendiri. Poinnya tampil sebagai kolom di Grand Reveal.",
  syaratTahap5: "Bisa dibuka setelah tahap 4",
  konfirmasi: {
    judul: "Buka Game 3 Karaoke Battle",
    teks: "Layar besar dan HP 60 peserta langsung menampilkan juara Karaoke Battle. Tahap yang sudah dibuka tidak bisa ditutup lagi.",
    aksi: "Buka sekarang",
    batal: "Batal",
  },
} as const;

// 79229 P01b Saat Award Night, tahap 1 dan 2 dibuka (tampilan peserta)
export const AWARD_NIGHT_PESERTA = {
  status: "Award Night berlangsung",
  tahapDibuka: "2 dari 5 tahap dibuka",
  petunjuk: "Juara dibuka bersamaan dengan layar besar. Tahap berikutnya menunggu aba-aba MC.",
  dibuka: [
    { label: "GAME 1 · GUESS THE SPOT", juara: { kelompok: "tugu" as IdKelompok, poin: 895 }, kelompokmu: { teks: "Kelompokmu · ke-3 dari 6", poin: 836 } },
    { label: "GAME 2 · NIGHT BINGO", juara: { kelompok: "tugu" as IdKelompok, poin: 1400 }, kelompokmu: { teks: "Kelompokmu · ke-3 dari 6", poin: 1125 } },
  ],
  menunggu: [
    { judul: "Game 3 · Karaoke Battle", tahap: "Tahap 3 dari 5" },
    { judul: "Game 4 · Wahana Jatim Park 1", tahap: "Tahap 4 dari 5" },
    { judul: "Juara umum WAM 2026", tahap: "Tahap terakhir · total 4 game ditambah Misi" },
  ],
  labelMenunggu: "Menunggu dibuka di panggung",
} as const;

// Layar besar, reveal juara Karaoke (Game 3). Frame 80124 sekarang memuat reveal Game 2 Night Bingo
// (lihat layar/peran/kendali-b); nomor tahap di sini mengikuti urutan game baru.
export const LAYAR_REVEAL_KARAOKE = {
  judul: "Award Night WAM 2026",
  tahap: "Tahap 3 dari 5",
  label: "JUARA GAME 3",
  game: "Karaoke Battle",
  caraMenilai: "BOD 60% · Penonton 40%",
  catatanMenilai: "Suara penonton dipangkas 10% terendah dan tertinggi. Nilai tiap penilai tidak ditampilkan.",
  podium: [
    { peringkat: 1, kelompok: "tugu" as IdKelompok, poin: 982 },
    { peringkat: 2, kelompok: "paralayang" as IdKelompok, poin: 923 },
    { peringkat: 3, kelompok: "jodipan" as IdKelompok, poin: 868 },
  ],
  sorotan: "288 suara masuk dari 6 penampilan",
  berikutnya: "Game 4 Wahana Jatim Park 1 dibuka berikutnya. Klasemen lengkap tampil di Grand Reveal.",
} as const;

// 80180 S02 Grand Reveal
export const LAYAR_GRAND_REVEAL = {
  judul: "Award Night WAM 2026",
  tahap: "Tahap 5 dari 5",
  label: "GRAND REVEAL",
  judulBesar:"Juara umum WAM 2026",
  catatan: `${RUMUS_TOTAL}.`,
  hadiah: "Hadiah untuk para juara diumumkan malam ini oleh MC",
} as const;

// 79496 P03 Klasemen lengkap (peserta, sesudah Grand Reveal)
export const KLASEMEN_LENGKAP_PESERTA = {
  status: "Final · dibuka di Grand Reveal",
  rumus: RUMUS_TOTAL,
  labelKelompokmu: "Kelompokmu",
  hadiah: "Hadiah diumumkan malam ini oleh MC",
} as const;

// 79596 B01 BOD, klasemen langsung sebelum Award Night
export const KLASEMEN_BOD = {
  label: "Hanya untuk BOD",
  chip: "Sementara",
  teks: "Peserta baru melihat klasemen saat Award Night pukul 18.00. Angka bisa berubah sampai panitia mengunci skor final.",
  peringatan: "Belum final: 2 foto Wahana masih ditinjau panitia dan 2 HP kereta belum tersinkron.",
  waktu: "HARI 3 · 15.10",
  /** Angka di desain sama dengan KLASEMEN_FINAL. */
  baris: KLASEMEN_FINAL,
  juaraPerGame: JUARA_PER_GAME,
} as const;

export type RincianRapor = { komponen: IdKomponenKlasemen; poin: number; peringkat: number; keterangan: string };

// 79355 P02 Rapor Kelompokku (Paralayang)
export const RAPOR_PARALAYANG = {
  kelompok: "paralayang" as IdKelompok,
  peringkat: 3,
  teksPeringkat: "Peringkat ke-3 dari 6",
  total: 3859,
  selisih: "Selisih 75 poin dari Coban Rondo di peringkat ke-2",
  rincian: [
    { komponen: "spot", poin: 836, peringkat: 3, keterangan: "Ke-3 dari 6 · Sesi 1 410 · Sesi 2 426" },
    { komponen: "bingo", poin: 1125, peringkat: 3, keterangan: "Ke-3 dari 6 · 6 kotak sah · 1 garis" },
    { komponen: "karaoke", poin: 923, peringkat: 2, keterangan: "Ke-2 dari 6 · BOD 60% · penonton 40%" },
    { komponen: "wahana", poin: 655, peringkat: 1, keterangan: "Ke-1 dari 6 · 23 wahana sah" },
    { komponen: "misi", poin: 320, peringkat: 2, keterangan: "Ke-2 dari 6  ·  320 poin" },
  ] as RincianRapor[],
  /** Urutan anggota seperti di grid rapor. */
  anggota: ["rani", "bima", "dimas", "sari", "nanda", "raka", "hendra", "nadia", "bagas", "fajar"],
  /** Label jabatan yang tampil di bawah nama (hanya dua di desain). */
  labelAnggota: { hendra: "HOD", nadia: "Leader" } as Record<string, string>,
  judulAnggota: "Anggota 10 orang",
  aksi: "Lihat klasemen lengkap",
  catatan: "Rapor tetap tersimpan sesudah acara sebagai kenangan tim.",
} as const;

export type ButirFinalisasi = { judul: string; chip: string; keterangan: string; aksi?: string; siap: boolean };

// 79733 A01 Finalisasi, masih ada antrean (15.10) dan 79823 A01b semua siap (17.20)
export const FINALISASI_AWARD_NIGHT = {
  judul: "Finalisasi Award Night",
  batas: "Batas 18.00",
  antrean: {
    waktu: "HARI 3 · 15.10",
    siap: "3 dari 5 siap",
    butir: [
      { judul: "Game 1 · Guess the Spot", chip: "55 dari 57 tersinkron", keterangan: "2 HP belum buka aplikasi setelah kereta: Bagas (Paralayang), Rina (Cangar). 3 tidak ikut (izin).", aksi: "Lihat 2 orang", siap: false },
      { judul: "Game 2 · Night Bingo", chip: "Siap", keterangan: "0 antrean tinjauan · 44 kotak sah", siap: true },
      { judul: "Game 3 · Karaoke Battle", chip: "Siap", keterangan: "6 dari 6 kelompok dinilai · BOD 2 dari 2", siap: true },
      { judul: "Game 4 · Wahana Jatim Park 1", chip: "2 foto perlu ditinjau", keterangan: "Antrean dari Tugu dan Cangar, dikirim sebelum 13.00", aksi: "Buka antrean", siap: false },
      { judul: "Misi kelompok", chip: "Siap", keterangan: "0 antrean", siap: true },
    ] as ButirFinalisasi[],
    /** Orang di butir Guess the Spot yang belum tersinkron. */
    belumSinkron: ["bagas", "rina"],
    catatanKunci: "Aktif setelah 2 HP kereta tersinkron dan 2 foto Wahana selesai ditinjau.",
  },
  siap: {
    waktu: "HARI 3 · 17.20",
    siap: "5 dari 5 siap",
    butir: [
      { judul: "Game 1 · Guess the Spot", chip: "57 dari 57 tersinkron", keterangan: "Semua yang ikut sudah tersinkron · 3 tidak ikut (izin)", siap: true },
      { judul: "Game 2 · Night Bingo", chip: "Siap", keterangan: "0 antrean tinjauan · 44 kotak sah", siap: true },
      { judul: "Game 3 · Karaoke Battle", chip: "Siap", keterangan: "6 dari 6 kelompok dinilai · BOD 2 dari 2", siap: true },
      { judul: "Game 4 · Wahana Jatim Park 1", chip: "Siap", keterangan: "0 antrean tinjauan · 129 wahana sah", siap: true },
      { judul: "Misi kelompok", chip: "Siap", keterangan: "0 antrean", siap: true },
    ] as ButirFinalisasi[],
    catatanKunci: "Setelah dikunci, skor tidak bisa diubah lagi.",
  },
  aksi: "Kunci skor final",
  // 79909 A01c Konfirmasi kunci skor
  konfirmasi: {
    judul: "Kunci skor final",
    teks: "Skor 4 game dan Misi untuk 6 kelompok menjadi final dan siap dibuka di layar Award Night. Peserta tetap belum melihat apa pun sampai tiap tahap dibuka.",
    aksi: "Kunci sekarang",
    batal: "Batal",
  },
} as const;

// 98453 Kirim poin ke WLM: poin peringkat klasemen untuk peringkat 1 sampai 6
export const POIN_PERINGKAT_WLM = [3000, 2600, 2200, 1800, 1400, 1000] as const;
export const FAKTOR_WLM = 1;
export const JUMLAH_ANGGOTA_KELOMPOK = 10;

export const RUMUS_WLM =
  "Poin per orang = poin pribadi + (bonus kelompok ÷ jumlah anggota), dibulatkan ke atas. Bonus kelompok = poin misi kelompok + poin peringkat klasemen, yaitu 3.000, 2.600, 2.200, 1.800, 1.400, dan 1.000 untuk peringkat 1 sampai 6. Faktor ke WLM × 1.";

export type BarisKirimWlm = { orang: string; kelompok: IdKelompok; pribadi: number; bonus: number; total: number };

// 98453 Kirim poin ke WLM · Siap dikirim (6 dari 60 ditampilkan; kelompok seperti tertulis di desain)
export const KIRIM_WLM = {
  status: "Grand Reveal selesai · skor final terkunci",
  baris: [
    { orang: "dewi", kelompok: "tugu", pribadi: 1505, bonus: 324, total: 1829 },
    { orang: "wira", kelompok: "coban-rondo", pribadi: 1388, bonus: 306, total: 1694 },
    { orang: "rani", kelompok: "paralayang", pribadi: 1420, bonus: 252, total: 1672 },
    { orang: "ayu", kelompok: "jodipan", pribadi: 1236, bonus: 196, total: 1432 },
    { orang: "putra", kelompok: "kayutangan", pribadi: 1310, bonus: 160, total: 1470 },
    { orang: "yoga", kelompok: "cangar", pribadi: 1162, bonus: 113, total: 1275 },
  ] as BarisKirimWlm[],
  catatan: "6 dari 60 orang ditampilkan. Rincian tiap orang ada di Wrapped masing-masing.",
  catatanUrungkan: "Sesudah terkirim, kiriman masih bisa diurungkan dari layar ini.",
} as const;

// 101812 Wrapped 08c Rincian poin WLM (Rani)
export const RINCIAN_WLM_RANI = {
  orang: "rani",
  pribadi: [
    { label: "Misi mandiri", poin: 170 },
    { label: "Foto Momen", poin: 18 },
    { label: "Guess the Spot", poin: 862 },
    { label: "Wahana Jatim Park 1", poin: 370 },
  ],
  totalPribadi: 1420,
  judulBonus: "Bonus kelompok Paralayang, 10 anggota",
  bonus: [
    { label: "Misi kelompok", poin: 320 },
    { label: "Peringkat 3 klasemen", poin: 2200 },
  ],
  totalBonus: 2520,
  hitungan: "1.420 + (2.520 ÷ 10 anggota) = 1.420 + 252",
  hasil: "+1.672 poin WLM untukmu",
  totalWlm: 1672,
  catatanBulat: "Bonus kelompok dibagi rata ke semua anggota, dibulatkan ke atas.",
  catatanKirim: "Dikirim ke WLM oleh admin setelah Award Night.",
} as const;
