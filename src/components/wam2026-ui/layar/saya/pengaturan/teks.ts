/*
 * Teks sheet Pengaturan yang belum ada di data/saya.ts, persis seperti desain halaman 16.
 * Notifikasi di HP: [37690] [37848] [38012] [38180] [38348] [38513] [38859] [39021] [41726].
 * Pasang ke layar utama: [41358] iPhone Safari, [41545] Android Chrome; tab peramban lain memakai isi sheet yang
 * sama di frame Mulai: [41968] Chrome di iPhone, [42044] Samsung Internet, [42114] Chrome di laptop, [42186] Edge,
 * [42258] Safari di Mac.
 */

export const SHEET_NOTIFIKASI = {
  judul: "Notifikasi di HP",
  perangkatLama: "HP ini · iPhone · iOS 15.8 · Safari",
  aktifkan: "Aktifkan notifikasi",
  izinPetunjuk: "HP akan bertanya izin: pilih Izinkan. Izin hanya diminta saat kamu mengetuk tombol ini.",
  caraPasang: "Cara pasang aplikasi dan aktifkan notifikasi",
  senyap: "Pukul 21.00 sampai 06.00 hanya pengumuman panitia dan perubahan jadwal yang dikirim ke HP.",
  saklarJudul: "Notifikasi di HP",
  saklarInfo: "Aktif di HP ini",
  labelTes: "TES NOTIFIKASI",
  kirimTes: "Kirim tes",
  tesDitutup: "Tes dengan aplikasi ditutup",
  terkirim: "Terkirim. Notifikasinya muncul dalam beberapa detik.",
  gagal: "Tes belum terkirim. Periksa sambungan, lalu coba lagi.",
  hitungPetunjuk: "Tutup aplikasi sekarang dan kunci layar. Notifikasi dikirim dalam 8 detik.",
  hitungDetik: 8,
  satuanDetik: "detik",
  sudahMuncul: "Sudah muncul?",
  yaMuncul: "Ya, muncul",
  tidakMuncul: "Tidak muncul",
  iphoneInfo: "Di iPhone (iOS 16.4 ke atas), notifikasi hanya bisa masuk lewat WAM yang dipasang di layar utama, bukan dari Safari.",
  pasangDulu: "Pasang dulu",
  iosLamaInfo:
    "iOS kamu 15.8: notifikasi butuh iOS 16.4 atau lebih baru. Perbarui di Pengaturan > Umum > Pembaruan Perangkat Lunak; sampai itu, kabar tetap masuk lewat lonceng di aplikasi.",
  perluDiperbarui: "Perlu diperbarui",
  diblokir: "Notifikasi diblokir di HP ini",
  ditolakIsi: "HP ini menolak notifikasi. Coba lagi, atau periksa izin notifikasi WAM.",
  labelCaraBuka: "CARA MEMBUKANYA",
  caraBuka: [
    {
      judul: "Terblokir? Buka Pengaturan iPhone",
      isi: "Buka Pengaturan → Pemberitahuan, ketuk WAM, lalu nyalakan Izinkan Pemberitahuan (Allow Notifications).",
    },
    { judul: "Pengaturan → Notifikasi → nyalakan", isi: "Di WAM, buka Pengaturan → Notifikasi, lalu nyalakan sakelar Notifikasi di HP." },
  ],
  cobaLagi: "Coba aktifkan lagi",
} as const;

export type Langkah = { judul: string; isi: string };
export type IdPerangkat = "iphone" | "android" | "laptop";
export type Peramban = { id: string; label: string; nama: string; langkah: Langkah[] };

export const SHEET_PASANG = {
  judul: "Pasang WAM ke layar utama",
  perangkat: [
    { nilai: "iphone", label: "iPhone & iPad" },
    { nilai: "android", label: "Android" },
    { nilai: "laptop", label: "Laptop" },
  ] as { nilai: IdPerangkat; label: string }[],
  subjudul: (nama: string) => `Cara memasang di ${nama}`,
  penutup: "Lalu buka WAM dari ikonnya, masuk, dan izinkan notifikasi.",
};

export const PERAMBAN: Record<IdPerangkat, Peramban[]> = {
  iphone: [
    {
      id: "safari", label: "Safari", nama: "Safari",
      langkah: [
        {
          judul: "Buka WAM di Safari, ketuk •••",
          isi: "Tombol ••• ada di samping alamat. Kalau tata letak Tab-mu Bawah atau Atas, langsung ketuk tombol Bagikan (kotak dengan panah ke atas).",
        },
        { judul: "Ketuk Bagikan", isi: "Daftar pilihan berbagi akan terbuka (Share)." },
        {
          judul: "Ketuk Tambah ke Layar Utama",
          isi: "Gulir daftarnya ke bawah (Add to Home Screen). Tidak ada? Di paling bawah ketuk Edit Tindakan, lalu tambahkan Tambah ke Layar Utama.",
        },
        {
          judul: "Nyalakan Buka sebagai App Web, ketuk Tambah",
          isi: "Sakelar Buka sebagai App Web (Open as Web App) harus menyala, lalu ketuk Tambah (Add). Ikon WAM muncul di Layar Utama.",
        },
      ],
    },
    {
      id: "chrome", label: "Chrome", nama: "Chrome",
      langkah: [
        { judul: "Buka WAM di Chrome, ketuk Bagikan", isi: "Tombol Bagikan ada di sebelah kanan kolom alamat." },
        { judul: "Ketuk Tambah ke Layar Utama", isi: "Gulir daftarnya sampai ada Tambah ke Layar Utama (Add to Home Screen)." },
        { judul: "Periksa namanya, ketuk Tambah", isi: "Biarkan namanya WAM, lalu ketuk Tambah (Add). Ikon WAM muncul di Layar Utama." },
      ],
    },
  ],
  android: [
    {
      id: "chrome", label: "Chrome", nama: "Chrome",
      langkah: [
        { judul: "Buka WAM di Chrome, ketuk ⋮", isi: "Tombol Lainnya (⋮) ada di sebelah kanan kolom alamat." },
        {
          judul: "Ketuk Instal dan buat pintasan",
          isi: "Pilih Instal dan buat pintasan (Install and create shortcut). Tidak ada? Perbarui Chrome dulu di Play Store.",
        },
        { judul: "Ketuk Instal", isi: "Ikuti petunjuk di layar. WAM muncul di layar utama dan di daftar aplikasi." },
      ],
    },
    {
      id: "samsung", label: "Samsung Internet", nama: "Samsung Internet",
      langkah: [
        {
          judul: "Buka WAM di Samsung Internet, ketuk ikon +",
          isi: "Untuk situs yang bisa di-install, ikon bintang di bilah alamat berganti menjadi ikon tambah (+).",
        },
        {
          judul: "Pilih layar utama (Home screen)",
          isi: "Lalu konfirmasi. Tidak ada ikon +? Buka menu ≡ di kanan bawah, pilih Add page to, lalu Home screen. Nama menunya bisa berbeda di HP-mu.",
        },
      ],
    },
  ],
  laptop: [
    {
      id: "chrome", label: "Chrome", nama: "Chrome",
      langkah: [
        {
          judul: "Klik ikon Instal di kolom alamat",
          isi: "Ikonnya di kanan kolom alamat. Tidak ada? Klik Lainnya (⋮) → Transmisikan, simpan, dan bagikan → Instal halaman sebagai aplikasi.",
        },
        { judul: "Klik Instal", isi: "Ikuti petunjuk di layar. WAM terbuka di jendelanya sendiri." },
      ],
    },
    {
      id: "edge", label: "Edge", nama: "Edge",
      langkah: [
        {
          judul: "Klik Instal saat Edge menawarkan",
          isi: "Kalau tidak ada tawaran: klik Pengaturan dan lainnya (ikon tiga titik) → Alat lainnya → Aplikasi → Instal situs ini sebagai aplikasi.",
        },
        { judul: "Klik Instal", isi: "WAM terbuka di jendelanya sendiri. Semua aplikasi yang sudah di-install ada di edge://apps." },
      ],
    },
    {
      id: "safari-mac", label: "Safari (Mac)", nama: "Safari (Mac)",
      langkah: [
        {
          judul: "Bagikan → Tambahkan ke Dock → Tambah",
          isi: "Di Safari (macOS Sonoma 14 atau lebih baru), klik tombol Bagikan di bar alat, pilih Tambahkan ke Dock (Add to Dock), lalu klik Tambah. Ikon WAM muncul di Dock.",
        },
      ],
    },
  ],
};

/** Placeholder kolom Ganti password [39575]. */
export const PLACEHOLDER_PASSWORD = ["Masukkan password", "Masukkan password baru", "Ulangi password baru"] as const;

/** Isi contoh keadaan galat [39751]: password baru 10 karakter, ulangan 8 karakter (belum sama). */
export const CONTOH_GALAT_PASSWORD = { saatIni: "wamlama1", baru: "wam2026bar", ulangi: "wam2026b" };
