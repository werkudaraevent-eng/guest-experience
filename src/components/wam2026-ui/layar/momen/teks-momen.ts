/*
 * Teks layar Momen dan Mozaik yang belum ada di data/, ditulis persis seperti desain halaman 13, 14, 26.
 * Angka dan orang tetap dari data/momen.ts dan data/orang.ts.
 */

export const TEKS_MOMEN = {
  judul: "Momen",
  foto: "Foto",
  /** Revisi pemilik 19 Des: pintu masuk Galeri (Fotoku dan Mozaik) di kepala Momen. */
  galeri: "Galeri",
  modeTimeline: "Timeline",
  modeInstan: "Instan",
  // Revisi pemilik 19 Des: ketuk tombol reaksi membuka pilihan reaksi, bukan langsung Suka.
  pilihReaksi: "Pilih reaksi",
  beriReaksi: "Beri reaksi",
  reaksimu: (label: string) => `Reaksimu ${label}. Ketuk untuk ganti`,
  // [106533] v04
  unggahanBaru: (n: number) => `${n} unggahan baru`,
  // [106626] v05
  mengunggah: (n: number) => `Mengunggah ${n} foto`,
  fotoKe: (ke: number, dari: number) => `Foto ${ke} dari ${dari}`,
  batal: "Batal",
  // [106777] v07, [122337] i04
  kosongJudul: "Belum ada momen",
  kosongIsi: "Foto pertama dari acara muncul di sini. Ketuk Foto untuk mulai.",
  ambilFoto: "Ambil foto",
  // [106828] v08, [122385] i05
  offline: "Offline. Menampilkan momen yang sudah dimuat.",
  // [106894] v09, [122451] i06
  galatJudul: "Momen belum dapat dimuat",
  galatIsi: "Periksa sambungan internetmu, lalu coba lagi.",
  cobaLagi: "Coba lagi",
  // [106251] v01
  lihatSemua: (n: number) => `Lihat semua ${n} komentar`,
  tulisKomentar: "Tulis komentar",
  tulisPertama: "Tulis komentar pertama",
  // [107680] v14
  belumAdaKomentar: "Belum ada komentar",
  tulisPertamaUntuk: (nama: string) => `Tulis komentar pertama untuk foto ${nama}.`,
  // [106942] v10
  komentar: "Komentar",
  balas: "Balas",
  laporkan: "Laporkan",
  hapus: "Hapus",
  // [107118] v11
  membalas: (nama: string) => `Membalas ${nama}`,
  // [107286] v12
  hapusJudul: "Hapus komentarmu?",
  hapusIsi: "Komentar hilang dari unggahan ini dan tidak bisa dikembalikan.",
  hapusKomentar: "Hapus komentar",
  // [107474] v13
  laporJudul: "Laporkan komentar",
  laporIsi: "Panitia meninjau laporanmu. Penulis komentar tidak tahu siapa yang melapor.",
  alasan: "Alasan",
  kirimLaporan: "Kirim laporan",
  // [107760] v15
  reaksi: "Reaksi",
  semua: (n: number) => `Semua ${n}`,
  // [107933] v16
  offlineKomentar: "Offline. Komentar terkirim saat sambungan kembali.",
  kirimUlang: "Kirim ulang",
  // [124237] m23, [124307] m24
  toastTersimpan: "Terkirim. Salinan asli juga tersimpan di HP.",
  toastGagalSimpan: "Foto asli belum bisa disimpan di HP. Fotomu tetap terkirim.",
  /** Tidak ada di desain: umpan balik sesudah Kirim laporan (R-26). */
  toastLaporan: "Laporan terkirim ke panitia.",
} as const;

export const TEKS_MOZAIK = {
  judul: "Mozaik",
  dariTarget: "dari 1.200 foto",
  fotoTerkumpul: "foto terkumpul",
  fotoku: "fotoku",
  pesertaIkut: "peserta ikut",
  tandaiFotoku: "Tandai fotoku",
  fotokuDitandai: "Fotoku ditandai",
  // [17951], [18006]
  kicker: "MOZAIK",
  caraKerja: "Cara kerja Mozaik",
  aturanMain: "Aturan main",
  okeSiap: "Oke, siap",
  pengaturan: "Pengaturan",
  // [18085], [18103]
  memuat: "Memuat mozaik. Foto muncul satu per satu.",
  galatJudul: "Foto belum dapat dimuat",
  galatIsi: "Periksa sambungan internetmu, lalu coba lagi.",
  cobaLagi: "Coba lagi",
  // Revisi pemilik 19 Des: mozaik bisa diperbesar dan tiap kotak bisa dibuka.
  labelPenampil: "Mozaik WAM 2026. Cubit dua jari atau pakai tombol plus dan minus untuk memperbesar",
  petunjukZoom: "Cubit dua jari untuk memperbesar. Ketuk kotak untuk membuka fotonya.",
  perbesar: "Perbesar mozaik",
  perkecil: "Perkecil mozaik",
  ukuran: (persen: number) => `Ukuran ${persen} persen`,
  ukuranMozaik: "Ukuran mozaik",
  kotakKosong: "Kotak ini belum terisi foto.",
  fotoDari: (nama: string) => `Foto dari ${nama}`,
  fotomuDiMozaik: "Fotomu di mozaik",
  bukaDiMomen: "Buka di Momen",
} as const;

/** Layar Galeri (Fotoku dan pintu masuk Mozaik). */
export const RUTE_GALERI = "momen/fotoku";

/** Foto kecil di kartu Mengunggah (v05). */
export const FOTO_UNGGAH = "/dev/wam2026-ui/foto-unggah-taman.jpg";
