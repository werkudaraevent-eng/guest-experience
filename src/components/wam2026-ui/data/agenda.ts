import type { ButirCeklis, HariAcara, Sesi } from "./types";

/*
 * Event dan agenda. Sumber: desain 08 Agenda (frame Hari 1 sampai 4 dan tab H-3), 09 Detail sesi,
 * 10 Ceklis. Jam, tempat, jenis, suhu, dan ikon cuaca per baris persis seperti di desain.
 */

export const EVENT = {
  nama: "WAM 2026",
  tema: "Shaping Tomorrow",
  /** Header label di layar: kapital, jarak huruf lebar. */
  headerLabel: "SHAPING TOMORROW",
  kota: "Kota Batu",
  tanggalMulai: "2027-01-05",
  tanggalSelesai: "2027-01-08",
  jumlahHari: 4,
  jumlahPeserta: 60,
  jumlahKelompok: 6,
} as const;

export const HARI: HariAcara[] = [
  { nomor: 0, tab: "H-3", subTab: "2 Jan", tanggal: "Sab, 2 Jan", jamSekarang: "08.20", cuaca: null },
  {
    nomor: 1, tab: "5", subTab: "Sel Jan", tanggal: "Sel, 5 Jan", jamSekarang: "10.20",
    cuaca: { ikon: "cloud-lightning", kondisi: "Batu sore dan malam: hujan ringan", suhu: "18 sampai 19°C  ·  peluang hujan 90%", catatan: "Petir mungkin sekitar 18.00, reda sekitar 20.00" },
  },
  {
    nomor: 2, tab: "6", subTab: "Rab Jan", tanggal: "Rab, 6 Jan", jamSekarang: "08.20",
    cuaca: { ikon: "cloud-rain", kondisi: "Berawan, hujan sore", suhu: "18 sampai 24°C  ·  peluang hujan 70%", catatan: "Hujan diperkirakan mulai sekitar 14.00" },
  },
  {
    nomor: 3, tab: "7", subTab: "Kam Jan", tanggal: "Kam, 7 Jan", jamSekarang: "10.45",
    cuaca: { ikon: "cloud", kondisi: "Berawan", suhu: "18 sampai 24°C  ·  peluang hujan 40%", catatan: "Berawan sepanjang hari" },
  },
  {
    nomor: 4, tab: "8", subTab: "Jum Jan", tanggal: "Jum, 8 Jan", jamSekarang: "07.20",
    cuaca: { ikon: "sun", kondisi: "Cerah", suhu: "18 sampai 25°C  ·  peluang hujan 10%", catatan: "Cerah sampai siang, berawan mulai sekitar 13.00" },
  },
];

const BAWA_UMUM = { dressCode: ["Kaos WAM"], bawa: ["Laptop dan buku catatan"] };
const ceklis = (prefix: string, teks: string[], tercentang = 0): ButirCeklis[] =>
  teks.map((t, i) => ({ id: `${prefix}-${i + 1}`, teks: t, tercentang: i < tercentang }));

/** Ceklis tab H-3: 2 dari 5 tercentang (desain 10, Ceklis persiapan berangkat). */
export const CEKLIS_PERSIAPAN = ceklis("persiapan", [
  "Jaket dan baju tebal", "Perlengkapan ibadah", "Baju tema dari panitia", "Obat pribadi dan tumbler", "KTP dan tiket digital",
], 2);

/** Ceklis Siapkan untuk Award Night: 0 dari 5 (desain 09, Detail sesi dengan ceklis). */
export const CEKLIS_AWARD = ceklis("award", [
  "Siapkan pakaian batik", "Siapkan sepatu", "Isi daya HP", "Unggah foto ke Momen", "Tiba tepat waktu",
]);

/** Ceklis kecil 0/2 yang tampil di Check-in hotel Hari 1. */
export const CEKLIS_CHECKIN = ceklis("checkin", ["Ambil kunci kamar di lobi", "Simpan koper di kamar"]);

export const SESI: Sesi[] = [
  // Tab H-3
  {
    id: "h0-persiapan", hari: 0, mulai: "2 Jan", judul: "Persiapan berangkat", tempat: "Di rumah · selesaikan sebelum 4 Januari",
    jenis: "Persiapan", cuaca: { ikon: "cloud-sun", suhu: 19 }, absen: false, deskripsi: "Selesaikan sebelum 4 Januari.", ceklis: CEKLIS_PERSIAPAN,
    waktuDetail: "Sab, 2 Jan · H-3",
  },
  // Hari 1, Sel 5 Jan (berangkat)
  { id: "h1-kumpul", hari: 1, mulai: "09.00", selesai: "10.00", judul: "Kumpul di stasiun", tempat: "Stasiun Tugu Yogyakarta", jenis: "Perjalanan", cuaca: { ikon: "cloud-sun", suhu: 27 }, absen: false },
  { id: "h1-kereta", hari: 1, mulai: "10.00", selesai: "17.00", judul: "Kereta ke Malang", tempat: "Gerbong 5 · Kursi 12A", jenis: "Perjalanan", cuaca: { ikon: "cloud-sun", suhu: 19 }, absen: false },
  {
    id: "h1-gts-1", hari: 1, mulai: "10.30", selesai: "10.50", judul: "Guess the Spot · Sesi 1", tempat: "Kereta ke Malang", jenis: "Game", cuaca: { ikon: "cloud-sun", suhu: 19 },
    absen: false, game: "guess-the-spot", waktuDetail: "Sel, 5 Jan · Sesi 1 10.30, Sesi 2 15.30",
  },
  {
    id: "h1-gts-2", hari: 1, mulai: "15.30", selesai: "15.50", judul: "Guess the Spot · Sesi 2", tempat: "Kereta ke Malang", jenis: "Game", cuaca: { ikon: "cloud-sun", suhu: 19 },
    absen: false, game: "guess-the-spot", waktuDetail: "Sel, 5 Jan · Sesi 1 10.30, Sesi 2 15.30",
  },
  { id: "h1-tiba", hari: 1, mulai: "17.00", judul: "Tiba di Stasiun Malang", tempat: "Lalu bus ke hotel", jenis: "Perjalanan", cuaca: { ikon: "cloud-rain", suhu: 22 }, absen: false },
  { id: "h1-checkin", hari: 1, mulai: "17.30", judul: "Check-in hotel", tempat: "Hotel · Kota Batu", jenis: "Jeda", cuaca: { ikon: "cloud-rain", suhu: 19 }, absen: false, ceklis: CEKLIS_CHECKIN },
  { id: "h1-welcome", hari: 1, mulai: "18.30", judul: "Welcome Experience", tempat: "Taman belakang", jenis: "Sesi", cuaca: { ikon: "cloud-lightning", suhu: 18 }, absen: false },
  { id: "h1-dinner", hari: 1, mulai: "19.00", judul: "Dinner Experience", tempat: "Restoran hotel", jenis: "Makan", cuaca: { ikon: "cloud-rain", suhu: 18 }, absen: false },
  { id: "h1-opening", hari: 1, mulai: "20.00", judul: "Opening dan introduction", tempat: "Aula Utama · lantai 1", jenis: "Sesi", cuaca: { ikon: "cloud", suhu: 18 }, absen: false },
  { id: "h1-gratitude", hari: 1, mulai: "20.15", judul: "Wall of Gratitude", tempat: "Aula Utama · lantai 1", jenis: "Sesi", cuaca: { ikon: "cloud", suhu: 18 }, absen: false },
  { id: "h1-closing", hari: 1, mulai: "21.00", judul: "Closing session", tempat: "Aula Utama · lantai 1", jenis: "Sesi", cuaca: { ikon: "cloud-moon", suhu: 18 }, absen: false },
  { id: "h1-sleep", hari: 1, mulai: "21.15", judul: "Deep Sleep Ritual", tempat: "Kamar · teh hangat dan kartu tidur", jenis: "Sesi", cuaca: { ikon: "cloud-moon", suhu: 18 }, absen: false },
  { id: "h1-rest", hari: 1, mulai: "21.30", selesai: "23.59", judul: "Rest dan recharge", tempat: "Kamar peserta", jenis: "Jeda", cuaca: { ikon: "cloud-moon", suhu: 18 }, absen: false },
  // Hari 2, Rab 6 Jan
  { id: "h2-sarapan", hari: 2, mulai: "07.00", judul: "Sarapan", tempat: "Restoran lantai 1", jenis: "Makan", cuaca: { ikon: "cloud", suhu: 19 }, absen: false },
  {
    id: "h2-pemaparan", hari: 2, mulai: "08.00", selesai: "12.00", judul: "Pemaparan departemen", tempat: "Aula Utama · lantai 1", jenis: "Sesi", cuaca: { ikon: "cloud", suhu: 21 },
    absen: true, deskripsi: "Setiap departemen memaparkan hasil 2026 dan rencana 2027.", ...BAWA_UMUM,
  },
  { id: "h2-makan-siang", hari: 2, mulai: "12.00", judul: "Makan siang", tempat: "Restoran lantai 1", jenis: "Makan", cuaca: { ikon: "cloud-sun", suhu: 24 }, absen: false },
  { id: "h2-sesi-kelompok", hari: 2, mulai: "14.00", judul: "Sesi kelompok", tempat: "Ruang Melati", jenis: "Sesi", cuaca: { ikon: "cloud-rain", suhu: 22 }, absen: false },
  { id: "h2-rehat", hari: 2, mulai: "16.00", judul: "Rehat kopi", tempat: "Lobi timur", jenis: "Makan", cuaca: { ikon: "cloud-rain", suhu: 20 }, absen: false },
  { id: "h2-bingo", hari: 2, mulai: "19.30", selesai: "21.00", judul: "Night Bingo", tempat: "Batu Night Spectacular", jenis: "Game", cuaca: { ikon: "cloud-sun", suhu: 19 }, absen: false, game: "night-bingo" },
  { id: "h2-karaoke", hari: 2, mulai: "21.30", selesai: "22.30", judul: "Karaoke Battle", tempat: "Ballroom hotel", jenis: "Game", cuaca: { ikon: "cloud-sun", suhu: 19 }, absen: false, game: "karaoke-battle" },
  // Hari 3, Kam 7 Jan
  { id: "h3-sarapan", hari: 3, mulai: "06.00", judul: "Sarapan", tempat: "Restoran lantai 1", jenis: "Makan", cuaca: { ikon: "cloud", suhu: 18 }, absen: false },
  { id: "h3-kumpul", hari: 3, mulai: "08.15", judul: "Kumpul ke Jatim Park 1", tempat: "Lobi utama", jenis: "Perjalanan", cuaca: { ikon: "cloud", suhu: 21 }, absen: false },
  { id: "h3-wahana", hari: 3, mulai: "09.00", selesai: "13.00", judul: "Wahana Jatim Park 1", tempat: "Jatim Park 1", jenis: "Game", cuaca: { ikon: "cloud-sun", suhu: 19 }, absen: false, game: "wahana" },
  { id: "h3-makan-siang", hari: 3, mulai: "13.00", judul: "Makan siang", tempat: "Restoran lantai 1", jenis: "Makan", cuaca: { ikon: "cloud", suhu: 24 }, absen: false },
  { id: "h3-strategi", hari: 3, mulai: "14.00", judul: "Strategi 2027", tempat: "Aula Utama", jenis: "Sesi", cuaca: { ikon: "cloud", suhu: 24 }, absen: false },
  { id: "h3-workshop", hari: 3, mulai: "15.00", judul: "Workshop lintas tim", tempat: "Ruang Melati dan Mawar", jenis: "Sesi", cuaca: { ikon: "cloud", suhu: 24 }, absen: false },
  {
    id: "h3-siapkan-award", hari: 3, mulai: "16.00", judul: "Siapkan untuk Award Night", tempat: "Kamarmu", jenis: "Persiapan", cuaca: { ikon: "cloud-moon", suhu: 18 },
    absen: false, ceklis: CEKLIS_AWARD,
  },
  { id: "h3-award", hari: 3, mulai: "18.00", selesai: "22.00", judul: "Award Night", tempat: "Aula Utama", jenis: "Sesi", cuaca: { ikon: "cloud-moon", suhu: 19 }, absen: false },
  // Hari 4, Jum 8 Jan
  { id: "h4-sarapan", hari: 4, mulai: "06.00", judul: "Sarapan", tempat: "Restoran lantai 1", jenis: "Makan", cuaca: { ikon: "sun", suhu: 18 }, absen: false },
  { id: "h4-debrief", hari: 4, mulai: "07.00", judul: "Debrief", tempat: "Aula Utama", jenis: "Sesi", cuaca: { ikon: "sun", suhu: 18 }, absen: false },
  { id: "h4-bebas", hari: 4, mulai: "08.00", judul: "Waktu bebas", tempat: "Hotel · Kota Batu", jenis: "Jeda", cuaca: { ikon: "sun", suhu: 21 }, absen: false },
  { id: "h4-checkout", hari: 4, mulai: "09.00", judul: "Check-out hotel", tempat: "Lobi", jenis: "Jeda", cuaca: { ikon: "sun", suhu: 21 }, absen: false },
  { id: "h4-malang", hari: 4, mulai: "10.00", judul: "Waktu bebas di Malang", tempat: "Kota Malang", jenis: "Jeda", cuaca: { ikon: "sun", suhu: 23 }, absen: false },
  { id: "h4-pulang", hari: 4, mulai: "14.00", judul: "Persiapan pulang", tempat: "Stasiun Malang", jenis: "Perjalanan", cuaca: { ikon: "sun", suhu: 23 }, absen: false },
  { id: "h4-kereta", hari: 4, mulai: "15.00", selesai: "20.37", judul: "Kereta ke Yogyakarta", tempat: "Tiba sekitar 20.37", jenis: "Perjalanan", cuaca: { ikon: "sun", suhu: 23 }, absen: false },
];

/** Sesi satu hari, urut jam. */
export function sesiHari(hari: number): Sesi[] {
  return SESI.filter((s) => s.hari === hari);
}

export function cariSesi(id: string): Sesi | undefined {
  return SESI.find((s) => s.id === id);
}

export function cariHari(nomor: number): HariAcara {
  return HARI.find((h) => h.nomor === nomor) ?? HARI[0];
}
