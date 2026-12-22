import { HARI, SESI } from "../../../data/agenda";
import { PANITIA, cariOrang } from "../../../data/orang";
import { PANITIA_WAM_ADMIN } from "../../../data/peran";
import type { JenisSesi, NomorHari } from "../../../data/types";

/*
 * Data dummy layar admin isi-acara (desain 34: Panitia WAM, Rundown, Kamar, Perjalanan, Panduan, Info acara).
 * Teks dan angka persis frame desain. Orang dirujuk lewat id orang.ts. Tidak ada yang disimpan ke mana pun.
 */

/** Admin yang sedang masuk (Galih, koordinator dan admin; sama dengan RINGKASAN_ADMIN). */
export const ADMIN_AKTIF = "galih";

/* ------------------------------- Panitia WAM ------------------------------- */

export type PeranPanitia = "panitia" | "intern";
export type BarisPanitia = { orang: string; peran: PeranPanitia; seksi: string; olehId: string; belumAkun?: boolean };

/** Pilihan seksi cepat (59668). */
export const PILIHAN_SEKSI: readonly string[] = PANITIA_WAM_ADMIN.pilihanSeksi;
export const BATAS_SEKSI = 40;

/** Penambah tiap panitia (kolom "Ditambahkan oleh" 59668). */
const DITAMBAHKAN_OLEH: Record<string, string> = { dedi: "galih", reza: "galih", hana: "galih", yudha: "dedi", tiara: "dedi", dian: "galih", galih: "yudha" };
/** Urutan desain 59668 (lima baris pertama), lalu tokoh panitia lain. */
const URUTAN_PANITIA = ["dedi", "reza", "hana", "yudha", "tiara", "dian", "galih"];

/**
 * Panitia WAM (59668): hanya tokoh panitia di orang.ts (keputusan K10), seksi juga dari orang.ts.
 * Desain menulis 12 orang dan Yudha seksi Konsumsi; di sini 7 orang dan Yudha seksi Admin.
 */
export const PANITIA_AWAL: BarisPanitia[] = [...PANITIA]
  .sort((a, b) => URUTAN_PANITIA.indexOf(a.id) - URUTAN_PANITIA.indexOf(b.id))
  .map((o) => ({
    orang: o.id,
    peran: "panitia" as const,
    seksi: o.seksi && o.seksi !== "Tanpa seksi" ? o.seksi : "",
    olehId: DITAMBAHKAN_OLEH[o.id] ?? "galih",
    ...(o.id === "yudha" ? { belumAkun: true } : {}),
  }));

/** Dua intern (83872, DRAF izin). */
export const INTERN_AWAL: BarisPanitia[] = [
  { orang: "tegar", peran: "intern", seksi: "Acara", olehId: "galih" },
  { orang: "alya", peran: "intern", seksi: "Dokumentasi", olehId: "dedi" },
];

export const TEKS_PANITIA = {
  keterangan: "Panitia acara WAM, dengan seksinya. Terpisah dari panitia Pra WAM: peran Panitia di Admin Pra WAM tidak berlaku di aplikasi WAM 2026.",
  keteranganIntern: "Panitia dan intern acara WAM, dengan seksinya. Terpisah dari panitia Pra WAM: peran di Admin Pra WAM tidak berlaku di aplikasi WAM 2026.",
  tambahJudul: "Tambah panitia",
  tambahJudulIntern: "Tambah panitia atau intern",
  tambahTeks: PANITIA_WAM_ADMIN.teks,
  tambahTeksIntern:
    "Panitia mendapat tab Panitia (Rundown live, Absen manual, Pengumuman, Moderasi) dan selalu menjadi penguji. Intern mendapat menu Intern: tugas, unggah foto dokumentasi, isi Jejak karbon, dan agenda lengkap. Intern tidak ikut game dan tidak masuk kelompok. Seksi hanya label. BOD tidak bisa menjadi panitia atau intern.",
  ditambahkan: "Ditambahkan ke Panitia WAM.",
  bodDitolak: "BOD tidak bisa menjadi Panitia WAM.",
  acaraBelumAda: "Acara WAM belum ada. Siapkan dulu di Admin Pra WAM → Acara dan modul.",
  kosongJudul: "Belum ada panitia",
  kosongTeks: "Tanpa panitia, tab Panitia di WAM 2026 tidak muncul untuk siapa pun.",
  izinJudul: "Izin intern",
  izinLabel: "Intern boleh melihat skor sebelum Award Night",
  izinMati: "Mati: skor game terkunci untuk intern sampai Award Night, Hari 3 pukul 18.00, sama seperti peserta. Nyalakan bila intern perlu memantau skor saat bertugas.",
  izinNyala: "Nyala: intern melihat skor game sebelum Award Night. Peserta tetap melihat klasemen di Award Night, Hari 3 pukul 18.00.",
  izinCatatan: "Berlaku untuk semua intern. Panitia selalu bisa melihat skor.",
  izinDisimpan: "Izin disimpan. Intern sekarang bisa melihat skor game sebelum Award Night.",
} as const;

/* ---------------------------- Permintaan reset ---------------------------- */

export type PermintaanReset = {
  id: string;
  /** Nama tampil; "Email tidak terdaftar" bila email tidak ada di Data karyawan. */
  nama: string;
  inisial: string;
  email: string;
  diminta: string;
  departemen?: string;
  alasan?: string;
  /** Bila ada, Reset password mati dan catatan ini tampil dengan ikon info. */
  catatan?: string;
};

export type SelesaiReset = { id: string; nama: string; email: string; hasil: "Direset" | "Ditolak"; ditangani: string };

export const RESET_MENUNGGU: PermintaanReset[] = [
  { id: "bagas", nama: "Bagas", inisial: "B", email: "bagas@werkudara.com", diminta: "17 Des 09.12", departemen: "Finance", alasan: "Lupa password setelah ganti HP" },
  { id: "tidak-terdaftar", nama: "Email tidak terdaftar", inisial: "E", email: "dimas.w@werkudara.co", diminta: "17 Des 08.40", catatan: "Email ini tidak ada di Data karyawan. Periksa ejaannya, atau tolak." },
  { id: "nanda", nama: "Nanda", inisial: "N", email: "nanda@werkudara.com", diminta: "16 Des 21.05", departemen: "Sales", catatan: "Orang ini belum punya akun WAM. Buat akunnya dulu di Akun dan peran." },
];

export const RESET_SELESAI: SelesaiReset[] = [
  { id: "sari", nama: "Sari", email: "sari@werkudara.com", hasil: "Direset", ditangani: "15 Des 10.20 · Galih" },
  { id: "raka", nama: "Raka", email: "raka@werkudara.com", hasil: "Ditolak", ditangani: "14 Des 16.02 · Galih" },
  { id: "bima", nama: "Email tidak terdaftar", email: "bima@werkudra.com", hasil: "Ditolak", ditangani: "12 Des 08.15 · Yudha" },
];

/** Waktu tiruan untuk permintaan yang ditangani di layar ini (88182: Bagas 17 Des 09.30 · Galih). */
export const WAKTU_TANGANI = "17 Des 09.30 · Galih";

export const TEKS_RESET = {
  penjelasan: "Dari halaman Lupa password. Reset mengembalikan password ke password awal; orangnya keluar dari semua perangkat lalu membuat password baru saat masuk. Isi email tidak pernah memberi tahu peminta apakah emailnya terdaftar.",
  kosongMenunggu: "Tidak ada permintaan yang menunggu.",
  kosongSelesai: "Belum ada permintaan yang ditangani dalam 30 hari terakhir.",
  berhasil: (nama: string) => `${nama}: Password kembali ke password awal. Orang ini perlu masuk ulang lalu membuat password baru.`,
  konfirmasi: (nama: string, email: string) => `Password ${nama} (${email}) kembali ke password awal. Ia keluar dari semua perangkat dan diminta membuat password baru saat masuk.`,
} as const;

/* --------------------------------- Rundown --------------------------------- */

export type StatusSesiAdmin = "Draf" | "Terbit" | "Batal";
export type ButirCeklisAdmin = { id: string; teks: string; keterangan: string; foto?: string };

export type SesiAdmin = {
  id: string;
  hari: NomorHari;
  mulai: string;
  selesai?: string;
  judul: string;
  tempat: string;
  jenis: JenisSesi;
  status: StatusSesiAdmin;
  dresscode?: string;
  konsumsi?: string;
  bawa?: string;
  keterangan?: string;
  kontak?: string;
  denah?: string;
  absen: boolean;
  wajib: boolean;
  opsional: boolean;
  modul?: string;
  urutan: number;
  ceklis: ButirCeklisAdmin[];
  riwayat: string[];
  /** Chip "diubah ..." di kartu (60150: Opening, diubah Yudha · 10.15). */
  labelDiubah?: string;
};

export const JENIS_SESI: JenisSesi[] = ["Sesi", "Makan", "Perjalanan", "Game", "Jeda", "Persiapan"];
export const STATUS_SESI: StatusSesiAdmin[] = ["Draf", "Terbit", "Batal"];
export const PILIHAN_DENAH = ["Tanpa denah", "Denah venue"];
export const PILIHAN_MODUL = ["Tidak ada", "Awarding", "Silent Meeting", "Kuis live", "Guess the Spot", "Karaoke Battle", "Night Bingo", "Wahana", "Vote"];
export const BATAS_JUDUL_SESI = 150;

/** Tab hari Rundown (60150). */
export const TAB_HARI: { nilai: string; hari: NomorHari; label: string; pendek: string }[] = [
  { nilai: "0", hari: 0, label: "Persiapan", pendek: "Persiapan" },
  ...HARI.filter((h) => h.nomor > 0).map((h) => ({ nilai: String(h.nomor), hari: h.nomor, label: `Hari ${h.nomor} · ${h.tanggal}`, pendek: `Hari ${h.nomor} · ${h.tanggal}` })),
];

/** Ceklis persiapan Kereta ke Malang (61743). Foto contoh memakai KV acara. */
export const CEKLIS_KERETA: ButirCeklisAdmin[] = [
  { id: "c1", teks: "Jaket dan baju tebal", keterangan: "Malam di Kota Batu bisa 15 sampai 18°C.", foto: "/dev/wam2026-ui/kv-shaping-tomorrow.jpg" },
  { id: "c2", teks: "Kaos WAM", keterangan: "Dipakai saat berkumpul", foto: "/dev/wam2026-ui/kv-shaping-tomorrow.jpg" },
  { id: "c3", teks: "Obat pribadi", keterangan: "" },
];

const sesi = (s: Partial<SesiAdmin> & Pick<SesiAdmin, "id" | "hari" | "mulai" | "judul" | "tempat" | "jenis">, urutan: number): SesiAdmin => ({
  status: "Terbit", absen: false, wajib: false, opsional: false, ceklis: [], riwayat: [], ...s, urutan,
});

/**
 * Hari 1 persis 60150 (11 sesi, 10 terbit, 1 draf), dengan keputusan pemilik "absen opsional, hanya sesi tertentu":
 * Absen hanya menyala di Pemaparan departemen (Hari 2, dari data/agenda.ts). Wajib hadir selalu menyalakan Absen,
 * jadi chip Wajib di Kumpul, Opening, Wall of Gratitude, dan Closing pada desain ikut mati. Opsional di Check-in
 * dan Ceklis 3 di Opening ikut desain. Ceklis Kereta tetap ada karena Ceklis persiapan 61743 membuka sesi Kereta.
 */
type BarisAwal = Partial<SesiAdmin> & Pick<SesiAdmin, "id" | "hari" | "mulai" | "judul" | "tempat" | "jenis">;
const HARI_1: SesiAdmin[] = ([
  { id: "a1-kumpul", hari: 1, mulai: "09.00", selesai: "10.00", judul: "Kumpul di titik keberangkatan", tempat: "Stasiun Tugu Yogyakarta", jenis: "Perjalanan", dresscode: "Kaos WAM" },
  { id: "a1-kereta", hari: 1, mulai: "10.00", selesai: "17.00", judul: "Kereta ke Malang", tempat: "Kereta · Stasiun Tugu ke Stasiun Malang", jenis: "Perjalanan", dresscode: "Kaos WAM", ceklis: CEKLIS_KERETA },
  { id: "a1-tiba", hari: 1, mulai: "17.00", selesai: "17.30", judul: "Tiba di Stasiun Malang", tempat: "Stasiun Malang, lalu bus ke hotel", jenis: "Perjalanan", dresscode: "Kaos WAM" },
  { id: "a1-checkin", hari: 1, mulai: "17.30", selesai: "18.30", judul: "Check-in hotel dan istirahat", tempat: "Lobi hotel · pembagian kamar", jenis: "Jeda", dresscode: "Bebas rapi", opsional: true },
  {
    id: "a1-welcome", hari: 1, mulai: "18.30", selesai: "19.00", judul: "Welcome Experience", tempat: "Taman belakang · Reog Ponorogo, live grilling S(a)tay", jenis: "Makan", dresscode: "Bebas rapi",
    riwayat: ["diubah Yudha · Sel, 5 Jan 10.15 · dikabarkan ke 60 orang", "diubah Galih · Sel, 5 Jan 08.40 · tanpa kabar"],
  },
  { id: "a1-dinner", hari: 1, mulai: "19.00", selesai: "20.00", judul: "Dinner Experience", tempat: "Restoran hotel", jenis: "Makan", dresscode: "Smart casual" },
  {
    id: "a1-opening", hari: 1, mulai: "20.00", selesai: "20.15", judul: "Opening dan introduction", tempat: "Aula Utama · lantai 1", jenis: "Sesi", dresscode: "Kaos WAM",
    modul: "Silent Meeting", ceklis: CEKLIS_KERETA.map((c) => ({ ...c, id: `o-${c.id}` })), labelDiubah: "diubah Yudha · 10.15",
  },
  { id: "a1-gratitude", hari: 1, mulai: "20.15", selesai: "21.00", judul: "Wall of Gratitude", tempat: "Aula Utama · lantai 1", jenis: "Sesi", dresscode: "Kaos WAM" },
  { id: "a1-closing", hari: 1, mulai: "21.00", selesai: "21.15", judul: "Closing session", tempat: "Aula Utama · lantai 1", jenis: "Sesi", dresscode: "Kaos WAM" },
  { id: "a1-sleep", hari: 1, mulai: "21.15", selesai: "21.30", judul: "Deep Sleep Ritual", tempat: "Kamar peserta · teh atau cokelat hangat, kartu tidur", jenis: "Sesi", dresscode: "Bebas", status: "Draf" },
  { id: "a1-rest", hari: 1, mulai: "21.30", judul: "Rest dan recharge", tempat: "Kamar peserta", jenis: "Makan", dresscode: "Bebas" },
] as BarisAwal[]).map((s, i) => sesi(s, i));

/**
 * Persiapan (2) dan Hari 2 sampai 4 dari data/agenda.ts (desain 34 hanya menggambar Hari 1). Sesi kedua
 * Persiapan adalah isian dummy (H-1, draf) supaya hitungan tab "Persiapan (2)" cocok.
 */
const HARI_LAIN: SesiAdmin[] = [
  ...SESI.filter((s) => s.hari !== 1).map((s, i) =>
    sesi({ id: `a-${s.id}`, hari: s.hari, mulai: s.mulai, selesai: s.selesai, judul: s.judul, tempat: s.tempat, jenis: s.jenis, absen: s.absen, dresscode: s.dressCode?.join(", ") }, i),
  ),
  sesi({ id: "a0-h1", hari: 0, mulai: "4 Jan", judul: "Cek ulang barang bawaan", tempat: "Di rumah · H-1", jenis: "Persiapan", status: "Draf" }, 99),
];

export const RUNDOWN_AWAL: SesiAdmin[] = [...HARI_1, ...HARI_LAIN];

export const TEKS_RUNDOWN = {
  keterangan: "Sesi empat hari acara. Yang terbit tampil di Agenda peserta; draf hanya di sini.",
  bentrok: "Ada sesi bentrok tempat",
  bantuHari: "Pilih Persiapan untuk H-3, H-1, dan seterusnya.",
  bantuSelesai: "Kosong: 30 menit",
  bantuStatus: "Draf hanya terlihat di sini. Terbit tampil di Agenda peserta dan jadi tag foto Momen. Batal tetap tampil, dicoret.",
  bantuDenah: "Tombol Denah di detail sesi.",
  bantuKontak: "Tombol Hubungi di detail sesi.",
  absenJudul: "Absen untuk sesi ini",
  absenTeks: "Mati bawaan. Peserta absen di tablet wajah pintu ruang.",
  wajibJudul: "Wajib hadir",
  wajibTeks: "Absen ikut menyala. Panitia melihat siapa yang belum absen.",
  opsionalJudul: "Opsional",
  opsionalTeks: "Tanda Opsional di Agenda",
  bantuModul: "Aksinya muncul di detail sesi bila modulnya menyala.",
  bantuUrutan: "Untuk sesi yang mulai bersamaan.",
  tambahKeterangan: "Sesi baru tersimpan sebagai draf sampai statusnya Terbit.",
  kabariJudul: "Kabari peserta",
  kabariTeks: "Notifikasi ke semua peserta WAM 2026.",
  ceklisTeks: "Daftar yang dicentang peserta di agenda ini, mis. perlengkapan sebelum berangkat. Tiap item boleh punya foto contoh. Hanya pengingat: tidak memengaruhi absen. Ceklis hanya tampil bila modul Ceklis menyala di Pengaturan.",
  imporKeterangan: "Satu sesi per baris. Sesi baru tersimpan sebagai draf kecuali kolom Status berisi Terbit.",
  imporBantu: "Salin sel dari Excel atau Google Sheets, lalu tempel di sini. Baris pertama boleh berisi judul kolom; tanpa judul, urutannya: Hari, Mulai, Selesai, Judul, Tempat, Jenis, Dresscode, Yang dibawa, Konsumsi, Absen, Wajib, Modul, Kontak, Status.",
  imporGalat: (n: number, total: number) => `${n} dari ${total} baris perlu diperbaiki. Perbaiki di Excel lalu tempel lagi. Judul kolom terbaca dari baris pertama.`,
  geserBantu: "Minus untuk lebih awal, misalnya -15.",
  gagalSimpan: "Sesi belum tersimpan. Isianmu masih ada, coba simpan lagi.",
} as const;

/** Contoh tempelan Impor (61090): Hari, Mulai, Selesai, Judul, Tempat dipisah tab. Baris 4 tanpa jam mulai. */
export const CONTOH_IMPOR = [
  "2\t08.00\t12.00\tPemaparan departemen\tAula Utama",
  "2\t12.00\t13.00\tMakan siang\tRestoran lantai 1",
  "2\t14.00\t16.00\tSesi kelompok\tRuang Melati",
  "3\t\t09.00\tSesi tanpa jam mulai\tAula Utama",
].join("\n");

/* ---------------------------------- Kamar ---------------------------------- */

export type KamarAdmin = { nomor: string; tipe: string; terisi: string; penghuni: string; lantai: string; catatan: string };

/** Lima kamar yang tampil di 62110 (dari 35). Penghuni persis desain. */
export const KAMAR_AWAL: KamarAdmin[] = [
  { nomor: "201", tipe: "Twin", terisi: "2 dari 2", penghuni: "Laras, Eko", lantai: "2", catatan: "Dekat lift" },
  { nomor: "202", tipe: "Twin", terisi: "2 dari 2", penghuni: "Ayu, Putri", lantai: "2", catatan: "" },
  { nomor: "305", tipe: "Twin", terisi: "2 dari 2", penghuni: "Bagas, Dimas", lantai: "3", catatan: "Pemandangan taman" },
  { nomor: "306", tipe: "Twin", terisi: "2 dari 2", penghuni: "Wira, Nanda", lantai: "", catatan: "" },
  { nomor: "418", tipe: "Single", terisi: "1 dari 1", penghuni: "Rani", lantai: "4", catatan: "Dekat tangga darurat" },
];

export const TEKS_KAMAR = {
  keterangan: "Pembagian kamar dari HR, ditambah lantai dan catatan untuk peserta.",
  ringkas: "35 kamar · 69 orang · 28 berlantai",
  hotel: "Hotel (contoh) · Check-in Sel, 5 Jan · 17.30 · check-out Jum, 8 Jan · 10.00. Ubah di Info acara",
  filter: [{ id: "semua", label: "Semua · 35" }, { id: "tanpa-lantai", label: "Tanpa lantai · 7" }, { id: "kosong", label: "Kosong · 0" }],
  kosongRingkas: "0 kamar · 0 orang",
  kosongJudul: "Belum ada pembagian kamar",
  kosongTeks: "HR mengisi kamar dan penghuninya di Kuesioner → Kamar. Lantai dan catatan diisi di sini sesudahnya.",
  kosongAksi: "Buka Kuesioner → Kamar",
} as const;

/* -------------------------------- Perjalanan -------------------------------- */

export type JenisLangkah = "Titik kumpul" | "Kereta" | "Bus atau shuttle";
export type LangkahAdmin = {
  id: string;
  arah: "Berangkat" | "Pulang";
  jenis: JenisLangkah;
  judul: string;
  tempat: string;
  hari: string;
  berangkat: string;
  tiba?: string;
  tiket?: string;
  catatan?: string;
  peta?: string;
  koordinator?: string;
  sesi?: string;
  jarak?: string;
  kendaraan?: string;
  kursi?: number;
  urutan: number;
};

export const JENIS_LANGKAH: JenisLangkah[] = ["Titik kumpul", "Kereta", "Bus atau shuttle"];
export const HARI_LANGKAH = HARI.filter((h) => h.nomor > 0).map((h) => h.tanggal);

/** 62466: tiga langkah berangkat, dua langkah pulang. */
export const LANGKAH_AWAL: LangkahAdmin[] = [
  { id: "l1", arah: "Berangkat", jenis: "Titik kumpul", judul: "Titik kumpul", tempat: "Stasiun Tugu · pintu selatan", hari: "Sel, 5 Jan", berangkat: "09.00", koordinator: "dedi", sesi: "a1-kumpul", urutan: 1 },
  { id: "l2", arah: "Berangkat", jenis: "Kereta", judul: "Kereta", tempat: "Stasiun Tugu", hari: "Sel, 5 Jan", berangkat: "10.00", tiba: "17.00", tiket: "KA (contoh) · Ekonomi", jarak: "360", kendaraan: "1", kursi: 69, urutan: 2 },
  { id: "l3", arah: "Berangkat", jenis: "Bus atau shuttle", judul: "Shuttle ke hotel", tempat: "Stasiun Malang", hari: "Sel, 5 Jan", berangkat: "17.00", tiba: "17.30", koordinator: "reza", kendaraan: "2", urutan: 3 },
  { id: "l4", arah: "Pulang", jenis: "Bus atau shuttle", judul: "Shuttle ke stasiun", tempat: "Hotel (contoh)", hari: "Jum, 8 Jan", berangkat: "10.00", tiba: "14.00", koordinator: "reza", jarak: "35", kendaraan: "2", urutan: 1 },
  { id: "l5", arah: "Pulang", jenis: "Kereta", judul: "Kereta pulang", tempat: "Stasiun Malang", hari: "Jum, 8 Jan", berangkat: "15.00", tiba: "20.37", tiket: "KA (contoh) · Ekonomi", jarak: "360", kendaraan: "1", kursi: 69, urutan: 2 },
];

/** Isian contoh Tambah langkah (62653). */
export const CONTOH_LANGKAH: Omit<LangkahAdmin, "id"> = {
  arah: "Berangkat", jenis: "Kereta", judul: "Kereta", tempat: "Stasiun Tugu · pintu selatan", hari: "Sel, 5 Jan", berangkat: "10.00", tiba: "17.00",
  tiket: "KA (contoh) · Ekonomi", catatan: "Tunjukkan KTP saat naik kereta.", peta: "https://maps.google.com/?q=Stasiun+CARBON+Yogyakarta",
  koordinator: "laras", jarak: "360", kendaraan: "1", urutan: 2,
};

export type BarisKursi = { orang: string; kursi: string; kendaraan: string };

/** Kursi Kereta berangkat (62956). */
export const KURSI_AWAL: Record<string, BarisKursi[]> = {
  l2: [
    { orang: "laras", kursi: "Gerbong 3 · 12A", kendaraan: "Kereta 1" },
    { orang: "eko", kursi: "Gerbong 3 · 12B", kendaraan: "Kereta 1" },
    { orang: "sari", kursi: "Gerbong 3 · 13A", kendaraan: "Kereta 1" },
    { orang: "bagas", kursi: "Gerbong 4 · 02C", kendaraan: "Kereta 1" },
    { orang: "putri", kursi: "", kendaraan: "" },
  ],
};

export const TEKS_PERJALANAN = {
  keterangan: "Langkah berangkat dan pulang, kursi tiap orang, dan data untuk Jejak karbon.",
  karbonJudul: "Data Jejak karbon",
  karbonTeks: "Dihitung otomatis dari jarak dan jumlah kendaraan tiap langkah; tidak ada isian emisi.",
  tambahKeterangan: "Satu langkah perjalanan peserta.",
  bantuKoordinator: "Tombol Hubungi di Perjalanan peserta.",
  bantuSesi: "Misalnya Kumpul di stasiun sebelum berangkat.",
  bantuJarak: "Sekali jalan, km",
  bantuKendaraan: "Bus atau shuttle; kereta kosongkan.",
  bantuUrutan: "Langkah ke berapa",
  kursiCatatan: "Baris tanpa kursi dan kendaraan tidak disimpan.",
} as const;

/* --------------------------------- Panduan --------------------------------- */

export type PanduanAdmin = { id: string; jenis: string; judul: string; isi: string; urutan: number; terbit: boolean; berkas?: string };

export const JENIS_PANDUAN = ["Denah", "Hotel & fasilitas", "Dress code", "Tata tertib"];
export const PANDUAN_AWAL: PanduanAdmin[] = [
  { id: "p1", jenis: "Denah", judul: "Denah venue", isi: "Denah lantai 1 sampai 3: Aula Utama, ruang breakout, dan lobi.", urutan: 1, terbit: true, berkas: "denah-venue.pdf" },
  { id: "p2", jenis: "Hotel & fasilitas", judul: "Hotel & fasilitas", isi: "Jam sarapan, kolam renang, dan nomor resepsionis.", urutan: 2, terbit: true },
  { id: "p3", jenis: "Dress code", judul: "Dress code per hari", isi: "Hari 1 kaos WAM. Hari 2 smart casual. Award Night bertema Space Crew.", urutan: 3, terbit: false },
  { id: "p4", jenis: "Tata tertib", judul: "Tata tertib kegiatan", isi: "", urutan: 4, terbit: false },
];

export const TEKS_PANDUAN = {
  keterangan: "Isi Saya → Panduan di aplikasi peserta. Yang belum terbit hanya terlihat di sini.",
  ubahKeterangan: "Simpan dulu, lalu unggah gambar atau PDF-nya.",
  bantuIsi: "Teks biasa; tiap baris tampil sebagai baris.",
  terbitTeks: "Tampil di Saya → Panduan",
  bantuBerkas: "Gambar (WebP, JPG, PNG) atau PDF, paling besar 25 MB.",
  kosongJudul: "Belum ada panduan",
  kosongTeks: "Mulai dengan empat panduan yang dipakai peserta: Denah venue, Hotel & fasilitas, Dress code per hari, Tata tertib kegiatan.",
} as const;

/* -------------------------------- Info acara -------------------------------- */

export type InfoAcara = {
  nama: string;
  kota: string;
  hotel: string;
  alamat: string;
  checkIn: string;
  jamCheckIn: string;
  checkOut: string;
  jamCheckOut: string;
  panitiaUtama: string;
  kontakKamar: string;
  kontakPerjalanan: string;
  listrik: string;
  air: string;
  lpg: string;
  sampah: string;
  final: boolean;
};

export const INFO_AWAL: InfoAcara = {
  nama: "WAM 2026", kota: "Kota Batu", hotel: "Hotel (contoh)", alamat: "Jl. Contoh No. 1, Kota Batu",
  checkIn: "Sel, 5 Jan 2027", jamCheckIn: "17.30", checkOut: "Jum, 8 Jan 2027", jamCheckOut: "10.00",
  panitiaUtama: "laras", kontakKamar: "eko", kontakPerjalanan: "sari",
  listrik: "1.240", air: "310", lpg: "", sampah: "", final: false,
};

export const TEKS_INFO = {
  keterangan: "Hotel, check-in dan check-out, kontak panitia, dan tagihan hotel untuk Jejak karbon.",
  tersimpan: "Info acara tersimpan",
  galat: "Periksa lagi isian yang bertanda merah.",
  tanggal: "Tanggal acara: Sel, 5 Jan sampai Jum, 8 Jan. Diatur di Acara dan modul.",
  kontakTeks: "Tombol Hubungi di aplikasi membuka WhatsApp orang ini.",
  bantuUtama: "Bantuan umum di aplikasi",
  bantuKamar: "Tombol Bantuan kamar",
  bantuPerjalanan: "Bila koordinator langkah kosong.",
  tagihanTeks: "Untuk Jejak karbon, diisi sesudah acara dan tidak wajib. Selama kosong, perkiraan memakai kamar-malam.",
  finalTeks: "Angka tagihan sudah pasti.",
  finalBelum: (n: number) => `Bisa setelah keempat angka diisi (${n} dari 4).`,
  finalGalat: "Tandai final setelah keempat angka tagihan diisi.",
  namaGalat: "Tulis nama acara",
  checkoutGalat: "Check-out harus setelah check-in.",
} as const;

/* --------------------------------- Bantuan --------------------------------- */

/** Nama panggilan dari id orang (cariOrang dari orang.ts). */
export const nama = (id: string): string => cariOrang(id).panggilan;
