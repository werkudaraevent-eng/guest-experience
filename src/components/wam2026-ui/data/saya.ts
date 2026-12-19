import type { IconName } from "../ui/icons";

/*
 * Tab Saya: menu per peran, submenu (Kamar, Perjalanan, Panduan, Bantuan), Notifikasi, Pengaturan.
 * Sumber: desain 16 Pengaturan dan Saya (frame terbaru, dipakai untuk menu), 15 Saya: submenu, 06 Notifikasi.
 * Nama kontak di desain (Bima, Maya, Dimas) diganti tokoh orang.ts: koordinator Galih, panitia kamar Hana.
 * Data pribadi Rani (kamar, perjalanan) ada di rani.ts.
 */

export type PeranSaya = "peserta" | "panitia" | "bod";

export type BarisMenu = {
  id: string;
  label: string;
  ikon: IconName;
  /** Teks kecil di bawah label. */
  sub?: string;
  /** Nilai di kanan sebelum panah. */
  nilai?: string;
  /** Baris merah tanpa panah (Keluar). */
  bahaya?: boolean;
};

export type BagianMenu = { judul: string | null; baris: BarisMenu[] };

const ATAS: BagianMenu = {
  judul: null,
  baris: [
    { id: "kamar", label: "Kamar", ikon: "key", sub: "Lantai 2 · 2 orang" },
    { id: "perjalanan", label: "Perjalanan", ikon: "train" },
  ],
};

const INFO_ACARA: BagianMenu = {
  judul: "INFO ACARA",
  baris: [
    { id: "panduan", label: "Panduan", ikon: "file-text" },
    { id: "peta", label: "Peta sekitar hotel", ikon: "map-pin", nilai: "3 km" },
    { id: "kondisi-batu", label: "Kondisi Batu", ikon: "cloud", nilai: "21°C" },
    { id: "klasemen", label: "Klasemen WAM", ikon: "trophy", nilai: "Terkunci" },
  ],
};

const BAWAH: BagianMenu = {
  judul: null,
  baris: [
    { id: "notifikasi", label: "Notifikasi", ikon: "bell" },
    { id: "bantuan", label: "Bantuan", ikon: "lifebuoy" },
    { id: "keluar", label: "Keluar", ikon: "sign-out", bahaya: true },
  ],
};

// [39934] Saya · Peserta, [40061] Saya · Panitia, [40200] Saya · BOD. Data BOD memakai ikon perisai di desain;
// ikon itu belum ada di icons.ts, sementara lock-simple.
export const MENU_SAYA: Record<PeranSaya, BagianMenu[]> = {
  peserta: [ATAS, INFO_ACARA, BAWAH],
  panitia: [
    ATAS,
    INFO_ACARA,
    {
      judul: "PANITIA",
      baris: [
        { id: "alat-panitia", label: "Alat panitia", ikon: "sliders-horizontal", nilai: "2 perlu perhatian" },
        { id: "kelompok", label: "Kelompok", ikon: "users-three", nilai: "6 kelompok" },
      ],
    },
    BAWAH,
  ],
  bod: [
    ATAS,
    INFO_ACARA,
    { judul: "BOD", baris: [{ id: "data-bod", label: "Data BOD", ikon: "lock-simple", nilai: "Hanya untuk BOD" }] },
    BAWAH,
  ],
};

// [39934] kepala layar Saya; [40200] profil BOD (desain menulis "Pak Hendra", diganti tokoh BOD "surya").
export const SAYA_KEPALA = {
  label: "SHAPING TOMORROW",
  judul: "Saya",
  labelKelompokku: "KELOMPOKKU",
  labelTemanSekamar: "TEMAN SEKAMAR",
};
export const PROFIL_BOD = { orang: "surya", sub: "Direksi", lencana: "BOD" };

// [40699] Dialog Keluar; [40561] Sheet Foto profil.
export const DIALOG_KELUAR = { judul: "Keluar dari WAM?", isi: "Kamu perlu masuk lagi untuk membuka WAM.", ya: "Keluar", batal: "Batal" };
export const SHEET_FOTO_PROFIL = { judul: "Foto profil", pilihan: ["Ambil foto", "Pilih dari galeri", "Hapus foto"] };

// [40331] [40396] [40527] keadaan layar Saya.
export const KEADAAN_SAYA = {
  offline: "Offline. Data terakhir 07.38.",
  galatJudul: "Layar ini belum dapat dibuka",
  galatIsi: "Periksa sinyal, lalu coba lagi.",
  galatCoba: "Coba lagi",
  galatBeranda: "Ke Beranda",
};

export type Kontak = { orang: string; peran: string; telepon: boolean; whatsapp: boolean };

// [35582] Bantuan kamar (desain: Maya), [36301] Hubungi koordinator (desain: Bima), [36823] Bantuan (desain: Dimas).
// Nomor belum ada di desain; layar [35680] memakai teks NOMOR_BELUM_ADA bila telepon false.
export const KONTAK = {
  koordinator: { orang: "galih", peran: "Koordinator", telepon: true, whatsapp: true } satisfies Kontak,
  bantuanKamar: { orang: "hana", peran: "Panitia kamar", telepon: true, whatsapp: true } satisfies Kontak,
  bantuanUmum: { orang: "galih", peran: "Panitia", telepon: true, whatsapp: true } satisfies Kontak,
};
export const NOMOR_BELUM_ADA = "Nomornya belum tercatat. Temui di meja panitia.";

// [34958] [35029] [35299] [35399] [35490] teks tetap layar Kamar.
export const LAYAR_KAMAR = {
  judul: "Kamar",
  labelPenghuni: "PENGHUNI",
  labelCheckIn: "CHECK-IN",
  labelCheckOut: "CHECK-OUT",
  akhiranKamu: "(kamu)",
  tombolBantuan: "Bantuan kamar",
  judulProfilTeman: "Profil teman sekamar",
  labelKartuTokoh: "KARTU TOKOH",
  labelKenalan: "KENALAN",
  kosongJudul: "Kamar belum diterbitkan",
  kosongIsi: "Kamu akan diberi kabar.",
  profilGagal: "Profil belum bisa dimuat.",
  profilBelumJudul: "Belum mengisi kuesioner",
  profilBelumIsi: "Setelah Sari mengisi kuesioner, jawaban yang boleh dilihat rekan muncul di sini.",
};

// [35771] [35980] [36301] teks tetap layar Perjalanan.
export const LAYAR_PERJALANAN = {
  judul: "Perjalanan",
  labelKumpul: "Kumpul",
  labelKereta: "Kereta",
  labelTiba: "Tiba di hotel",
  bukaPeta: "Buka peta",
  labelKelas: "KELAS",
  labelGerbong: "GERBONG",
  labelKursi: "KURSI",
  tombolHubungi: "Hubungi",
  judulSheetKontak: "Hubungi koordinator",
  kosongJudul: "Perjalanan belum diisi",
  kosongIsi: "Kamu akan diberi kabar",
};

export type Panduan = {
  id: string;
  judul: string;
  sub: string;
  /** "pelatihan" selalu ada; "panitia" ditulis panitia dan bisa belum ada. */
  kelompok: "pelatihan" | "panitia";
  isi?: string[];
  tombol?: string;
};

// [36440] Panduan · Daftar; isi dari [36519] [36554] [36586] [36618].
export const PANDUAN: Panduan[] = [
  { id: "jejak-karbon", judul: "Jejak karbon", sub: "Cara membaca angkamu, langkah demi langkah", kelompok: "pelatihan" },
  {
    id: "denah-venue", judul: "Denah venue", sub: "Letak ruang sesi dan jalan menuju ke sana.", kelompok: "panitia",
    isi: ["Denah ini membantu menemukan ruang sesi dan jalan antar ruangan.", "Panitia memperbarui denah kalau ada perubahan ruang."],
  },
  {
    id: "hotel-fasilitas", judul: "Hotel dan fasilitas", sub: "Fasilitas hotel dan cara memakainya.", kelompok: "panitia",
    isi: ["Info fasilitas hotel yang boleh kamu pakai selama acara.", "Ada pertanyaan soal kamar atau fasilitas? Hubungi panitia lewat menu Bantuan."],
  },
  {
    id: "dress-code", judul: "Dress code per hari", sub: "Pakaian yang cocok untuk tiap hari acara.", kelompok: "panitia",
    isi: ["Dress code berbeda di tiap hari acara.", "Detail tiap hari ditulis panitia di halaman ini."],
  },
  {
    id: "tata-tertib", judul: "Tata tertib", sub: "Aturan bersama selama acara.", kelompok: "panitia",
    isi: ["Tata tertib berlaku untuk semua peserta selama acara.", "Baca ringkasannya di sini, berkas lengkap bisa dibuka di bawah."],
    tombol: "Buka berkas",
  },
];

// [36440] [36696] [36789] teks tetap layar Panduan.
export const LAYAR_PANDUAN = {
  judul: "Panduan",
  labelPelatihan: "PELATIHAN",
  tersediaOffline: "Tersedia offline",
  menungguJudul: "Menunggu pembaruan sistem",
  menungguIsi: "Panduan tampil setelah pembaruan selesai.",
};

// [36823] Bantuan.
export const BANTUAN = {
  judul: "Bantuan",
  caraPakaiLabel: "CARA PAKAI",
  caraPakai: ["Beranda: yang perlu dilakukan sekarang", "Agenda: jadwal 4 hari", "Momen: geser foto, ketuk kamera"],
  catatanKarbon: "Cara membaca Jejak karbon ada di Panduan.",
  tautanKarbon: "Buka panduan Jejak karbon",
  faqLabel: "PERTANYAAN UMUM",
  faq: [
    {
      tanya: "Bagaimana cara absen?",
      jawab: "Absen lewat scan wajah di tablet panitia di pintu ruang sesi. Hadapkan wajahmu ke kamera tablet saat absen dibuka. Kalau belum tercatat, minta panitia mencatat kehadiranmu.",
    },
    {
      tanya: "Bagaimana cara mengirim foto?",
      jawab: "Di tab Momen, ketuk tombol kamera. Foto bisa dibatalkan dalam 5 detik, dan kalau tidak ada sinyal, foto menunggu lalu terkirim sendiri.",
    },
    {
      tanya: "Notifikasi tidak muncul",
      jawab: "Cek izinnya di Saya, Pengaturan, Notifikasi. Pukul 21.00 sampai 06.00 hanya pengumuman panitia dan perubahan jadwal yang dikirim ke HP.",
    },
    {
      tanya: "Cara memasang WAM ke layar utama",
      jawab: "Di iPhone, notifikasi hanya masuk lewat WAM yang dipasang ke layar utama. Langkah untuk HP-mu ada di Pengaturan, Notifikasi.",
      tautan: "Buka Pengaturan",
    },
  ],
  kontakLabel: "MASIH BUTUH BANTUAN?",
};

export type JenisNotifikasi = "undangan" | "pengumuman" | "jadwal" | "kumpul" | "misi" | "tag" | "absen" | "wrapped" | "kamar";

export type Notifikasi = {
  id: string;
  jenis: JenisNotifikasi;
  ikon: IconName;
  judul: string;
  isi: string;
  /** Jam "HH.MM" untuk hari ini, atau tanggal pendek seperti di desain. */
  waktu: string;
  dibaca: boolean;
  /** Baris kecil di sheet pengumuman. */
  sumber?: string;
};

// [40818] Notifikasi · Daftar lengkap (urutan seperti di desain); sheet [41057] untuk pengumuman.
export const NOTIFIKASI: Notifikasi[] = [
  { id: "n-undangan", jenis: "undangan", ikon: "envelope-simple", judul: "Sebuah undangan menantimu, Rani", isi: "Award Night · WAM 2026", waktu: "10.45", dibaca: false },
  {
    id: "n-lift", jenis: "pengumuman", ikon: "megaphone", judul: "Jalan ke Aula Utama lewat lobby timur", isi: "Lift barat sedang dirawat.", waktu: "10.30", dibaca: false,
    sumber: "Pengumuman panitia · 10.30",
  },
  { id: "n-jadwal", jenis: "jadwal", ikon: "calendar-blank", judul: "Jadwal berubah", isi: "Pemaparan selesai 12.30. Makan siang mundur 30 menit.", waktu: "10.20", dibaca: false },
  { id: "n-kumpul", jenis: "kumpul", ikon: "users-three", judul: "Panggilan kumpul", isi: "Kumpul besok jadi 08.15. Tadinya 08.30.", waktu: "09.50", dibaca: false },
  {
    id: "n-misi-setuju", jenis: "misi", ikon: "trophy", judul: "Misi kelompokmu disetujui",
    isi: "Foto di depan tugu apel dari Rani menambah 40 poin untuk Paralayang.", waktu: "09.05", dibaca: true,
  },
  {
    id: "n-misi-tolak", jenis: "misi", ikon: "trophy", judul: "Misi kelompokmu belum disetujui",
    isi: "Foto belum memenuhi syarat misi. Kamu bisa kirim foto lain.", waktu: "09.00", dibaca: true,
  },
  { id: "n-tag", jenis: "tag", ikon: "tag", judul: "Kamu ditandai", isi: "Sari menandaimu di foto misi Selfie dengan teman sekamar.", waktu: "09.30", dibaca: true },
  { id: "n-absen", jenis: "absen", ikon: "calendar-check", judul: "Absen dibuka", isi: "Absen Pemaparan departemen sudah dibuka. Tutup 12.30.", waktu: "07.40", dibaca: true },
  { id: "n-wrapped", jenis: "wrapped", ikon: "film-slate", judul: "Wrapped-mu sudah siap, Rani", isi: "WAM Wrapped · 5 sampai 8 Januari 2027", waktu: "Jum, 8 Jan", dibaca: true },
  { id: "n-kamar", jenis: "kamar", ikon: "key", judul: "Kamar", isi: "Kamarmu siap: Kamar 214, lantai 2.", waktu: "Sel, 5 Jan", dibaca: true },
];

// [40818] [40930] [40947] [41042] teks tetap layar Notifikasi.
export const LAYAR_NOTIFIKASI = {
  judul: "Notifikasi",
  labelBelumDibaca: "BELUM DIBACA",
  labelSebelumnya: "SEBELUMNYA",
  kosongJudul: "Belum ada notifikasi",
  kosongIsi: "Kabar dari panitia dan jadwal yang berubah muncul di sini.",
  hpMatiJudul: "Notifikasi di HP mati",
  hpMatiIsi: "Kabar dari panitia tidak masuk ke HP-mu.",
  hpMatiTombol: "Aktifkan",
  galatJudul: "Belum dapat dimuat",
  galatIsi: "Periksa sambungan internetmu, lalu coba lagi.",
  galatTombol: "Coba lagi",
  judulSheetPengumuman: "Pengumuman",
};

export type BarisPengaturan = {
  id: string;
  label: string;
  ikon: IconName;
  sub?: string;
  /** switch = sakelar; tautan = panah ke layar atau sheet. */
  jenis: "switch" | "tautan";
  /** Nilai bawaan sakelar. */
  aktif?: boolean;
  /** Teks nilai di kanan (Bahasa). */
  nilai?: string;
  /** Lencana hijau di kanan (Notifikasi di HP). */
  lencana?: string;
};

export type BagianPengaturan = { judul: string; baris: BarisPengaturan[]; catatan?: string };

// [37133] Pengaturan · Utama: urutan, ikon, dan nilai bawaan sakelar dari PNG frame.
export const PENGATURAN: BagianPengaturan[] = [
  {
    judul: "TAMPILAN",
    baris: [
      { id: "bahasa", label: "Bahasa", ikon: "translate", jenis: "tautan", nilai: "Indonesia" },
      { id: "kurangi-gerak", label: "Kurangi gerak", ikon: "pause", jenis: "switch", aktif: false },
    ],
  },
  {
    judul: "NOTIFIKASI",
    baris: [
      { id: "game-misi", label: "Game dan misi", ikon: "target", jenis: "switch", aktif: true },
      { id: "kabar-panitia", label: "Kabar dari panitia", ikon: "bell-ringing", jenis: "switch", aktif: true },
      { id: "pengingat-agenda", label: "Pengingat agenda", ikon: "hourglass-medium", jenis: "switch", aktif: true },
      { id: "notifikasi-hp", label: "Notifikasi di HP", ikon: "device-mobile", sub: "Kabar penting masuk ke HP-mu.", jenis: "tautan", lencana: "Aktif" },
      { id: "pasang-layar-utama", label: "Pasang ke layar utama", ikon: "plus-square", sub: "Buka WAM dari ikonnya", jenis: "tautan" },
    ],
    catatan: "Pukul 21.00 sampai 06.00 hanya pengumuman panitia dan perubahan jadwal yang dikirim ke HP.",
  },
  {
    judul: "MISI",
    baris: [{ id: "ajukan-otomatis", label: "Ajukan fotoku otomatis", ikon: "camera", jenis: "switch", aktif: true }],
    catatan: "Fotomu yang memenuhi syarat misi diajukan otomatis untuk kelompokmu. Foto anggota lain tidak terpengaruh.",
  },
  {
    judul: "MOMEN",
    baris: [{ id: "simpan-galeri", label: "Simpan foto ke galeri HP", ikon: "images", jenis: "switch", aktif: true }],
    catatan: "Salinan asli, tanpa tanda, ikut disimpan di HP tiap kamu mengirim foto. Sama dengan tombol Galeri HP di kamera.",
  },
  {
    judul: "WAM WRAPPED",
    baris: [
      {
        id: "ikut-wrapped", label: "Ikut WAM Wrapped", ikon: "film-slate", jenis: "switch", aktif: true,
        sub: "Ringkasan acaramu dibuat dari data milikmu sendiri dan hanya terlihat olehmu.",
      },
    ],
  },
  {
    judul: "AKUN",
    baris: [{ id: "ganti-password", label: "Ganti password", ikon: "lock-simple", sub: "Pakai password baru untuk masuk.", jenis: "tautan" }],
  },
  {
    judul: "BANTUAN",
    baris: [
      { id: "bantuan", label: "Bantuan", ikon: "lifebuoy", sub: "Cara pakai dan pertanyaan umum.", jenis: "tautan" },
      { id: "hubungi-panitia", label: "Hubungi panitia", ikon: "phone", sub: "Tanya langsung kalau ada kendala.", jenis: "tautan" },
    ],
  },
];

// [37133] [37360] [37525] [39575] [39751] teks tetap layar Pengaturan.
export const LAYAR_PENGATURAN = {
  judul: "Pengaturan",
  versi: "WAM 2026 · versi 1.0",
  offline: "Offline. Perubahan disimpan setelah tersambung lagi.",
  toastPassword: "Password baru tersimpan. HP lain perlu masuk lagi.",
  gantiPassword: {
    judul: "Ganti password",
    kolom: ["Password saat ini", "Password baru", "Ulangi password baru"],
    aturan: ["Minimal 8 karakter", "Ada angka atau simbol", "Berbeda dari password saat ini"],
    petunjuk: "Isi ketiganya sesuai aturan untuk menyimpan.",
    galatUlangi: "Belum sama dengan password baru.",
    simpan: "Simpan",
  },
  /** [37690] baris perangkat di sheet Notifikasi di HP. */
  perangkatContoh: "HP ini · iPhone · iOS 17.2 · Safari",
};

// [1905] Undangan, amplop tersegel; [1917] kartu terbuka (halaman 06). Dibuka dari notifikasi undangan.
export const UNDANGAN_AWARD = {
  kicker: "Undangan khusus",
  judulGaris: "AWARD",
  judul: "Night",
  petunjuk: "Ketuk segel untuk membuka",
  hurufSegel: "W",
  tanggal: "Kamis, 7 Januari 2027",
  untuk: "Untuk",
  acara: "AWARD NIGHT",
  rincian: "Kamis, 7 Januari 2027  ·  18.00 WIB  ·  Aula Utama",
  pesan: "Rani, lebih dari lima tahun bersama Werkudara, dan Divisi Kreatif tidak sama tanpamu. Kursimu sudah kami siapkan.",
  konfirmasi: "Konfirmasi hadir",
  /** Tidak ada frame sesudah konfirmasi; dua teks ini tambahan aplikasi. */
  terkonfirmasi: "Kehadiran terkonfirmasi",
  toast: "Kehadiranmu tercatat. Sampai jumpa di Award Night.",
};
