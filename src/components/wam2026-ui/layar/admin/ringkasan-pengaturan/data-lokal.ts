import type { IconName } from "../../../ui/Ikon";
import { FOTOGRAFER_ADMIN, RINGKASAN_ADMIN, type FotograferAdmin } from "../../../data/peran";

/*
 * Data dummy layar admin desain 33 (Ringkasan, Pengaturan, Fotografer, Peta sekitar hotel, Jejak karbon admin)
 * yang belum ada di data/. Teks dan angka persis desain. Orang dirujuk dengan id orang.ts.
 */

/* ------------------------------- Ringkasan ------------------------------- */

/**
 * Kartu "Semua bagian" (57349): ikon desain dan tujuan tautan tiap bagian. Teks dari RINGKASAN_ADMIN.kartu.
 * `pola: null` = layarnya belum dibuat: kartu tetap tampil sebagai info, tanpa tautan.
 */
const TUJUAN_BAGIAN: Record<string, { ikon: IconName; pola: string | null }> = {
  Pengaturan: { ikon: "gear-six", pola: "pengaturan" },
  Kelompok: { ikon: "users-three", pola: "kelompok" },
  "Panitia WAM": { ikon: "users-three", pola: "panitia-wam" },
  "Modul acara": { ikon: "sliders-horizontal", pola: "modul-acara/kuis-live" },
  "Isi acara": { ikon: "calendar-blank", pola: "isi-acara" },
  "Modul acara · Silent Meeting": { ikon: "speaker-simple-slash", pola: null },
  "Isi acara · Kamar": { ikon: "buildings", pola: "isi-acara/kamar" },
  "Modul acara · Kuis live": { ikon: "play", pola: "modul-acara/kuis-live" },
  "Isi acara · Perjalanan": { ikon: "bus", pola: "isi-acara/perjalanan" },
  Misi: { ikon: "target", pola: "misi" },
  "Isi acara · Panduan": { ikon: "file-text", pola: "isi-acara/panduan" },
  Fotografer: { ikon: "camera", pola: "fotografer" },
  "Isi acara · Info acara": { ikon: "info", pola: "isi-acara/info-acara" },
  "Peta sekitar hotel": { ikon: "map-pin", pola: "peta-sekitar-hotel" },
};

export type BagianRingkasan = { judul: string; keterangan: string; ikon: IconName; pola: string | null };

/** Dua kolom seperti desain: kolom kiri Pengaturan sampai Info acara, kanan Kelompok sampai Peta. */
export const BAGIAN_RINGKASAN: { kiri: BagianRingkasan[]; kanan: BagianRingkasan[] } = (() => {
  const semua = RINGKASAN_ADMIN.kartu.map((k) => ({ judul: k.judul, keterangan: k.keterangan ?? "", ...TUJUAN_BAGIAN[k.judul] }));
  return { kiri: semua.filter((_, i) => i % 2 === 0), kanan: semua.filter((_, i) => i % 2 === 1) };
})();

// 57548 Ringkasan · Belum ada acara
export const RINGKASAN_BELUM_ADA = {
  keterangan: "Aplikasi selama acara WAM.",
  peringatan: "Panitia WAM menunggu migrasi 202611200603 (admin_wam_acara). Sampai itu WAM 2026 belum punya panitia, dan hanya super admin yang bisa membuka WAM.",
  angka: [
    { label: "Mode acara", nilai: "Pra WAM", keterangan: "WAM 2026 belum dibuka" },
    { label: "Modul aktif", nilai: "0", keterangan: "Belum ada modul" },
    { label: "Panitia WAM", nilai: "0", keterangan: "Menunggu migrasi" },
    { label: "Penguji", nilai: "0", keterangan: "Di luar Panitia WAM" },
  ],
};

/* ------------------------------- Pengaturan ------------------------------ */

export const PENGATURAN = {
  keterangan: "Aplikasi selama acara WAM 2026, tersembunyi sampai modenya diubah di sini.",
  info: "WAM 2026 tersembunyi di aplikasi sampai super admin menampilkannya (Super admin → Halaman utama). Selama itu /wam selalu membuka Pra WAM, dan notifikasi WAM 2026 hanya sampai ke penguji (daftar di bawah dan Panitia WAM). Admin ini tetap terbuka, dan mode acara tetap berlaku untuk tautan langsung /wam/acara.",
  mode: [
    { id: "pra", judul: "Pra WAM (bawaan)", keterangan: "Semua orang memakai Pra WAM. WAM 2026 hanya bisa dibuka penguji lewat alamatnya, untuk menyiapkan isinya." },
    { id: "uji", judul: "WAM 2026 (uji)", keterangan: "Penguji yang membuka /wam langsung masuk WAM 2026; yang lain tetap di Pra WAM dan tidak melihat WAM 2026." },
    { id: "semua", judul: "WAM 2026 (semua)", keterangan: "Semua orang yang membuka /wam masuk WAM 2026. Pra WAM tetap bisa dibuka lewat alamatnya." },
  ],
  penguji: {
    teks: "Panitia WAM selalu menjadi penguji. Tambahkan orang lain yang ikut mencoba WAM 2026; panitia dan admin Pra WAM tidak otomatis ikut.",
    /** Desain: Dedi (Operasional), Reza (Event), Hana (Kreatif). */
    awal: ["dedi", "reza", "hana"],
  },
  siapaPanitia: "Atur di Panitia WAM. Panitia dan admin Pra WAM tidak otomatis menjadi panitia acara WAM. Penguji tambahan dipilih di sini.",
  demo: {
    judul: "Mode demo (data contoh)",
    keterangan: "Menampilkan semua layar dengan data contoh untuk dicoba. Data nyata tidak diubah. Matikan sebelum acara.",
    catatan: "Saat menyala: semua modul tampil menyala (pilihan di kartu Modul tidak berubah), dan data contoh mengisi layar yang datanya masih kosong. Penguji (Panitia WAM dan daftar penguji) mendapat pilihan Lihat sebagai di Saya: Peserta, Panitia, atau BOD. Aksi saat melihat sebagai peran lain, atau selama rundown masih kosong, tidak disimpan.",
  },
  modulTeks: "Modul yang mati tidak meninggalkan jejak di aplikasi: tanpa kartu di Beranda, aksi di sesi, atau aksi lain di aplikasi.",
  temaTeks: "Warna acara, huruf judul, dan gambar KV dibaca semua layar WAM 2026. Kosong berarti tema netral. Warna yang kurang terbaca otomatis kembali ke bawaan.",
  kvTeks: "WebP, PNG, atau JPG, paling besar 4 MB.",
};

export type Modul = { id: string; judul: string; keterangan: string[]; nyala: boolean };

// 57874 Modul (keadaan awal: hanya Peta sekitar hotel menyala)
export const MODUL: Modul[] = [
  { id: "absen", judul: "Absen wajah", keterangan: ["Absen wajah di tablet; panitia bisa mencatat manual.", "Absen lewat kode QR disembunyikan di aplikasi; hanya Absen wajah yang bisa diatur di sini."], nyala: false },
  { id: "voting", judul: "Voting Awarding", keterangan: ["Kartu Beranda saat voting dibuka, aksi di sesi Awarding, persetujuan BOD.", "Disembunyikan di aplikasi untuk sementara; pengaturan tetap bisa disiapkan di sini."], nyala: false },
  { id: "silent", judul: "Silent Meeting", keterangan: ["Masukan tanpa nama, dibuka dan ditutup mengikuti jam sesinya.", "Silent Meeting dipakai di Pra WAM; nyalakan hanya bila acara WAM memang memakainya."], nyala: false },
  { id: "survei", judul: "Survei", keterangan: ["Kartu Beranda yang menaut ke kuesioner yang dipilih."], nyala: false },
  { id: "mozaik", judul: "Mozaik", keterangan: ["Tombol Mozaik di Momen: foto untuk semua menyusun tulisan acara."], nyala: false },
  { id: "karbon", judul: "Jejak karbon", keterangan: ["Kartu di Beranda, baris di Saya, dan halaman rinciannya; angka dihitung dari data acara."], nyala: false },
  { id: "kuis", judul: "Kuis live", keterangan: ["Kuis pilihan ganda bersama: soal di layar besar dan HP, tiap kelompok bermain sebagai satu tim dan skor tim adalah jumlah skor anggota. Sesi Kuis muncul di Agenda saat lobi dibuka; soal dan pengendali di Modul acara, Kuis."], nyala: false },
  { id: "ceklis", judul: "Ceklis persiapan", keterangan: ["Daftar yang dicentang peserta per agenda (mis. Persiapan berangkat), tab H-n di Agenda, dan tombol Setuju semua. Hanya pengingat: tidak memengaruhi absen."], nyala: false },
  { id: "misi", judul: "Misi dan poin", keterangan: ["Baris Misi dan poin di Saya, halaman Misi dan Peringkat; misi foto, check-in lokasi, dan sesi bernilai poin."], nyala: false },
  { id: "peta", judul: "Peta sekitar hotel", keterangan: ["Peta 3 km di sekitar hotel: makan, belanja, kesehatan, ATM, ibadah, dan wisata. Kartu di Beranda, baris di Saya, dan tautan di Detail sesi. Menyala sejak awal; titiknya diatur di Peta sekitar hotel."], nyala: true },
];

/** 57990 Modul diubah: Survei, Jejak karbon, dan Misi dan poin dinyalakan. */
export const MODUL_DIUBAH = ["survei", "karbon", "misi"];
export const PILIHAN_KUESIONER = ["Survei kepuasan WAM 2026 (/wam/kepuasan)"];

// 58114 Tema dan KV
export const TEMA = {
  warnaUtama: "#CC3206",
  warnaAksen: "#7A1A22",
  huruf: ["Montserrat (bawaan)"],
  kv: [
    { id: "splash", judul: "Splash dan Masuk", ada: true },
    { id: "kepala", judul: "Pola kepala Beranda", ada: true },
    { id: "latar", judul: "Pola latar", ada: true },
    { id: "mozaik", judul: "Huruf Mozaik", ada: false },
    { id: "ikon", judul: "Ikon aplikasi", ada: true },
  ],
  fotoKv: "/dev/wam2026-ui/kv-shaping-tomorrow.jpg",
};

/* ------------------------------- Fotografer ------------------------------ */

/** Desain 56427 menulis studio Lina "Lina Studio" (data/peran.ts: "Maya Studio"). Diikutkan desain. */
export const FOTOGRAFER_AWAL: FotograferAdmin[] = FOTOGRAFER_ADMIN.map((f) => (f.orang === "lina" ? { ...f, studio: "Lina Studio" } : f));

export const FOTOGRAFER_TEKS = {
  keterangan: "Fotografer dari luar mengunggah lewat tautan pribadi, tanpa akun WAM. Fotonya langsung tampil di Momen aplikasi WAM.",
  tambahKeterangan: "Setelah disimpan, tautan unggahnya muncul sekali untuk disalin.",
  bantuBerlaku: "Kosongkan bila tidak dibatasi. Sesudah waktu ini fotografer tidak bisa mengunggah; fotonya tetap tampil.",
  tautanPeringatan: (nama: string) => `Tautan ini hanya ditampilkan sekali. Salin sekarang dan kirim ke ${nama} lewat WhatsApp atau email.`,
  tautanCatatan: (nama: string) => `Siapa pun yang memegang tautan ini bisa mengunggah foto atas nama ${nama}. Cabut atau ganti tautannya bila bocor.`,
  tautanDasar: "https://contoh.id/wam2026/fotografer/",
  tokenRizky: "fg_k4Qz8Wm2Xr7Lp0Vd1Nb6Ty3Hs5Jc9Ae4Gu2Fo8Ri",
  cabutIsi: "Fotografer tidak bisa mengunggah lagi dengan tautan ini. Foto yang sudah terkirim tetap tampil di Momen. Tautan baru bisa dibuat kapan saja.",
  kosongJudul: "Belum ada fotografer",
  kosongIsi: "Tambah fotografer, lalu kirim tautan unggahnya. Tidak perlu akun WAM; tautannya bisa dicabut kapan saja.",
};

export type AlbumDetail = { id: string; judul: string; tampil: number; disembunyikan: number; albumTersembunyi: boolean };
export type FotoDetail = { id: string; jam: string; album: string; label: string; disembunyikan: boolean };

// 56931 Detail fotografer Rizky
export const DETAIL_FOTOGRAFER = {
  orang: "rizky",
  album: [
    { id: "opening", judul: "Opening dan introduction · 5 Jan", tampil: 142, disembunyikan: 0, albumTersembunyi: false },
    { id: "seluruh-6", judul: "Seluruh hari · 6 Jan", tampil: 80, disembunyikan: 6, albumTersembunyi: true },
    { id: "umum", judul: "Umum", tampil: 20, disembunyikan: 0, albumTersembunyi: false },
  ] as AlbumDetail[],
  /** Chip filter foto: label persis desain. */
  filter: [
    { id: "semua", label: "Semua album" },
    { id: "opening", label: "Opening dan introduction · 5 Jan (142)" },
    { id: "seluruh-6", label: "Seluruh hari · 6 Jan (86)" },
    { id: "umum", label: "Umum (20)" },
  ],
  foto: [
    { id: "f1", jam: "20.04", album: "opening", label: "Opening dan introduction", disembunyikan: false },
    { id: "f2", jam: "20.06", album: "opening", label: "Opening dan introduction", disembunyikan: false },
    { id: "f3", jam: "20.11", album: "opening", label: "Opening dan introduction", disembunyikan: false },
    { id: "f4", jam: "09.30", album: "seluruh-6", label: "Pemaparan departemen", disembunyikan: false },
    { id: "f5", jam: "09.34", album: "seluruh-6", label: "Pemaparan departemen", disembunyikan: true },
    { id: "f6", jam: "09.41", album: "seluruh-6", label: "Pemaparan departemen", disembunyikan: false },
    { id: "f7", jam: "10.05", album: "seluruh-6", label: "Pemaparan departemen", disembunyikan: false },
    { id: "f8", jam: "10.12", album: "umum", label: "Umum", disembunyikan: false },
    { id: "f9", jam: "10.20", album: "umum", label: "Umum", disembunyikan: false },
    { id: "f10", jam: "10.33", album: "umum", label: "Umum", disembunyikan: false },
    { id: "f11", jam: "10.47", album: "umum", label: "Umum", disembunyikan: false },
    { id: "f12", jam: "11.02", album: "umum", label: "Umum", disembunyikan: false },
    // Halaman berikutnya untuk Muat lagi (data contoh, album Umum)
    { id: "f13", jam: "11.08", album: "umum", label: "Umum", disembunyikan: false },
    { id: "f14", jam: "11.15", album: "umum", label: "Umum", disembunyikan: false },
    { id: "f15", jam: "11.21", album: "umum", label: "Umum", disembunyikan: false },
    { id: "f16", jam: "11.30", album: "umum", label: "Umum", disembunyikan: false },
    { id: "f17", jam: "11.42", album: "umum", label: "Umum", disembunyikan: false },
    { id: "f18", jam: "11.55", album: "umum", label: "Umum", disembunyikan: false },
  ] as FotoDetail[],
  /** Foto per halaman: 12 seperti desain, sisanya lewat Muat lagi. */
  perHalaman: 12,
  /** Desain memakai gambar KV sebagai contoh foto. */
  foto_src: "/dev/wam2026-ui/kv-shaping-tomorrow.jpg",
};

/* --------------------------- Peta sekitar hotel --------------------------- */

export type TitikPeta = {
  id: string;
  nama: string;
  jarak: string;
  /** Jarak dalam meter, untuk cek batas 3 km. */
  meter: number;
  alamat: string;
  kategori: string;
  catatan?: "Jam buka kosong" | "Telepon kosong" | "Ada catatan pengumpul data" | "Ditambah panitia" | "Di luar 3 km";
  disembunyikan?: boolean;
  jamBuka?: string;
  catatanPeserta?: string;
  telepon?: string;
};

export const PETA_ADMIN = {
  keterangan: "Tempat di sekitar hotel yang tampil di peta peserta. Peta dikunci pada radius 3 km dari titik pusat acara.",
  pusat: { teks: "Hotel belum final di deck, jadi titik ini bisa diganti.", hotel: "Klub Bunga Theme Park Hotel", koordinat: "-7.88567, 112.52135", radius: "3 km, tetap" },
  sumber: [
    { label: "Tempat", isi: "Google Maps, perlu verifikasi panitia, diambil 15 Des 2026" },
    { label: "Peta dasar", isi: "OpenStreetMap (jalan, taman, air)" },
    { label: "Perlu dicek", isi: "12 titik tanpa jam buka, 9 tanpa telepon (kecuali ATM), 4 dengan catatan pengumpul data" },
  ],
  sumberCatatan: "Jam buka dan telepon hanya tampil di peserta kalau ada isinya. Nomor ATM tidak pernah tampil. Catatan pengumpul data tidak tampil sama sekali.",
  laciKeterangan: "Tempel tautan tempat dari Google Maps; hanya koordinatnya yang dibaca.",
  bantuJam: "Ketik sendiri, mis. Setiap hari 08.00 sampai 21.00. Kosong berarti tidak tampil.",
  bantuCatatan: "Satu kalimat yang berguna bagi peserta. Jangan isi catatan internal.",
  /** Jumlah titik per kategori seperti desain (daftar menampilkan contoh). */
  kategori: [
    { id: "Makan", jumlah: 24 },
    { id: "Belanja", jumlah: 10 },
    { id: "Kesehatan", jumlah: 8 },
    { id: "ATM dan bank", jumlah: 12 },
  ],
  /** Contoh isian laci Tambah titik (58423) dan Titik di luar 3 km (58689). */
  contohDalam: { tautan: "https://maps.google.com/maps/place/Sate/@-7.8861,112.5230", nama: "Warung Sate Contoh", kategori: "Makan", jamBuka: "Setiap hari 08.00 sampai 21.00", catatan: "Sate kambing dan sate ayam", alamat: "Jl. Contoh No. 12, Batu", telepon: "0341 000 000" },
  contohLuar: { tautan: "https://maps.google.com/maps/place/Jauh/@-7.8321,112.5120" },
};

export const TITIK_AWAL: TitikPeta[] = [
  { id: "sate", nama: "Warung Sate Contoh", jarak: "850 m", meter: 850, alamat: "Jl. Contoh No. 12, Batu", kategori: "Makan", catatan: "Jam buka kosong" },
  { id: "bakso", nama: "Depot Bakso Contoh", jarak: "1,2 km", meter: 1200, alamat: "Jl. Contoh No. 4, Batu", kategori: "Makan", catatan: "Ada catatan pengumpul data" },
  { id: "kafe", nama: "Kafe Contoh Alun-Alun", jarak: "1,9 km", meter: 1900, alamat: "Jl. Contoh No. 30, Batu", kategori: "Makan", catatan: "Ditambah panitia" },
  { id: "pasar", nama: "Pasar Contoh", jarak: "2,1 km", meter: 2100, alamat: "Jl. Contoh No. 8, Batu", kategori: "Belanja", catatan: "Telepon kosong" },
  { id: "oleh", nama: "Toko Oleh-oleh Contoh", jarak: "1,4 km", meter: 1400, alamat: "Jl. Contoh No. 21, Batu", kategori: "Belanja", disembunyikan: true },
  { id: "apotek", nama: "Apotek Contoh", jarak: "600 m", meter: 600, alamat: "Jl. Contoh No. 2, Batu", kategori: "Kesehatan" },
  { id: "klinik", nama: "Klinik Contoh", jarak: "2,4 km", meter: 2400, alamat: "Jl. Contoh No. 17, Batu", kategori: "Kesehatan", catatan: "Di luar 3 km" },
  { id: "atm1", nama: "ATM Contoh Bank", jarak: "500 m", meter: 500, alamat: "Jl. Contoh No. 9, Batu", kategori: "ATM dan bank" },
  { id: "atm2", nama: "ATM Contoh Bank 2", jarak: "1,1 km", meter: 1100, alamat: "Jl. Contoh No. 33, Batu", kategori: "ATM dan bank" },
];

/** Titik pusat acara dari desain; dipakai menghitung jarak koordinat yang ditempel. */
export const PUSAT = { lat: -7.88567, lng: 112.52135 };

/** Baca koordinat "@lat,lng" dari tautan Google Maps. `teks` menyimpan angka persis seperti di tautan. */
export function bacaKoordinat(tautan: string): { lat: number; lng: number; teks: string } | null {
  const m = tautan.match(/@(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/);
  return m ? { lat: Number(m[1]), lng: Number(m[2]), teks: `${m[1]}, ${m[2]}` } : null;
}

/**
 * Jarak contoh di desain (58423: 850 m, 58689: 3,2 km) tidak sama dengan jarak garis lurus koordinatnya,
 * jadi dua koordinat contoh itu memakai angka desain. Koordinat lain dihitung haversine.
 */
const JARAK_CONTOH: Record<string, number> = { "-7.8861, 112.5230": 850, "-7.8321, 112.5120": 3200 };

/** Jarak meter dari titik pusat. */
export function jarakMeter(t: { lat: number; lng: number; teks?: string }): number {
  if (t.teks && JARAK_CONTOH[t.teks] !== undefined) return JARAK_CONTOH[t.teks];
  const R = 6371000;
  const rad = (x: number) => (x * Math.PI) / 180;
  const dLat = rad(t.lat - PUSAT.lat);
  const dLng = rad(t.lng - PUSAT.lng);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(PUSAT.lat)) * Math.cos(rad(t.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

/** Teks jarak gaya desain: di bawah 1 km dalam meter (dibulatkan 50), selebihnya km satu desimal dengan koma. */
export function teksJarak(meter: number): string {
  if (meter < 1000) return `${Math.round(meter / 50) * 50} m`;
  return `${(meter / 1000).toFixed(1).replace(".", ",")} km`;
}

/* ------------------------------ Jejak karbon ------------------------------ */

export const KARBON_ADMIN = {
  keterangan: "Stasiun Tugu Yogyakarta → Malang · Tersimpan 16 Desember 09.12 WIB",
  keteranganBelum: "Perjalanan belum diisi · Belum disimpan",
  pengisi: [
    { judul: "Panitia", isi: "Perjalanan, malam, makan" },
    { judul: "Panitia dan intern di HP", isi: "Botol, laptop, HP, berangkat sendiri" },
    { judul: "Otomatis", isi: "Kamar" },
  ],
  angka: [
    { label: "Total perkiraan", nilai: "7,8", satuan: "t CO₂e" },
    { label: "Rata-rata per orang", nilai: "130", satuan: "kg CO₂e" },
  ],
  asal: [
    { id: "kamar", label: "Kamar", teks: "5,7 t · 73%", persen: 73, catatan: "3 malam · 30 kamar", warna: "var(--w-brand-deep)" },
    { id: "perjalanan", label: "Perjalanan", teks: "0,7 t · 9%", persen: 9, catatan: "Stasiun Tugu Yogyakarta → Malang", warna: "var(--w-primary)" },
    { id: "makan", label: "Makan & minum", teks: "1,4 t · 18%", persen: 18, catatan: "9 porsi per orang, dan botol plastik", warna: "var(--w-warning)" },
    { id: "perangkat", label: "Perangkat", teks: "42 kg · kurang dari 1%", persen: 5, catatan: "Laptop dan HP · 41 dari 60 sudah dicatat", warna: "var(--w-success)" },
  ],
  /** Cincin kartu peserta Rani: Perjalanan 9, Kamar 73, Makan 18 (persen), Perangkat tipis. */
  cincinRani: [
    { warna: "var(--w-primary)", persen: 9 },
    { warna: "var(--w-brand-deep)", persen: 72 },
    { warna: "var(--w-warning)", persen: 18 },
    { warna: "var(--w-success)", persen: 1 },
  ],
  pesertaPratinjau: { orang: "rani", kg: "129" },
  belumDiatur: "Isi perjalanan rombongan dulu, lalu angka semua peserta langsung muncul.",
  berangkatTeks: "Peserta lain dihitung ikut rombongan (Stasiun Tugu Yogyakarta → Malang).",
  faktor: [
    { nama: "Mobil / minibus", satuan: "kg per km, dibagi penumpang", nilai: "0,21" },
    { nama: "Kereta", satuan: "kg per penumpang-km", nilai: "0,0164" },
    { nama: "Bus", satuan: "kg per km, dibagi penumpang", nilai: "0,89" },
    { nama: "Motor", satuan: "kg per km", nilai: "0,11" },
    { nama: "Kamar", satuan: "kg per kamar-malam, dibagi penghuni", nilai: "62,7" },
    { nama: "Makan", satuan: "kg per porsi", nilai: "1,9" },
    { nama: "Botol plastik", satuan: "kg per botol", nilai: "0,1" },
    { nama: "Laptop", satuan: "kWh per jam", nilai: "0,032" },
    { nama: "Isi daya HP", satuan: "kWh per kali", nilai: "0,019" },
    { nama: "Listrik PLN Jawa-Bali", satuan: "kg per kWh", nilai: "0,87" },
  ],
  sumberFaktor: "Sumber: KAI 2026, CO2emissiefactoren 2024, Scarborough dkk. 2014, ESDM 2021, LBNL 2014, US EPA, NIH, DEFRA 2025.",
  pengaturan: { dari: "Stasiun Tugu Yogyakarta", ke: "Malang", kendaraan: "Kereta", pilihanKendaraan: ["Mobil / minibus", "Kereta", "Bus"], jarak: "360", orangPerKendaraan: "30", pulangPergi: true, malam: "3", porsi: "9" },
  kamarOtomatis: "30 kamar otomatis dari Misi Perjalanan",
  berangkatCatatan: "Panitia dan intern bisa mencatat dari HP.",
};

export type BerangkatSendiri = { orang: string; kamar: string; dari: string; cara: string; kg: string };

// 59206 Berangkat sendiri (4)
export const BERANGKAT_SENDIRI_ADMIN: BerangkatSendiri[] = [
  { orang: "bagas", kamar: "Kamar 214 · 2 orang", dari: "Dari Semarang", cara: "Mobil · 140 km · pulang-pergi", kg: "42 kg" },
  { orang: "dewi", kamar: "Kamar 305 · sendiri", dari: "Dari Solo", cara: "Kereta · 160 km · pergi saja", kg: "3 kg" },
  { orang: "wira", kamar: "Kamar 118 · 2 orang", dari: "Dari Jakarta", cara: "Lainnya · belum dihitung · pergi saja", kg: "0 kg" },
  { orang: "nanda", kamar: "Kamar 220 · 2 orang", dari: "Dari Surabaya", cara: "Motor · 90 km · pulang-pergi", kg: "20 kg" },
];
