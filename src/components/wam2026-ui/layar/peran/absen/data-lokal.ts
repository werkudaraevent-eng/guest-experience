/*
 * Data lokal absen yang belum ada di data/peran.ts. Angka dan teks persis desain halaman 28 (absen tablet)
 * dan 29 (absen HP). Orang dirujuk dengan id orang.ts. Geometri wajah = posisi di area kamera desain
 * (812 x 560 px): tidak ada kamera asli, pratinjau digambar dari bentuk ini.
 */

/** 42590 Mulai: wajah yang sudah terdaftar di WG People. */
export const WAJAH_TERDAFTAR = 57;

/** Info sesi tablet tanpa status (status ditambah di layar: dibuka, belum dibuka, ditutup). */
export const INFO_SESI_TABLET = "Rab 08.00 sampai 12.00";

/** 43139 Absen belum dibuka dan 43187 Absen sudah ditutup. */
export const ABSEN_BELUM_DIBUKA = { hadir: 0, judul: "Absen belum dibuka", isi: "Dibuka 07.30", catatanManual: "Catat hadir bisa setelah absen dibuka." };
export const ABSEN_DITUTUP = { hadir: 56, judul: "Absen sudah ditutup", isi: "Ditutup 12.30. Catat manual masih bisa untuk koreksi." };

/** 42590 Yang perlu diketahui. */
export const PERLU_DIKETAHUI = [
  "Tidak ada pemeriksaan gerakan di mode ini, jadi foto wajah yang diarahkan ke kamera bisa terbaca. Panitia berdiri di dekat tablet.",
  "Gambar kamera tidak pernah keluar dari tablet. Yang dikirim hanya angka wajah, dan angka itu tidak disimpan.",
  "Wajah yang belum terdaftar, atau yang tidak terbaca, dicatat lewat Catat manual.",
  "Wajah yang mirip dua orang tidak dicatat sebagai siapa pun.",
];

/** Galat kamera (43259, 47609, 47537, 47465). */
export const GALAT_KAMERA = {
  "izin-ditolak": { judul: "Izin kamera ditolak", isi: "Izinkan kamera untuk situs ini di pengaturan browser, lalu coba lagi. Sementara itu, pakai Catat manual." },
  browser: { judul: "Browser ini tidak bisa membuka kamera", isi: "Buka halaman ini di Chrome atau Safari yang terbaru. Sementara itu, pakai Catat manual." },
  "kamera-dipakai": { judul: "Kamera sedang dipakai", isi: "Tutup aplikasi lain yang memakai kamera, lalu coba lagi." },
  "kamera-tidak-ada": { judul: "Kamera tidak ditemukan", isi: "Tablet ini tidak punya kamera yang bisa dibuka. Coba kamera yang lain, atau pakai Catat manual." },
} as const;
export type JenisGalatKamera = keyof typeof GALAT_KAMERA;

/** 43331 Offline: wajah yang terbaca menunggu sinyal. */
export const OFFLINE_TABLET = {
  judul: "Tidak ada sinyal",
  isi: "Wajah yang terbaca disimpan di tablet dan dikirim saat sinyal kembali.",
  menunggu: 3,
  antre: [
    { orang: "nina", jam: "08.09" },
    { orang: "budi", jam: "08.07" },
    { orang: "laras", jam: "08.04" },
  ],
};

/* ------------------------------- Wajah di kamera ------------------------------- */

export type Kotak = [x: number, y: number, w: number, h: number];
export type WarnaWajah = "kuning" | "biru" | "rose" | "hijau";
/**
 * dikenali: kotak dan label primary, nama orang. sudah-hadir: label primary-container.
 * Sisanya kotak text-2 dan label putih dengan ikon dan teks.
 */
export type JenisWajah = "dikenali" | "sudah-hadir" | "tidak-dikenali" | "membaca" | "belum-terdaftar" | "belum-yakin" | "menunggu";
export type Wajah = { badan: Kotak; kepala: Kotak; kotak: Kotak; label: { x: number; y: number; w: number }; warna: WarnaWajah; jenis: JenisWajah; orang?: string };

/** 42752 Pindai, tiga wajah. */
const TIGA_WAJAH: Wajah[] = [
  { badan: [-19, 326, 285, 252], kepala: [62, 135, 124, 184], kotak: [40, 120, 168, 214], label: { x: 40, y: 344, w: 208 }, warna: "kuning", jenis: "dikenali", orang: "sari" },
  { badan: [226, 307, 312, 276], kepala: [314, 97, 136, 202], kotak: [290, 80, 184, 236], label: { x: 290, y: 326, w: 250 }, warna: "biru", jenis: "dikenali", orang: "surya" },
  { badan: [483, 350, 278, 246], kepala: [561, 165, 121, 178], kotak: [540, 150, 164, 208], label: { x: 540, y: 368, w: 260 }, warna: "rose", jenis: "tidak-dikenali" },
];

/** 42834 Banyak wajah sekaligus. */
const BANYAK_WAJAH: Wajah[] = [
  { badan: [-21, 194, 217, 192], kepala: [41, 51, 94, 137], kotak: [24, 40, 128, 160], label: { x: 24, y: 210, w: 176 }, warna: "hijau", jenis: "dikenali", orang: "nina" },
  { badan: [237, 194, 217, 192], kepala: [299, 51, 94, 137], kotak: [282, 40, 128, 160], label: { x: 282, y: 210, w: 176 }, warna: "kuning", jenis: "dikenali", orang: "budi" },
  { badan: [495, 194, 217, 192], kepala: [557, 51, 94, 137], kotak: [540, 40, 128, 160], label: { x: 540, y: 210, w: 250 }, warna: "biru", jenis: "sudah-hadir", orang: "laras" },
  { badan: [85, 444, 217, 192], kepala: [147, 301, 94, 137], kotak: [130, 290, 128, 160], label: { x: 130, y: 460, w: 176 }, warna: "rose", jenis: "dikenali", orang: "dimas" },
  { badan: [385, 444, 217, 192], kepala: [447, 301, 94, 137], kotak: [430, 290, 128, 160], label: { x: 430, y: 460, w: 260 }, warna: "hijau", jenis: "membaca" },
];

/** 42930 Wajah tidak dikenali dan 43002 Belum yakin: satu wajah di tengah. */
const SATU_WAJAH = (warna: WarnaWajah, jenis: JenisWajah): Wajah[] => [
  { badan: [230, 322, 340, 300], kepala: [326, 98, 148, 216], kotak: [300, 80, 200, 252], label: { x: 300, y: 342, w: 260 }, warna, jenis },
];

/** 43331 Offline: satu dikenali, dua menunggu sinyal. */
const WAJAH_OFFLINE: Wajah[] = [
  { badan: [-35, 376, 285, 252], kepala: [46, 185, 124, 184], kotak: [24, 170, 168, 214], label: { x: 24, y: 394, w: 260 }, warna: "kuning", jenis: "menunggu" },
  { badan: [228, 367, 312, 276], kepala: [316, 157, 136, 202], kotak: [292, 140, 184, 236], label: { x: 292, y: 386, w: 224 }, warna: "biru", jenis: "dikenali", orang: "sari" },
  { badan: [483, 380, 278, 246], kepala: [561, 195, 121, 178], kotak: [540, 180, 164, 208], label: { x: 540, y: 398, w: 260 }, warna: "hijau", jenis: "menunggu" },
];

export const WAJAH = {
  "tiga-wajah": TIGA_WAJAH,
  "banyak-wajah": BANYAK_WAJAH,
  "tidak-dikenali": SATU_WAJAH("rose", "belum-terdaftar"),
  "belum-yakin": SATU_WAJAH("biru", "belum-yakin"),
  offline: WAJAH_OFFLINE,
} as const;

/** Petunjuk di bawah area kamera. */
export const PETUNJUK_KAMERA = {
  "tidak-dikenali": "Wajah ini belum dikenali. Belum terdaftar? Pakai Catat manual.",
  "belum-yakin": "Mirip dua orang, jadi tidak dicatat. Hadapkan lagi, atau pakai Catat manual.",
  "tidak-ada-wajah": "Hadapkan wajah ke kamera",
} as const;
