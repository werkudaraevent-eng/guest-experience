import { KLASEMEN_FINAL } from "./klasemen";
import { PANITIA } from "./orang";
import type { IdKelompok } from "./types";

/*
 * Data layar per peran selain peserta: Panitia, Intern, BOD, Fotografer, Admin. Sumber: desain 28 Hari H
 * lapangan, 29 Alat panitia, 31 Intern, 32 BOD, 33 Fotografer dan admin, 34 Admin isi acara (ringkas).
 * Angka dan teks persis seperti di desain. Orang dirujuk dengan id dari orang.ts; bila nama di desain
 * berbeda dengan orang.ts, dipakai tokoh orang.ts yang perannya cocok (lihat komentar di baris itu).
 */

/** Satu baris menu atau daftar: judul, keterangan, dan angka lencana bila ada. */
export type ButirMenu = { judul: string; keterangan?: string; lencana?: number };

/* ---------------------------------- PANITIA ---------------------------------- */

// 85978 Beranda · Panitia (desain memakai Rani; dipakai Reza, panitia Seksi Acara di orang.ts)
export const BERANDA_PANITIA = {
  orang: "reza",
  sapaan: "SELAMAT PAGI",
  tanggal: "Rab, 6 Jan · Kota Batu",
  kartu: { judul: "Kamu panitia", keterangan: "2 hal perlu perhatian · Seksi Acara", aksi: "Buka Alat panitia" },
  sedangBerjalan: { sesi: "h2-pemaparan", judul: "Pemaparan departemen", keterangan: "08.00 sampai 12.00 · Aula Utama, lantai 1", chip: ["Sedang berlangsung", "Absen menyala"] },
  berikutnya: { sesi: "h2-makan-siang", judul: "Makan siang", keterangan: "12.00 sampai 13.00 · Restoran lantai 1" },
} as const;

// 47681 Panitia · Hub (tujuh menu Kelola; lencana Moderasi 3 dan Game dan misi 9)
export const HUB_PANITIA = {
  judul: "Panitia",
  sedangBerjalan: { sesi: "h2-pemaparan", judul: "Pemaparan departemen", keterangan: "08.00-12.00 · Aula Utama · lantai 1" },
  perluPerhatian: [
    { judul: "3 foto dilaporkan" },
    { judul: "6 orang belum absen", keterangan: "Pemaparan departemen · absen menyala" },
  ] as ButirMenu[],
  menu: [
    { judul: "Rundown live" },
    { judul: "Absen" },
    { judul: "Pengumuman" },
    { judul: "Moderasi", lencana: 3 },
    { judul: "Kelompok" },
    { judul: "Jejak karbon" },
    { judul: "Game dan misi", lencana: 9 },
  ] as ButirMenu[],
  offline: "Tidak ada koneksi. Data yang tampil mungkin belum yang terbaru.",
  bukanPanitia: { judul: "Halaman tidak ditemukan", teks: "Periksa lagi tautannya, atau buka WAM dari ikon di HP.", aksi: "Kembali ke WAM" },
} as const;

// 124033 Panitia · Game dan misi
export const GAME_DAN_MISI_PANITIA = {
  teks: "Jadwal tiap game ada di Agenda. Dari sini panitia membuka kendali dan tinjauan.",
  perluDitinjau: [
    { judul: "Persetujuan Misi", keterangan: "5 bukti foto menunggu", lencana: 5 },
    { judul: "Night Bingo", keterangan: "4 foto papan menunggu", lencana: 4 },
    { judul: "Wahana Jatim Park 1", keterangan: "Foto bukti tiap wahana" },
  ] as ButirMenu[],
  kendaliGame: [
    { judul: "Guess the Spot", keterangan: "Buka dan tutup sesi tebak lokasi" },
    { judul: "Karaoke Battle", keterangan: "Urutan tampil dan nilai juri" },
    { judul: "Vote", keterangan: "Buka dan tutup pemungutan suara" },
    { judul: "Kuis", keterangan: "Soal di layar dan skor kelompok" },
  ] as ButirMenu[],
  akhirAcara: [{ judul: "Finalisasi Award Night", keterangan: "Kunci skor sebelum diumumkan" }] as ButirMenu[],
} as const;

export type CatatanHadir = { orang: string; jam: string; cara?: string };

// 49383 dan 49492 Absen sesi (HP panitia), sesi Pemaparan departemen
export const ABSEN_SESI_PANITIA = {
  sesi: "h2-pemaparan",
  judulSesi: "Pemaparan departemen · 08.00 sampai 12.00",
  hadir: 54,
  total: 60,
  dibukaSampai: "Absen dibuka sampai 12.30",
  /** Belum hadir (6), urutan seperti di desain. Rani tertulis "Pemasaran" di desain. */
  belumHadir: ["bagas", "dimas", "eko", "laras", "putri", "rani"],
  /** Contoh tab Hadir yang dicatat panitia. */
  hadirManual: [
    { orang: "ayu", jam: "07.48", cara: "Dicatat panitia" },
    { orang: "bima", jam: "07.52", cara: "Dicatat panitia" },
    { orang: "budi", jam: "07.55", cara: "Dicatat panitia" },
    { orang: "maya", jam: "07.58", cara: "Dicatat panitia" },
    { orang: "nanda", jam: "08.03", cara: "Dicatat panitia" },
  ] as CatatanHadir[],
  petunjukBatal: "Ketuk nama yang dicatat panitia untuk membatalkan.",
  pilihSesi: { judul: "Pilih sesi", namaSesi: "Pemaparan departemen", keterangan: "Rab · 08.00 sampai 12.00 · wajib", aksi: "Atur absen per sesi" },
} as const;

// 42645 Absen tablet (wajah) dan 43652 Ringkasan sesi
export const ABSEN_TABLET = {
  sesi: "h2-pemaparan",
  keterangan: "Rab 08.00 sampai 12.00 · dibuka",
  hadir: 54,
  total: 60,
  persen: "90% peserta · Pemaparan departemen",
  /** BARU SAJA. Desain menulis "Pak Hendra" (BOD); BOD di orang.ts adalah Pak Surya. */
  baruSaja: [
    { orang: "sari", jam: "08.12" },
    { orang: "surya", jam: "08.11" },
    { orang: "nina", jam: "08.09" },
    { orang: "budi", jam: "08.07" },
  ] as CatatanHadir[],
  ringkasan: { status: "ditutup", hadir: 54, lewatWajah: 49, lewatManual: 5, belumHadir: 6 },
} as const;

// 124145 Atur absen per sesi (Rabu, 6 Jan)
export const ATUR_ABSEN = {
  aktif: { sesi: "h2-pemaparan", judul: "Pemaparan departemen", keterangan: "08.00 sampai 12.00 · Aula Utama · lantai 1", aksi: "Buka layar absen" },
  label: "SESI RABU, 6 JAN",
  sesi: [
    { sesi: "h2-sarapan", judul: "Sarapan", keterangan: "07.00 sampai 08.00", absen: false },
    { sesi: "h2-pemaparan", judul: "Pemaparan departemen", keterangan: "08.00 sampai 12.00", absen: true },
    { sesi: "h2-makan-siang", judul: "Makan siang", keterangan: "12.00 sampai 13.00", absen: false },
    { sesi: "h2-sesi-kelompok", judul: "Sesi kelompok", keterangan: "14.00 sampai 16.00", absen: false },
    { sesi: "h2-rehat", judul: "Rehat kopi", keterangan: "16.00 sampai 16.30", absen: false },
  ],
  catatan: "Absen hanya untuk sesi yang perlu dicatat. Bisa hanya satu sesi selama acara.",
} as const;

export type PengumumanTerkirim = {
  judul: string;
  isi?: string;
  pengirim: string;
  waktu: string;
  tersemat: boolean;
  perangkat: number;
  gagal: number;
  tanpaPerangkat: number;
};

// 50193, 50279, 54981, 50589, 50767 Pengumuman
export const PENGUMUMAN_PANITIA = {
  penerima: ["Semua", "Departemen tertentu", "Kelompok tertentu", "Panitia saja", "Pilih orang"],
  semua: { orang: 60, notifikasiAktif: 52, hanyaLonceng: 8, teks: "Menjangkau 60 orang · 52 dengan notifikasi HP aktif · 8 hanya di lonceng" },
  batasJudul: 60,
  batasIsi: 300,
  contoh: {
    judul: "Jadwal pemaparan bergeser",
    isi: "Pemaparan departemen kini 08.30-12.30, tadinya 08.00-12.00. Makan siang ikut bergeser 30 menit.",
    departemen: { pilihan: "Finance, IT  ·  21 orang", teks: "Menjangkau 21 orang · 19 dengan notifikasi HP aktif · 2 hanya di lonceng" },
    kelompok: { pilihan: "Kayutangan, Tugu  ·  20 orang", kelompok: ["kayutangan", "tugu"] as IdKelompok[], teks: "Menjangkau 20 orang  ·  19 dengan notifikasi HP aktif  ·  1 hanya di lonceng" },
    sampai: "Kam, 7 Jan",
  },
  hasil: {
    judul: "Pengumuman terkirim",
    lonceng: "Masuk ke lonceng 21 orang.",
    perangkat: "Terkirim ke 19 perangkat · gagal 0 · tanpa perangkat 2",
    catatan: "Notifikasi HP belum disiapkan di server, jadi pengumuman hanya masuk ke lonceng.",
  },
  terkirim: [
    { judul: "Jadwal pemaparan bergeser", isi: "Pemaparan departemen kini 08.30-12.30, tadinya 08.00-12.00. Makan siang ikut bergeser 30 menit.", pengirim: "galih", waktu: "10.28", tersemat: true, perangkat: 52, gagal: 0, tanpaPerangkat: 8 },
    { judul: "Kumpul di lobi pukul 06.30", pengirim: "galih", waktu: "Sel, 5 Jan · 19.40", tersemat: false, perangkat: 50, gagal: 2, tanpaPerangkat: 8 },
  ] as PengumumanTerkirim[],
} as const;

/* ---------------------------------- INTERN ---------------------------------- */

export type TugasIntern = { id: string; hari: 2 | 3; judul: string; jam: string; keterangan: string; selesai: boolean };

// 82958 Intern · Tugasku (2 dari 6 selesai)
export const TUGAS_INTERN: TugasIntern[] = [
  { id: "loading-aula", hari: 2, judul: "Loading peralatan Aula", jam: "06.30", keterangan: "Pintu samping Aula Utama", selesai: true },
  { id: "dok-pemaparan", hari: 2, judul: "Dokumentasi Pemaparan departemen", jam: "08.00", keterangan: "Unggah ke album Pemaparan departemen", selesai: true },
  { id: "catat-perangkat", hari: 2, judul: "Catat perangkat Jejak karbon", jam: "sampai 16.00", keterangan: "Kelompok Tugu dan Cangar, 20 peserta", selesai: false },
  { id: "pos-bingo", hari: 2, judul: "Jaga pos 3 Night Bingo", jam: "19.30", keterangan: "Batu Night Spectacular, area Lampion", selesai: false },
  { id: "pos-sky-ride", hari: 3, judul: "Jaga pos Wahana Sky Ride", jam: "09.00", keterangan: "Jatim Park 1, sampai 13.00", selesai: false },
  { id: "arahkan-award", hari: 3, judul: "Arahkan peserta ke Award Night", jam: "17.30", keterangan: "Aula Utama, pintu timur", selesai: false },
];

// 82668 Intern · Beranda dan 83062 Detail tugas (koordinator di desain: Eko, Seksi Acara)
export const BERANDA_INTERN = {
  orang: "tegar",
  sapaan: "SELAMAT PAGI",
  tanggal: "Rab, 6 Jan · Kota Batu",
  tugasBerikutnya: {
    tugas: "pos-bingo",
    judul: "Jaga pos 3 Night Bingo",
    jam: "Kumpul kru 18.30, mulai 19.30",
    hari: "Hari 2, Rabu 6 Januari",
    tempat: "Batu Night Spectacular",
    pos: "Pos 3, area Lampion",
    aksi: "Lihat tugas",
  },
  koordinator: { orang: "eko", seksi: "Seksi Acara", telepon: "0812 xxxx 4410" },
  menu: [
    { judul: "Tugasku", keterangan: "2 dari 6 selesai" },
    { judul: "Unggah foto", keterangan: "Album dokumentasi" },
    { judul: "Jejak karbon", keterangan: "Tugu dan Cangar" },
  ] as ButirMenu[],
  pengingat: { judul: "Bawa power bank malam ini", keterangan: "Dari Eko · 07.40 · kumpul kru BNS di lobi utama 18.30" },
  offline: "Offline. Data terakhir 08.20. Tugas dan jam tetap bisa dilihat.",
  detailTugas: {
    status: "Belum selesai",
    peran: "Game 3 · kamu bertugas, tidak ikut bermain",
    waktu: "19.30 sampai 21.00",
    kumpul: "Kumpul kru 18.30 di lobi utama",
    dikerjakan: [
      "Arahkan kelompok ke kotak Lampion Check.",
      "Pastikan foto bukti diambil di depan lampion.",
      "Kabari koordinator kalau antrean lebih dari 10 menit.",
    ],
    aksi: "Tandai selesai",
  },
} as const;

export type BarisJadwalKru = {
  jam: string;
  judul: string;
  tempat: string;
  suhu: number;
  status: "Selesai" | "Sedang berlangsung" | "Berikutnya" | "Terjadwal";
  jenis: "Kru" | "Makan" | "Sesi" | "Game";
  tugasmu: boolean;
  /** Teks ceklis kecil, mis. "Ceklis 0/2". */
  ceklis?: string;
  /** Sesi agenda peserta yang sama; kosong untuk jadwal kru. */
  sesi?: string;
};

// 82781 Intern · Agenda lengkap, Hari 2 (jadwal kru ikut tampil)
export const JADWAL_KRU_HARI_2 = {
  judul: "Rab, 6 Jan",
  teks: "Termasuk jadwal kru yang tidak tampil di aplikasi peserta. Jam di sini jam tepat.",
  baris: [
    { jam: "05.30", judul: "Kumpul kru", tempat: "Lobi utama · semua intern", suhu: 19, status: "Selesai", jenis: "Kru", tugasmu: false, ceklis: "Ceklis 0/2" },
    { jam: "06.30", judul: "Loading peralatan Aula", tempat: "Pintu samping Aula Utama", suhu: 19, status: "Selesai", jenis: "Kru", tugasmu: true },
    { jam: "07.00", judul: "Sarapan", tempat: "Restoran lantai 1", suhu: 19, status: "Selesai", jenis: "Makan", tugasmu: false, ceklis: "Ceklis 0/2", sesi: "h2-sarapan" },
    { jam: "08.00", judul: "Pemaparan departemen", tempat: "Aula Utama · lantai 1", suhu: 21, status: "Sedang berlangsung", jenis: "Sesi", tugasmu: true, sesi: "h2-pemaparan" },
    { jam: "12.00", judul: "Makan siang", tempat: "Restoran lantai 1", suhu: 24, status: "Berikutnya", jenis: "Makan", tugasmu: false, ceklis: "Ceklis 0/2", sesi: "h2-makan-siang" },
    { jam: "14.00", judul: "Sesi kelompok", tempat: "Ruang Melati", suhu: 22, status: "Terjadwal", jenis: "Sesi", tugasmu: false, ceklis: "Ceklis 0/2", sesi: "h2-sesi-kelompok" },
    { jam: "18.30", judul: "Kumpul kru BNS", tempat: "Lobi utama · bus kru 18.45", suhu: 19, status: "Terjadwal", jenis: "Kru", tugasmu: true },
    { jam: "19.30", judul: "Night Bingo", tempat: "Batu Night Spectacular · tutup 21.30", suhu: 19, status: "Terjadwal", jenis: "Game", tugasmu: true, sesi: "h2-bingo" },
  ] as BarisJadwalKru[],
} as const;

// 83440 Intern · Game (terkunci) dan 83525 skor dibuka panitia (DRAF)
export const GAME_INTERN = {
  teks: "Kamu bertugas sebagai petugas game. Intern tidak ikut bermain dan tidak masuk kelompok.",
  jadwal: [
    { judul: "Game 1 · Guess the Spot", keterangan: "Hari 1 · di kereta · bantu panitia kereta", chip: "Selesai" },
    { judul: "Game 2 · Night Bingo", keterangan: "Hari 2 · 19.30 · jaga pos 3", chip: "Selesai" },
    { judul: "Game 3 · Karaoke Battle", keterangan: "Hari 2 malam · dokumentasi", chip: "Tugasmu" },
    { judul: "Game 4 · Wahana Jatim Park 1", keterangan: "Hari 3 · 09.00 · jaga pos Sky Ride", chip: "Tugasmu" },
  ],
  terkunci: {
    judul: "Klasemen WAM",
    keterangan: "Dibuka di Award Night, Hari 3 pukul 18.00",
    chip: "Terkunci sampai 18.00",
    teks: "Skor game tidak tampil untuk intern sebelum Award Night, kecuali panitia membukanya.",
  },
  /** DRAF: hanya bila panitia membuka skor untuk intern. */
  draf: {
    judul: "Klasemen sementara",
    chip: "Dibuka panitia",
    baris: [
      { peringkat: 1, kelompok: "tugu" as IdKelompok, total: 3150 },
      { peringkat: 2, kelompok: "paralayang" as IdKelompok, total: 2980 },
      { peringkat: 3, kelompok: "cangar" as IdKelompok, total: 2760 },
    ],
    teks: "Hanya untuk petugas. Peserta tetap melihat klasemen di Award Night.",
  },
} as const;

// 83182 Intern · Unggah foto dan 83267 antre offline
export const UNGGAH_INTERN = {
  album: "Pemaparan departemen",
  keterangan: "Album dokumentasi · Hari 2, 08.00",
  terkirim: 12,
  total: 30,
  gagal: 0,
  menunggu: 18,
  offline: "Offline. 18 foto antre, terkirim sendiri saat tersambung.",
} as const;

/* ------------------------------------ BOD ------------------------------------ */

// 84616 BOD · Beranda (desain menyapa "Pak Hendra"; BOD di orang.ts adalah Pak Surya)
export const BERANDA_BOD = {
  orang: "surya",
  sapaan: "SELAMAT SORE",
  tanggal: "Kam, 7 Jan · Kota Batu",
  kartuData: { judul: "Data BOD", keterangan: "Skor per game, kehadiran, kuesioner, MBTI, profil peserta, dan Jejak karbon acara.", aksi: "Buka Data BOD" },
  klasemen: {
    judul: "Klasemen langsung",
    jam: "15.10",
    chip: ["Hanya untuk BOD", "Sementara"],
    teks: "Peserta baru melihat klasemen di Award Night pukul 18.00.",
    /** Tiga teratas; angka sama dengan klasemen final di desain 24. */
    baris: KLASEMEN_FINAL.slice(0, 3),
    aksi: "Lihat klasemen lengkap",
  },
} as const;

// 84724 BOD · Data BOD
export const DATA_BOD = {
  label: "Hanya untuk BOD",
  teks: "Peserta dan intern tidak melihat halaman ini. Peserta tetap melihat klasemen di Award Night, Hari 3 pukul 18.00.",
  bagian: [
    {
      judul: "SKOR DAN KEHADIRAN",
      menu: [
        { judul: "Klasemen langsung", keterangan: "Tugu di depan · 4.170 · Sementara" },
        { judul: "Skor per game", keterangan: "4 game, 6 kelompok" },
        { judul: "Kehadiran per sesi", keterangan: "Hanya sesi dengan absen menyala" },
      ] as ButirMenu[],
    },
    {
      judul: "PESERTA",
      menu: [
        { judul: "Kuesioner peserta", keterangan: "57 dari 60 mengisi" },
        { judul: "MBTI", keterangan: "Sebaran 16 tipe, per kelompok" },
        { judul: "Profil peserta", keterangan: "Kartu tokoh, jawaban, data pribadi" },
      ] as ButirMenu[],
    },
    {
      judul: "ACARA",
      menu: [{ judul: "Jejak karbon acara", keterangan: "7.740 kg CO₂e · sementara" }] as ButirMenu[],
    },
  ],
  catatan: "Data pribadi di sini hanya untuk BOD.",
  offline: "Offline. Data terakhir 15.10. Skor dan kehadiran belum diperbarui.",
} as const;

// 84837 BOD · Skor per game (contoh tab Karaoke; angka per game ada di KLASEMEN_FINAL)
export const SKOR_PER_GAME_BOD = {
  tab: ["Spot", "Karaoke", "Bingo", "Wahana"],
  /** Tab yang tampil di desain: Karaoke. Peringkat per tab diambil dari KLASEMEN_FINAL. */
  contoh: { tab: "karaoke" as const, judul: "Karaoke Battle", chip: "Selesai", keterangan: "Hari 2 malam. BOD 60%, penonton 40%. Nilai tiap penilai tidak ditampilkan." },
  statusGame: [
    { judul: "Guess the Spot", keterangan: "Hari 1 · di kereta", chip: "2 HP belum sinkron" },
    { judul: "Karaoke Battle", keterangan: "Hari 2 malam", chip: "Selesai" },
    { judul: "Night Bingo", keterangan: "Hari 2 malam", chip: "Selesai" },
    { judul: "Wahana Jatim Park 1", keterangan: "Hari 3 · 09.00 sampai 13.00", chip: "2 foto ditinjau" },
  ],
} as const;

// 84981 BOD · Kehadiran per sesi (desain menulis Laras di Jodipan; di orang.ts Laras di Cangar)
export const KEHADIRAN_PER_SESI_BOD = {
  teks: "Hanya sesi yang absennya dinyalakan panitia. Sesi lain tidak dihitung.",
  sesi: [
    {
      sesi: "h2-pemaparan",
      judul: "Pemaparan departemen",
      status: "Ditutup",
      keterangan: "Rab, 6 Jan · 08.00 · Aula Utama · tablet wajah",
      hadir: 58,
      total: 60,
      belumTercatat: ["raka", "laras"],
    },
  ],
} as const;

// 85060 BOD · Kuesioner peserta, ringkasan
export const KUESIONER_BOD = {
  mengisi: 57,
  total: 60,
  belum: "3 peserta belum mengisi kuesioner.",
  pertanyaan: [
    {
      tanya: "Kamu paling suka ngapain di luar kerjaan?",
      petunjuk: "Boleh pilih lebih dari satu",
      jawaban: [
        { label: "Musik", jumlah: 31 },
        { label: "Kuliner dan masak", jumlah: 24 },
        { label: "Traveling", jumlah: 22 },
        { label: "Olahraga", jumlah: 15 },
        { label: "Lainnya", jumlah: 9 },
      ],
    },
    {
      tanya: "Di acara kelompok, kamu paling nyaman di mana?",
      jawaban: [
        { label: "Kelompok kecil", jumlah: 27 },
        { label: "Di balik layar", jumlah: 18 },
        { label: "Kelompok besar", jumlah: 12 },
      ],
    },
  ],
  aksi: "Lihat jawaban per orang",
  kosong: { judul: "Belum ada jawaban", teks: "Jawaban muncul di sini setelah peserta mengisi kuesioner. MBTI dan profil peserta juga menunggu data ini." },
} as const;

// 85158 BOD · MBTI, sebaran (semua peserta, 60 orang)
export const MBTI_BOD = {
  teks: "Dipakai untuk membagi kelompok supaya merata. Angka adalah jumlah orang per tipe.",
  label: "SEMUA PESERTA  ·  60 ORANG",
  sebaran: {
    ISTJ: 7, ISFJ: 6, INFJ: 2, INTJ: 3,
    ISTP: 3, ISFP: 3, INFP: 4, INTP: 2,
    ESTP: 3, ESFP: 4, ENFP: 6, ENTP: 2,
    ESTJ: 6, ESFJ: 5, ENFJ: 2, ENTJ: 2,
  } as Record<string, number>,
  /** PER KELOMPOK · EKSTROVER DAN INTROVER, persis seperti di desain. */
  perKelompok: [
    { kelompok: "paralayang" as IdKelompok, e: 5, i: 5 },
    { kelompok: "jodipan" as IdKelompok, e: 5, i: 5 },
    { kelompok: "tugu" as IdKelompok, e: 5, i: 5 },
    { kelompok: "kayutangan" as IdKelompok, e: 5, i: 5 },
    { kelompok: "cangar" as IdKelompok, e: 4, i: 5 },
    { kelompok: "coban-rondo" as IdKelompok, e: 6, i: 5 },
  ],
} as const;

// 85313 BOD · Profil peserta, Paralayang (MBTI per orang; label jabatan desain tidak dipakai, ikut orang.ts)
export const MBTI_PARALAYANG: Record<string, string> = {
  rani: "ENFP", bima: "ISTJ", dimas: "INTP", sari: "ISFJ", nanda: "ESFP",
  raka: "ESTP", hendra: "ESTJ", nadia: "ENFJ", bagas: "INFP", fajar: "INTJ",
};

// 85453 BOD · Profil satu peserta (Sari)
export const PROFIL_SARI_BOD = {
  orang: "sari",
  mbti: "ISFJ",
  kartuTokoh: { nama: "Ada Lovelace", keterangan: "Penjelajah · Rare" },
  kamar: { judul: "Kamar 214", keterangan: "Lantai 2 · sekamar Rani" },
  kehadiran: "Hadir di sesi absen: Pemaparan departemen",
  jawaban: [
    { tanya: "Kamu paling suka ngapain di luar kerjaan?", jawab: "Musik, kuliner dan masak, traveling" },
    { tanya: "Lebih spesifiknya?", jawab: "Kopi manual brew dan film lawas" },
    { tanya: "Di acara kelompok, kamu paling nyaman di mana?", jawab: "Kelompok kecil" },
    { tanya: "Makanan atau camilan yang paling kamu suka?", jawab: "Martabak manis dan es kopi susu" },
  ],
  catatan: "Semua jawaban tampil di sini, termasuk yang tidak dibagikan ke rekan.",
} as const;

/* -------------------------------- FOTOGRAFER -------------------------------- */

// 55872 sampai 56179 Portal fotografer (Rizky, Lensa Kota)
export const PORTAL_FOTOGRAFER = {
  orang: "rizky",
  studio: "Lensa Kota",
  label: "WAM 2026 · Portal fotografer",
  teks: "Unggah foto acara dari sini. Foto langsung tampil di Momen aplikasi WAM.",
  berlaku: "Tautan ini berlaku sampai 8 Jan 2027.",
  albumAwal: { judul: "Umum", keterangan: "Foto yang tidak terikat sesi atau hari" },
  album: [
    { hari: "SELASA, 5 JAN", judul: "Seluruh hari", keterangan: "Semua sesi hari itu" },
    { hari: "SELASA, 5 JAN", judul: "Opening dan introduction", keterangan: "20.00 sampai 20.15 · Aula Utama", sesi: "h1-opening" },
    { hari: "SELASA, 5 JAN", judul: "Wall of Gratitude", keterangan: "20.15 sampai 21.00 · Aula Utama", sesi: "h1-gratitude" },
    { hari: "RABU, 6 JAN", judul: "Seluruh hari", keterangan: "Semua sesi hari itu" },
    { hari: "RABU, 6 JAN", judul: "Pemaparan departemen", keterangan: "08.00 sampai 12.00 · Aula Utama", sesi: "h2-pemaparan" },
  ],
  mengunggah: { terkirim: 12, dilewati: 0, gagal: 0, menunggu: 38, total: 50 },
  selesai: { terkirim: 48, dilewati: 2, gagal: 0, menunggu: 0, total: 50, teks: "48 foto masuk antrean, 2 dilewati karena sudah terkirim." },
  adaGagal: { terkirim: 45, dilewati: 0, gagal: 3, menunggu: 0, total: 48 },
  fotomu: { total: 48, album: [{ judul: "Umum", jumlah: 12 }, { judul: "Opening dan introduction", jumlah: 36 }] },
  catatanUkuran: "Foto dikecilkan di perangkatmu menjadi 2.560 px (sekitar 1 sampai 2 MB) dengan jam pemotretan tetap ada. Berkas aslinya tidak disimpan.",
  catatanTautan: "Satu tautan, satu fotografer. Jangan dibagikan ke orang lain.",
} as const;

export type FotograferAdmin = {
  orang: string;
  studio: string;
  status: "Aktif" | "Kedaluwarsa" | "Dicabut";
  foto: number;
  disembunyikan?: number;
  albumJumlah: number;
  tautan: string;
  berlaku: string;
  unggahanTerakhir: string;
  album: { judul: string; jumlah: number }[];
};

// 56427 Admin · Fotografer · Daftar (desain: Maya Anindita dan Dimas Arsana; di orang.ts Lina dan Arif)
export const FOTOGRAFER_ADMIN: FotograferAdmin[] = [
  {
    orang: "rizky", studio: "Lensa Kota", status: "Aktif", foto: 248, albumJumlah: 3,
    tautan: "Berakhir k4Qz · dibuat 2 Des 2026", berlaku: "8 Jan 2027", unggahanTerakhir: "6 Jan 2027, 11.02",
    album: [{ judul: "Opening dan introduction · 5 Jan", jumlah: 142 }, { judul: "Seluruh hari · 6 Jan", jumlah: 86 }, { judul: "Umum", jumlah: 20 }],
  },
  {
    orang: "lina", studio: "Maya Studio", status: "Kedaluwarsa", foto: 64, disembunyikan: 6, albumJumlah: 2,
    tautan: "Berakhir r8Lw · dibuat 28 Nov 2026", berlaku: "1 Jan 2027", unggahanTerakhir: "30 Des 2026, 16.40",
    album: [{ judul: "Umum", jumlah: 58 }, { judul: "Seluruh hari · 5 Jan", jumlah: 6 }],
  },
  {
    orang: "arif", studio: "Tanpa nama studio", status: "Dicabut", foto: 0, albumJumlah: 0,
    tautan: "Berakhir z2Pf · dibuat 20 Nov 2026", berlaku: "Tanpa batas waktu", unggahanTerakhir: "Belum ada",
    album: [],
  },
];

/* ----------------------------------- ADMIN ----------------------------------- */

// 57349 Admin · Ringkasan (menu samping sama di semua layar admin 33 dan 34)
export const MENU_SAMPING_ADMIN = [
  { grup: "IKHTISAR", menu: ["Ringkasan"] },
  { grup: "PERSIAPAN", menu: ["Pengaturan", "Panitia WAM"] },
  { grup: "UNTUK PESERTA", menu: ["Isi acara", "Kelompok", "Modul acara", "Misi", "Fotografer", "Peta sekitar hotel"] },
] as const;

// 57349 Admin · Ringkasan, angka dasbor (admin contoh: Galih, koordinator dan admin di orang.ts)
export const RINGKASAN_ADMIN = {
  orang: "galih",
  judul: "Ringkasan",
  acara: "WAM 2026 · 5 sampai 8 Jan 2027",
  peringatan: "WAM 2026 masih tersembunyi di aplikasi: /wam selalu membuka Pra WAM, dan notifikasinya hanya sampai ke penguji dan Panitia WAM. Super admin yang menampilkannya (Super admin → Halaman utama). Admin ini tidak terpengaruh.",
  angka: [
    { label: "Mode acara", nilai: "Pra WAM", keterangan: "WAM 2026 belum dibuka" },
    { label: "Modul aktif", nilai: "1", keterangan: "Peta sekitar hotel" },
    // Sama dengan isi daftar Panitia WAM: tokoh panitia di orang.ts (keputusan K10).
    { label: "Panitia WAM", nilai: String(PANITIA.length), keterangan: "Terpisah dari panitia Pra WAM" },
    { label: "Penguji", nilai: "3", keterangan: "Di luar Panitia WAM" },
  ],
  kartu: [
    { judul: "Pengaturan", keterangan: "Mode acara, penguji, modul yang aktif, dan tema WAM 2026." },
    { judul: "Kelompok", keterangan: "6 kelompok: nama, koordinator, dan siapa pindah ke mana." },
    { judul: "Panitia WAM", keterangan: "Siapa panitia acara WAM, dengan seksinya. Terpisah dari panitia Pra WAM." },
    { judul: "Modul acara", keterangan: "Kategori dan nominasi Awarding, pertanyaan Silent Meeting, Kuis live." },
    { judul: "Isi acara", keterangan: "Rundown, kamar, perjalanan, panduan, dan info acara." },
    { judul: "Modul acara · Silent Meeting", keterangan: "Pertanyaan Silent Meeting per sesi." },
    { judul: "Isi acara · Kamar", keterangan: "Lantai dan catatan kamar dari pembagian kamar HR." },
    { judul: "Modul acara · Kuis live", keterangan: "Soal, pengendali, tautan layar besar, permainan, dan hasil kuis." },
    { judul: "Isi acara · Perjalanan", keterangan: "Kumpul, kereta, shuttle, dan kursi tiap orang." },
    { judul: "Misi", keterangan: "Misi foto, check-in lokasi, dan sesi; poin, bukti peserta, dan Peringkat." },
    { judul: "Isi acara · Panduan", keterangan: "Denah, hotel dan fasilitas, dress code, tata tertib." },
    { judul: "Fotografer", keterangan: "Fotografer dari luar: tautan unggah, album, dan foto yang tampil di Momen." },
    { judul: "Isi acara · Info acara", keterangan: "Hotel, alamat, check-in/out, kontak panitia, tagihan hotel untuk Jejak karbon." },
    { judul: "Peta sekitar hotel", keterangan: "Tempat di sekitar hotel (radius 3 km), titik pusat acara, dan sumber datanya." },
  ] as ButirMenu[],
} as const;

// 59668 Admin · Panitia WAM · Daftar. Isi = tokoh panitia di orang.ts (keputusan K10), bukan 12 seperti desain.
export const PANITIA_WAM_ADMIN = {
  jumlah: PANITIA.length,
  permintaanReset: 3,
  pilihanSeksi: ["Acara", "Kamar", "Konsumsi", "Dokumentasi", "Transportasi", "Perlengkapan"],
  perSeksi: [...new Set(PANITIA.map((o) => o.seksi ?? "Tanpa seksi"))].map((seksi) => ({
    seksi,
    jumlah: PANITIA.filter((o) => (o.seksi ?? "Tanpa seksi") === seksi).length,
  })),
  teks: "Panitia WAM mendapat tab Panitia di aplikasi WAM 2026 (Rundown live, Absen manual, Pengumuman, Moderasi) dan selalu menjadi penguji. Seksi hanya label; semua seksi punya hak yang sama. BOD tidak bisa menjadi panitia.",
} as const;

// 65372 Admin · Misi · Peringkat dan poin (sama dengan kolom Misi di klasemen)
export const PERINGKAT_MISI_ADMIN = {
  tab: [
    { judul: "Kelompok", jumlah: 13 },
    { judul: "Mandiri", jumlah: 6 },
    { judul: "Tinjauan", jumlah: 3 },
  ],
  poinManual: { kelompok: "cangar" as IdKelompok, poin: 100, alasan: "Bantu panitia di meja registrasi", waktu: "Sel, 5 Jan 16.10" },
  peringkat: [
    { peringkat: 1, kelompok: "coban-rondo" as IdKelompok, poin: 460 },
    { peringkat: 2, kelompok: "paralayang" as IdKelompok, poin: 320 },
    { peringkat: 3, kelompok: "tugu" as IdKelompok, poin: 240 },
    { peringkat: 4, kelompok: "kayutangan" as IdKelompok, poin: 200 },
    { peringkat: 5, kelompok: "jodipan" as IdKelompok, poin: 160 },
    { peringkat: 6, kelompok: "cangar" as IdKelompok, poin: 130 },
  ],
} as const;
