import type { IdKelompok } from "./types";

/*
 * Misi kelompok dan misi mandiri. Sumber utama: desain 19 Misi per kelompok (frame terbaru).
 * Desain 06 (Misi, Misi detail) lebih lama: angka "+480 poin masih tersedia" di sana diganti "+400"
 * dari desain 19 (misi yang menunggu dicek tidak dihitung tersedia).
 * Teks bertanda DRAF di desain masih menunggu persetujuan pemilik; ditandai `draf: true`.
 */

export type JenisMisi = "kelompok" | "mandiri";

/**
 * Status satu misi untuk satu kelompok (atau untuk Rani di misi mandiri).
 * belum = Belum dikerjakan; terkunci = belum dibuka (label "Dibuka ..."); menunggu = Menunggu dicek panitia;
 * ditolak = Ditolak, boleh kirim ulang; berhasil = Berhasil (disetujui panitia).
 */
export type StatusMisi = "belum" | "terkunci" | "menunggu" | "ditolak" | "berhasil";

export type SyaratMisi = { judul: string; isi: string; draf?: boolean };

export type Misi = {
  id: string;
  jenis: JenisMisi;
  judul: string;
  keterangan: string;
  poin: number;
  /** Chip di kartu, urut seperti di desain. */
  chip: string[];
  /** Jatah kirim per kelompok, dari chip "Maks N kali" atau dari layar detail. */
  maksKirim?: number;
  /** Label kunci saat misi belum dibuka, mis. "Dibuka Kam, 7 Jan, 12.30". */
  dibuka?: string;
  /** Syarat di layar Detail misi (hanya misi yang detailnya ada di desain). */
  syaratDetail?: SyaratMisi[];
};

export type StatusMisiKelompok = {
  misi: string;
  status: StatusMisi;
  /** Id orang pengirim (orang.ts). */
  dikirimOleh?: string;
  /** Jam kirim "HH.MM". */
  jamKirim?: string;
  /** Percobaan kelompok yang sudah dipakai. */
  percobaan?: number;
  /** Isi "Kata panitia" saat ditolak. */
  catatanPanitia?: string;
};

export const LABEL_STATUS: Record<StatusMisi, string> = {
  belum: "Belum dikerjakan",
  terkunci: "Dibuka",
  menunggu: "Menunggu dicek panitia",
  ditolak: "Ditolak, boleh kirim ulang",
  berhasil: "Berhasil",
};

const FOTO_LANGSUNG: SyaratMisi = {
  judul: "Foto langsung dari kamera",
  isi: "Ambil fotonya lewat kamera aplikasi, karena foto dari galeri tidak bisa dipakai.",
  draf: true,
};
const maksSyarat = (n: number): SyaratMisi => ({
  judul: `Maksimal ${n} kali kirim`,
  isi: `Satu kelompok punya ${n} kali kirim. Foto yang ditolak tetap dihitung.`,
  draf: true,
});

// [23111] Misi kelompok · Daftar misi: 13 misi, urutan kartu seperti di desain (Belum, Menunggu dicek, Berhasil).
// Detail syarat: [24425] Detail ditolak, [24630] Detail dikirim anggota lain, [24350] Detail belum dikirim.
export const MISI_KELOMPOK: Misi[] = [
  {
    id: "tiga-kelompok", jenis: "kelompok", judul: "Tiga kelompok, satu foto", poin: 90,
    keterangan: "Satu foto bareng dua rekan dari dua kelompok lain yang berbeda.",
    chip: ["Foto langsung", "Di mana saja", "Tag 2 orang"], maksKirim: 3,
    syaratDetail: [
      FOTO_LANGSUNG,
      { judul: "Tandai 2 rekan dari kelompok lain", isi: "Pilih dua rekan dari dua kelompok lain yang ada di foto. Mereka dapat pemberitahuan dan bisa melepas tag.", draf: true },
      { judul: "Dinilai panitia", isi: "Kamu dan dua rekan dari dua kelompok lain terlihat jelas di foto.", draf: true },
      maksSyarat(3),
    ],
  },
  {
    id: "terima-kasih-panitia", jenis: "kelompok", judul: "Terima kasih, panitia", poin: 30,
    keterangan: "Foto kelompok bareng satu panitia WAM, sambil bilang terima kasih.",
    chip: ["Foto langsung", "Di mana saja", "Tag 1 panitia"],
  },
  {
    id: "jajan-khas-batu", jenis: "kelompok", judul: "Jajan khas Batu", poin: 60,
    keterangan: "Foto kelompok bersama satu jajanan khas Batu, boleh dibeli patungan.",
    chip: ["Foto langsung", "Lokasi sesuai", "Tag 2 anggota"], dibuka: "Dibuka Kam, 7 Jan, 12.30",
  },
  {
    id: "alun-alun-batu", jenis: "kelompok", judul: "Alun-Alun Batu", poin: 40,
    keterangan: "Foto kelompok di Alun-Alun Batu dengan suasana alun-alun terlihat jelas.",
    chip: ["Foto langsung", "Lokasi sesuai", "Tag 2 anggota"], dibuka: "Dibuka Kam, 7 Jan, 12.30",
  },
  {
    id: "oleh-oleh-umkm", jenis: "kelompok", judul: "Oleh-oleh UMKM lokal", poin: 40,
    keterangan: "Foto kelompok dengan satu produk UMKM lokal di toko oleh-oleh.",
    chip: ["Foto langsung", "Tag 2 anggota", "Maks 3 kali"], maksKirim: 3, dibuka: "Dibuka Kam, 7 Jan, 12.30",
  },
  {
    id: "kru-mission-tomorrow", jenis: "kelompok", judul: "Kru Mission Tomorrow", poin: 80,
    keterangan: "Foto kelompok bergaya kru luar angkasa di Award Night.",
    chip: ["Foto langsung", "Tag 4 atau 5 orang", "Maks 2 kali"], maksKirim: 2, dibuka: "Dibuka Kam, 7 Jan, 18.00",
  },
  {
    id: "satu-meja-award-night", jenis: "kelompok", judul: "Satu meja Award Night", poin: 60,
    keterangan: "Foto satu meja Award Night berisi minimal empat orang, termasuk kamu.",
    chip: ["Foto langsung", "Tag 3 orang semeja", "Maks 2 kali"], maksKirim: 2, dibuka: "Dibuka Kam, 7 Jan, 18.00",
  },
  {
    id: "sate-pertama", jenis: "kelompok", judul: "Sate pertama di Batu", poin: 40,
    keterangan: "Foto kelompok bersama live grilling sate saat penyambutan di hari pertama.",
    chip: ["Foto langsung", "Tag 2 anggota", "Maks 2 kali"], maksKirim: 2,
    syaratDetail: [
      FOTO_LANGSUNG,
      { judul: "Siapa pun boleh kirim", isi: "Anggota mana pun bisa mengirim foto atas nama kelompok.", draf: true },
      { judul: "Dinilai panitia", isi: "Live grilling sate terlihat di foto.", draf: true },
      maksSyarat(2),
    ],
  },
  {
    id: "pagi-sejuk", jenis: "kelompok", judul: "Pagi sejuk di Batu", poin: 40,
    keterangan: "Foto kelompok menikmati udara pagi di luar ruangan sekitar hotel.",
    chip: ["Foto langsung", "Tag 2 anggota", "Maks 3 kali"], maksKirim: 3,
  },
  {
    id: "foto-bareng-bod", jenis: "kelompok", judul: "Foto bareng BOD", poin: 150,
    keterangan: "Foto bareng dua anggota BOD dan minimal tiga anggota kelompokmu.",
    chip: ["Foto langsung", "Tag 2 BOD", "Maks 2 kali"], maksKirim: 2,
  },
  {
    id: "foto-kelompok-lengkap", jenis: "kelompok", judul: "Foto kelompok lengkap", poin: 90,
    keterangan: "Semua anggota kelompok satu foto, dengan gaya yang menggambarkan nama kelompok.",
    chip: ["Foto langsung", "Di mana saja", "Tag 4 atau 5 orang"], maksKirim: 3,
    syaratDetail: [
      FOTO_LANGSUNG,
      { judul: "Tandai 4 atau 5 teman", isi: "Tandai teman sekelompok yang ada di foto. Satu orang yang berhalangan boleh dilewati.", draf: true },
      { judul: "Dinilai panitia", isi: "Gaya kompak yang menggambarkan nama kelompok.", draf: true },
      maksSyarat(3),
    ],
  },
  {
    id: "teman-sebangku", jenis: "kelompok", judul: "Teman sebangku di kereta", poin: 50,
    keterangan: "Selfie di kereta bareng teman sebangkumu.",
    chip: ["Foto langsung", "Di dalam kereta", "Tag teman sebangku"],
  },
  {
    id: "teman-sekamar", jenis: "kelompok", judul: "Teman sekamar", poin: 30,
    keterangan: "Selfie bareng teman sekamarmu, lalu tandai dia.",
    chip: ["Foto langsung", "Di mana saja", "Tag teman sekamar"],
  },
];

// [119802] Misi mandiri · Daftar misi mandiri: 6 misi, poin masuk ke poin pribadi.
export const MISI_MANDIRI: Misi[] = [
  {
    id: "lintas-departemen", jenis: "mandiri", judul: "Foto lintas departemen", poin: 90,
    keterangan: "Foto bareng dua rekan dari departemen lain, beda departemen satu sama lain.",
    chip: ["Foto langsung", "Di mana saja", "Tag 2 rekan"],
  },
  {
    id: "selfie-panitia", jenis: "mandiri", judul: "Selfie dengan panitia", poin: 30,
    keterangan: "Selfie bareng satu panitia WAM, lalu tandai dia.",
    chip: ["Foto langsung", "Di mana saja", "Tag 1 panitia"],
  },
  {
    id: "plank-jatim-park", jenis: "mandiri", judul: "Plank di Jatim Park 1", poin: 80,
    keterangan: "Foto dirimu sedang plank di area Jatim Park 1. Boleh minta teman memotret.",
    chip: ["Foto langsung", "Lokasi sesuai", "Maks 2 kali"], maksKirim: 2, dibuka: "Dibuka Kam, 7 Jan, 09.00",
  },
  {
    id: "tugu-apel", jenis: "mandiri", judul: "Tugu apel Alun-Alun Batu", poin: 40,
    keterangan: "Selfie di depan tugu apel Alun-Alun Batu.",
    chip: ["Foto langsung", "Lokasi sesuai", "Maks 3 kali"], maksKirim: 3, dibuka: "Dibuka Kam, 7 Jan, 12.30",
  },
  {
    id: "sunrise-hotel", jenis: "mandiri", judul: "Sunrise dari hotel", poin: 50,
    keterangan: "Foto matahari terbit dari area hotel, pukul 04.30 sampai 07.00.",
    chip: ["Foto langsung", "Lokasi sesuai", "Pagi saja"],
  },
  {
    id: "kaos-wam", jenis: "mandiri", judul: "Kaos WAM 2026", poin: 40,
    keterangan: "Selfie memakai kaos WAM 2026 di mana saja.",
    chip: ["Foto langsung", "Di mana saja", "Selfie"],
  },
];

export const SEMUA_MISI: Misi[] = [...MISI_KELOMPOK, ...MISI_MANDIRI];

// [23111] status Paralayang; ditolak dari [24425], menunggu dari [24630] dan [24016] (Dimas 19.41) dan [23911] (Raka 07.02).
export const STATUS_MISI_PARALAYANG: StatusMisiKelompok[] = [
  {
    misi: "tiga-kelompok", status: "ditolak", dikirimOleh: "sari", percobaan: 1,
    catatanPanitia: "Rekan dari kelompok lain belum terlihat jelas. Coba ambil lagi di tempat yang lebih terang. Tenang, kelompokmu masih punya 2 kesempatan kirim.",
  },
  { misi: "terima-kasih-panitia", status: "belum" },
  { misi: "jajan-khas-batu", status: "terkunci" },
  { misi: "alun-alun-batu", status: "terkunci" },
  { misi: "oleh-oleh-umkm", status: "terkunci" },
  { misi: "kru-mission-tomorrow", status: "terkunci" },
  { misi: "satu-meja-award-night", status: "terkunci" },
  { misi: "sate-pertama", status: "menunggu", dikirimOleh: "dimas", jamKirim: "19.41", percobaan: 1 },
  { misi: "pagi-sejuk", status: "menunggu", dikirimOleh: "raka", jamKirim: "07.02", percobaan: 1 },
  { misi: "foto-bareng-bod", status: "berhasil", dikirimOleh: "sari" },
  { misi: "foto-kelompok-lengkap", status: "berhasil", dikirimOleh: "rani" },
  { misi: "teman-sebangku", status: "berhasil", dikirimOleh: "bagas" },
  { misi: "teman-sekamar", status: "berhasil", dikirimOleh: "rani" },
];

// [23583] Baru pindah kelompok (Coban Rondo, 460 = 430 misi + 30 tambahan). Tujuh misi tampil Belum;
// enam sisanya disimpulkan Berhasil (cocok dengan [24262] "6 dari 13 misi" dan 800 - 370 = 430).
// Pagi sejuk: [23583] menulis Belum, [23911] dan [24159] menulis menunggu dari Wira 07.20; dipilih menunggu (2 frame).
export const STATUS_MISI_COBAN_RONDO: StatusMisiKelompok[] = [
  { misi: "tiga-kelompok", status: "berhasil" },
  { misi: "terima-kasih-panitia", status: "berhasil" },
  { misi: "jajan-khas-batu", status: "terkunci" },
  { misi: "alun-alun-batu", status: "terkunci" },
  { misi: "oleh-oleh-umkm", status: "terkunci" },
  { misi: "kru-mission-tomorrow", status: "terkunci" },
  { misi: "satu-meja-award-night", status: "terkunci" },
  { misi: "sate-pertama", status: "berhasil" },
  { misi: "pagi-sejuk", status: "menunggu", dikirimOleh: "wira", jamKirim: "07.20", percobaan: 1 },
  { misi: "foto-bareng-bod", status: "berhasil" },
  { misi: "foto-kelompok-lengkap", status: "berhasil" },
  { misi: "teman-sebangku", status: "belum" },
  { misi: "teman-sekamar", status: "berhasil" },
];

/** Status per kelompok yang lengkap di desain. Kelompok lain hanya punya angka di PAPAN_MISI dan ANTREAN_PERSETUJUAN. */
export const STATUS_MISI_PER_KELOMPOK: Partial<Record<IdKelompok, StatusMisiKelompok[]>> = {
  paralayang: STATUS_MISI_PARALAYANG,
  "coban-rondo": STATUS_MISI_COBAN_RONDO,
};

// [119802] status misi mandiri Rani: 2 dari 6 berhasil, +90 poin pribadi.
export const STATUS_MISI_MANDIRI_RANI: StatusMisiKelompok[] = [
  { misi: "lintas-departemen", status: "belum" },
  { misi: "selfie-panitia", status: "belum" },
  { misi: "plank-jatim-park", status: "terkunci" },
  { misi: "tugu-apel", status: "terkunci" },
  { misi: "sunrise-hotel", status: "berhasil", dikirimOleh: "rani" },
  { misi: "kaos-wam", status: "berhasil", dikirimOleh: "rani" },
];

export type BarisPapanMisi = {
  kelompok: IdKelompok;
  misiSelesai: number;
  /** Poin tambahan panitia; 0 = tidak ditulis di papan. */
  tambahan: number;
  /** Total poin hanya bila tertulis di desain. */
  poin?: number;
};

// [24262] TV · Papan Misi kelompok, urut seperti di desain (abjad). Poin Paralayang dari semua frame peserta.
export const PAPAN_MISI = {
  judul: "PAPAN MISI",
  label: "WAM 2026  ·  MISI KELOMPOK",
  keterangan: "Poin dari misi kelompok yang disetujui panitia, termasuk poin tambahan panitia.",
  ringkas: "6 kelompok  ·  13 misi  ·  800 poin tersedia",
  poinTersedia: 800,
  catatan: "Peringkat Misi dibuka di Award Night, Hari 3 pukul 18.00.",
  diperbarui: "08.20",
  baris: [
    { kelompok: "cangar", misiSelesai: 3, tambahan: 20 },
    { kelompok: "coban-rondo", misiSelesai: 6, tambahan: 30, poin: 460 },
    { kelompok: "jodipan", misiSelesai: 2, tambahan: 20 },
    { kelompok: "kayutangan", misiSelesai: 5, tambahan: 30 },
    { kelompok: "paralayang", misiSelesai: 4, tambahan: 0, poin: 320 },
    { kelompok: "tugu", misiSelesai: 4, tambahan: 30 },
  ] as BarisPapanMisi[],
};

// [23434] Progres kelompok, rincian poin (DRAF). Desain menulis Misi kelompok 320, Tambahan +30, Total 320 (tidak cocok);
// dipilih tambahan 0 sesuai [24262] (Paralayang tanpa tambahan) dan total 320 di semua frame.
export const RINCIAN_POIN_PARALAYANG = {
  misiKelompok: 320,
  tambahanPanitia: 0,
  total: 320,
  draf: true,
  penjelasan:
    "Poin kelompok dihitung dari misi kelompok yang disetujui panitia, ditambah poin tambahan panitia bila ada. Misi mandiri masuk ke poin pribadi tiap orang. Peringkat Misi ikut Klasemen WAM dan dibuka di Award Night.",
};

// [23434] dan [34726] Peringkat misi antar kelompok masih terkunci sampai Award Night.
export const PERINGKAT_MISI = {
  terbuka: false,
  judul: "Peringkat dibuka di Award Night",
  sub: "Hari 3 pukul 18.00, bersama Klasemen WAM",
  kosongJudul: "Peringkat belum dibuka",
  kosongIsi: "Peringkat Misi dibuka bersama Klasemen WAM di Award Night, Hari 3 pukul 18.00.",
};

export type KirimanAntrean = { kelompok: IdKelompok; misi: string; dikirimOleh: string; jam: string };

// [23911] Panitia · Antrean per kelompok: 5 kiriman dari 4 kelompok. [23854] menu: "5 menunggu dari 4 kelompok".
export const ANTREAN_PERSETUJUAN: KirimanAntrean[] = [
  { kelompok: "paralayang", misi: "sate-pertama", dikirimOleh: "dimas", jam: "19.41" },
  { kelompok: "paralayang", misi: "pagi-sejuk", dikirimOleh: "raka", jam: "07.02" },
  { kelompok: "jodipan", misi: "tiga-kelompok", dikirimOleh: "ayu", jam: "08.37" },
  { kelompok: "kayutangan", misi: "teman-sebangku", dikirimOleh: "putra", jam: "08.15" },
  { kelompok: "coban-rondo", misi: "pagi-sejuk", dikirimOleh: "wira", jam: "07.20" },
];

// [24016] Panitia · Detail kiriman Sate pertama di Batu dari Dimas.
export const DETAIL_KIRIMAN_CONTOH = {
  kelompok: "paralayang" as IdKelompok,
  misi: "sate-pertama",
  dikirimOleh: "dimas",
  jam: "19.41",
  anggotaDitandai: "2 dari 2",
  pemeriksaanOtomatis: "Lolos",
  percobaan: "1 dari 2",
};

// [24073] Panitia · Tolak kiriman: pilihan alasan, contoh catatan.
export const ALASAN_TOLAK = ["Tag tidak cocok", "Wajah belum jelas", "Objek belum terlihat", "Bukan di lokasi", "Lainnya"];
export const CONTOH_CATATAN_TOLAK = "Orang yang ditandai belum cocok.";

export type BagianAturan = { judul: string; butir: SyaratMisi[] };

// [24576] Misi kelompok · Aturan main (semua butir DRAF).
export const ATURAN_MAIN = {
  judul: "Aturan main",
  intro: "Misi dikerjakan bareng satu kelompok. Singkat saja.",
  bagian: [
    {
      judul: "CARA MAIN",
      butir: [
        { judul: "Satu misi, sekali saja", isi: "Tiap misi cukup selesai satu kali, dan poinnya milik seluruh kelompok.", draf: true },
        { judul: "Siapa saja boleh kirim", isi: "Anggota mana pun bisa mengirim foto atas nama kelompok.", draf: true },
        { judul: "Foto langsung", isi: "Ambil fotonya lewat kamera aplikasi, karena foto dari galeri tidak bisa dipakai.", draf: true },
        { judul: "Panitia mengecek", isi: "Poin masuk setelah panitia setuju, jadi tunggu sebentar ya.", draf: true },
      ],
    },
    {
      judul: "SOAL FOTO DAN KENYAMANAN",
      butir: [
        { judul: "Tidak ada yang wajib", isi: "Misi mana pun boleh dilewati kalau kamu atau kelompokmu kurang nyaman.", draf: true },
        { judul: "Minta izin dulu", isi: "Tanya dulu sebelum memotret orang di luar rombongan, termasuk staf hotel.", draf: true },
        { judul: "Aman nomor satu", isi: "Jangan naik atau mendekati tempat berbahaya demi satu foto.", draf: true },
        { judul: "Tag secukupnya", isi: "Tandai hanya orang yang ada di foto, dan mereka bisa melepas tag kapan saja.", draf: true },
      ],
    },
    {
      judul: "SOAL POIN DAN PERINGKAT",
      butir: [
        { judul: "Poin milik kelompok", isi: "Poin dan peringkat dihitung per kelompok, bukan per orang.", draf: true },
        { judul: "Ditolak boleh diulang", isi: "Kamu akan melihat alasannya dan boleh kirim ulang selama jatah kirimnya masih tersedia.", draf: true },
        { judul: "Poin sama, peringkat sama", isi: "Kelompok dengan poin yang sama berbagi peringkat.", draf: true },
      ],
    },
  ] satisfies BagianAturan[],
};

// [119802] catatan Poin pribadi di bawah daftar misi mandiri (DRAF).
export const CATATAN_MISI_MANDIRI = {
  judul: "POIN PRIBADI",
  isi: "Misi mandiri dikerjakan sendiri. Poinnya dicatat atas namamu dan masuk ke poin pribadi, bukan ke poin kelompok.",
  sub: "Bonus kelompok tetap dibagi rata ke semua anggota setelah Award Night.",
  draf: true,
};
