/*
 * WAM Wrapped untuk peserta contoh Rani Wijaya. Sumber: desain 27 Wrapped (urutan kartu 01 sampai 11,
 * kartu bagikan, Beranda, notifikasi, pengantar, admin) dan 06 Layar peserta (Wrapped 1 dan 3, versi lama,
 * tidak dipakai). Teks dan angka persis seperti di desain. Kartu Kuis hanya muncul bila kuis dimainkan dan
 * panitia memasukkannya ke klasemen (catatan 80796), jadi tidak ada di urutan contoh ini.
 */

export type JenisKartuWrapped =
  | "pembuka" | "foto" | "kehadiran" | "hari-ramai" | "momen" | "misi" | "jejak-karbon"
  | "game-kelompok" | "klasemen" | "award-night" | "salam-bod" | "penutup";

/** Latar kartu: kv = latar merah key visual Shaping Tomorrow (gambar dari tema, bukan foto). */
export type LatarKartu = "kv" | "krem" | "peach";

/** Baris kecil di dalam kartu (label, isi, keterangan). */
export type BarisKartu = { label: string; isi: string; keterangan?: string; sesi?: string; orang?: string };

export type KartuWrapped = {
  id: string;
  /** Id frame desain sumber. */
  frame: number;
  jenis: JenisKartuWrapped;
  latar: LatarKartu;
  /** Label kecil kapital di atas judul. */
  label: string;
  /** Judul; "/" di desain adalah pindah baris, ditulis sebagai "\n". */
  judul: string;
  /** Angka besar seperti tampil, mis. "3.859". */
  angka?: string;
  /** Teks tepat di bawah angka besar. */
  satuan?: string;
  teks: string[];
  baris?: BarisKartu[];
  /** URL foto di /dev/wam2026-ui/. */
  foto?: string[];
  aksi?: string[];
};

const F = "/dev/wam2026-ui/";

/** Kaki kartu di semua kartu kecuali pembuka dan penutup. */
export const KAKI_WRAPPED = "Shaping Tomorrow  ·  5 sampai 8 Januari 2027";

/** 16 sesi absen untuk kartu Kehadiran, baca dari kiri atas: true = hadir. Dua kotak kosong (ke-6 dan ke-12). */
export const KOTAK_HADIR_RANI: boolean[] = [
  true, true, true, true, true, false, true, true,
  true, true, true, false, true, true, true, true,
];

/** Batang kartu Hari paling ramai. */
export const BATANG_HARI_RAMAI = [
  { hari: "Sel", nilai: 9 },
  { hari: "Rab", nilai: 21 },
  { hari: "Kam", nilai: 12 },
  { hari: "Jum", nilai: 5 },
] as const;

/** Ubin Mozaik 6 kolom x 4 baris di kartu Klasemen akhir; nama berkas wrapped-<baris><kolom>.jpg. */
export const UBIN_MOZAIK_WRAPPED: string[] = [0, 1, 2, 3].flatMap((b) => [0, 1, 2, 3, 4, 5].map((k) => `${F}wrapped-${b}${k}.jpg`));

export const WRAPPED_RANI: KartuWrapped[] = [
  // 11642 Wrapped 01 / Pembuka
  {
    id: "pembuka", frame: 11642, jenis: "pembuka", latar: "kv",
    label: "5 SAMPAI 8 JANUARI 2027  ·  KOTA BATU", judul: "WAM\nWrapped",
    teks: ["Rani Wijaya", "Empat hari WAM, dirangkum untukmu."], aksi: ["Ketuk untuk mulai"],
  },
  // 11611 Wrapped 02 / Foto
  {
    id: "foto", frame: 11611, jenis: "foto", latar: "krem",
    label: "WAM WRAPPED  ·  FOTO", judul: "Kamu mengambil", angka: "8", satuan: "foto selama empat hari",
    teks: ["Tersebar di 4 sesi, rata-rata 2 foto per sesi."],
    foto: [`${F}foto-wrapped-1.jpg`, `${F}foto-wrapped-2.jpg`, `${F}foto-wrapped-3.jpg`],
  },
  // 11675 Wrapped 03 / Kehadiran
  {
    id: "kehadiran", frame: 11675, jenis: "kehadiran", latar: "krem",
    label: "WAM WRAPPED  ·  KEHADIRAN", judul: "Hadir di 14 dari 16 sesi",
    teks: ["Satu kotak, satu sesi. Kotak kosong: tidak hadir."],
    baris: [
      { label: "Sesi pertamamu", isi: "Guess the Spot · Sesi 1", keterangan: "Sel 5 Jan  ·  10.31", sesi: "h1-gts-1" },
      { label: "Sesi terakhirmu", isi: "Debrief", keterangan: "Jum 8 Jan  ·  07.02", sesi: "h4-debrief" },
      { label: "Sesi favoritmu", isi: "Pemaparan departemen", keterangan: "2 foto dan 12 reaksi darimu", sesi: "h2-pemaparan" },
    ],
  },
  // 11733 Wrapped 04 / Hari paling ramai
  {
    id: "hari-ramai", frame: 11733, jenis: "hari-ramai", latar: "peach",
    label: "WAM WRAPPED  ·  HARI PALING RAMAI", judul: "Rabu", satuan: "6 Januari 2027",
    teks: ["Hari paling aktif untukmu: 21 foto."],
  },
  // 11773 Wrapped 05 / Momen
  {
    id: "momen", frame: 11773, jenis: "momen", latar: "krem",
    label: "WAM WRAPPED  ·  MOMEN", judul: "Fotomu yang paling disukai",
    teks: ["38 reaksi"],
    baris: [
      { label: "Ditandai", isi: "11 kali", keterangan: "Teman menandaimu di foto mereka." },
      { label: "Teman di fotomu", isi: "Sari", keterangan: "Muncul bersamamu di 5 foto.", orang: "sari" },
    ],
    foto: [`${F}foto-wrapped-terbaik.jpg`],
  },
  // 11810 Wrapped 06 / Misi
  {
    id: "misi", frame: 11810, jenis: "misi", latar: "kv",
    label: "WAM WRAPPED  ·  MISI", judul: "Kelompokmu\nmengumpulkan", angka: "320", satuan: "POIN",
    teks: ["Misi: Paralayang ke-2 dari 6 kelompok", "4 dari 13 misi berhasil"],
    baris: [{ label: "Misi paling berkesan  ·  +90", isi: "Foto kelompok lengkap" }],
  },
  // 11839 Wrapped 07 / Jejak karbon
  {
    id: "jejak-karbon", frame: 11839, jenis: "jejak-karbon", latar: "kv",
    label: "WAM WRAPPED  ·  JEJAK KARBON", judul: "Jejak karbonmu", angka: "129", satuan: "kg CO₂e",
    teks: ["Sekitar rata-rata peserta", "Perkiraan. Dihitung dari tiket, kamar, makan, dan perangkat."],
    baris: [
      { label: "Kamu", isi: "129 kg" },
      { label: "Rata-rata peserta", isi: "130 kg" },
    ],
  },
  // 70027 Wrapped 08 / Game kelompok
  {
    id: "game-kelompok", frame: 70027, jenis: "game-kelompok", latar: "krem",
    label: "WAM WRAPPED  ·  GAME KELOMPOK", judul: "Game Paralayang",
    teks: [],
    baris: [
      { label: "Guess the Spot", isi: "836", keterangan: "Peringkat 3 dari 6 kelompok" },
      { label: "Karaoke Battle", isi: "923", keterangan: "Peringkat 2 dari 6 kelompok" },
      { label: "Night Bingo", isi: "1.125", keterangan: "Peringkat 3 dari 6 kelompok" },
      { label: "Wahana Jatim Park 1", isi: "655", keterangan: "Peringkat 1 dari 6 kelompok" },
    ],
  },
  // 11879 Wrapped 08b / Klasemen akhir dan Mozaik
  {
    id: "klasemen", frame: 11879, jenis: "klasemen", latar: "krem",
    label: "WAM WRAPPED  ·  KLASEMEN", judul: "Klasemen akhir", angka: "3.859",
    satuan: "poin dari empat game dan Misi kelompok",
    teks: ["Klasemen WAM  ·  Paralayang", "Peringkat 3 dari 6 kelompok", "+1.672 poin WLM", "Poin pribadi ditambah bagian bonus kelompok"],
    baris: [{ label: "Mozaik", isi: "8 foto kamu di Mozaik", keterangan: "dari 1.200 foto di Mozaik WAM" }],
    foto: UBIN_MOZAIK_WRAPPED,
    aksi: ["Lihat rincian"],
  },
  // 11938 Wrapped 09 / Award Night
  {
    id: "award-night", frame: 11938, jenis: "award-night", latar: "krem",
    label: "WAM WRAPPED  ·  AWARD NIGHT", judul: "Award Night-mu", angka: "18.00", satuan: "WIB  ·  Aula Utama",
    teks: ["Kamis, 7 Januari 2027", "Kamu hadir di Award Night"],
    baris: [{ label: "Nomor undangan", isi: "017 / 060" }],
  },
  // 11968 Wrapped 10 / Salam dari BOD (siap)
  {
    id: "salam-bod", frame: 11968, jenis: "salam-bod", latar: "krem",
    label: "WAM WRAPPED  ·  SALAM DARI BOD", judul: "Ada yang ingin menyapamu",
    teks: ["Salam dari Direksi Werkudara, 48 detik. Ketuk untuk memutar. Video memakai teks."],
    baris: [{ label: "0:00", isi: "0:48" }],
    aksi: ["Baca ucapan tertulis"],
  },
  // 12110 Wrapped 11 / Penutup
  {
    id: "penutup", frame: 12110, jenis: "penutup", latar: "kv",
    label: "WAM WRAPPED  ·  PENUTUP", judul: "Sampai jumpa, Rani",
    teks: ["Terima kasih untuk empat harinya."], aksi: ["Bagikan kartuku", "Ulangi cerita", "Selesai"],
  },
];

// 12071, 12033, 12003 keadaan kartu Salam dari BOD
export const SALAM_BOD_KEADAAN = {
  offline: { pesan: "Tanpa internet. Video belum bisa diputar.", teks: "Video bisa diputar lagi saat tersambung." },
  memuat: { pesan: "Memuat", teks: "Memuat video. Kalau terlalu lama, baca ucapan tertulisnya." },
  belumTersedia: {
    pesan: "Video ucapan belum tersedia. Ini ucapan tertulisnya.",
    label: "Ucapan tertulis",
    ucapan: "Terima kasih sudah jadi bagian WAM.",
    dari: "Direksi Werkudara",
    teks: "Videonya muncul di kartu ini begitu tersedia.",
  },
} as const;

// 12153 Sheet Bagikan kartuku dan 12136 Kartu bagikan 9:16
export const KARTU_BAGIKAN = {
  sheet: { judul: "Bagikan kartuku", teks: "Gambar berisi namamu dan tiga angkamu.", aksi: ["Bagikan", "Simpan gambar"] },
  label: "WAM WRAPPED",
  nama: "Rani Wijaya",
  angka: [
    { nilai: "8", label: "Foto" },
    { nilai: "14", label: "Sesi" },
    { nilai: "3.859", label: "Poin kelompok" },
  ],
  kaki: KAKI_WRAPPED,
} as const;

// 12193 Beranda / WAM Wrapped dibuka dan 12291 Notifikasi layar kunci
export const WRAPPED_DIBUKA = {
  jam: "21.05",
  beranda: {
    sapaan: "SELAMAT MALAM",
    status: "Acara selesai  ·  Kota Batu",
    label: "WAM Wrapped",
    judul: "WAM Wrapped sudah dibuka",
    teks: "Foto, sesi, dan poinmu dalam satu cerita.",
    aksi: "Lihat ceritamu",
  },
  notifikasi: {
    tanggal: "Jumat, 8 Januari",
    judul: "WAM Wrapped sudah dibuka",
    teks: "Rani, rangkuman empat harimu siap dilihat.",
  },
} as const;

// 12304 Pengantar, 12322 Tidak ikut, 12352 data sedikit, 12379 memuat, 12412 offline
export const WRAPPED_PENGANTAR = {
  label: "RANGKUMAN PRIBADIMU",
  judul: "WAM Wrapped",
  teks: "Foto, sesi, permainan timmu, dan Award Night dalam satu cerita. Sekitar satu menit.",
  privasi: "Hanya kamu yang melihat angkamu. Angka kelompok dan rombongan ditampilkan tanpa nama.",
  aksi: "Mulai cerita",
  tolak: "Tidak ikut WAM Wrapped",
  sheetTolak: {
    judul: "Tidak ikut WAM Wrapped?",
    teks: "Ceritamu tidak akan dibuat. Kamu bisa mengubahnya lagi dari Saya.",
    aksi: "Tidak ikut",
    batal: "Kembali",
  },
  tanpaFoto: {
    judul: "Belum ada foto darimu",
    teks: "Kartu foto kita lewati di ceritamu. Foto dari acara tetap ada di Momen.",
    aksi: "Lihat kartu berikutnya",
  },
  memuat: "Menyiapkan ceritamu",
  offline: { pesan: "Tanpa internet.", judul: "Ceritamu belum bisa dibuka", teks: "Periksa sambungan internetmu, lalu coba lagi.", aksi: "Coba lagi" },
} as const;

// 12441 Admin / Buka Wrapped
export const WRAPPED_ADMIN = {
  label: "PANITIA  ·  WAM WRAPPED",
  judul: "Buka Wrapped",
  teks: "Rangkuman pribadi peserta, dibuka setelah acara selesai.",
  sakelar: "Buka Wrapped untuk peserta",
  teksSakelar: "Saat dinyalakan, peserta yang ikut mendapat notifikasi dan kartu di Beranda.",
  status: "Belum dibuka",
  peserta: 60,
  ikut: 57,
  tidakIkut: 3,
  catatan: "Peserta yang tidak ikut tidak dihitung. Foto dari fotografer luar tidak masuk hitungan per orang.",
  pratinjau: {
    label: "Pratinjau",
    judul: "Kartu pembuka untuk Rani",
    teks: "Contoh satu peserta. Kartu lain mengikuti data masing-masing dan dilewati bila datanya kosong.",
  },
} as const;

// 12193 Beranda / WAM Wrapped dibuka (keadaan demo Sesudah acara). Peringkat di kartu Misi diberi label "Misi"
// supaya tidak terbaca sebagai peringkat klasemen (klasemen: ke-3).
export const BERANDA_WRAPPED = {
  salam: "SELAMAT MALAM",
  label: "Acara selesai  ·  Kota Batu",
  kartuLabel: "WAM Wrapped",
  kartuJudul: "WAM Wrapped sudah dibuka",
  kartuIsi: "Foto, sesi, dan poinmu dalam satu cerita.",
  kartuTombol: "Lihat ceritamu",
  misiSatuan: "POIN",
  misiRingkas: "Misi ke-2 dari 6 kelompok  ·  4 dari 13 misi",
  momenJumlah: "12 baru",
  momenIsi: "Sari mengunggah di Aula Utama, 2 mnt lalu",
};
