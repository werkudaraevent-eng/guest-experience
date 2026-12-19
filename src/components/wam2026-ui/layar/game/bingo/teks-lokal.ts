/*
 * Teks dan angka desain halaman 22 yang belum ada di data/ atau berbeda dengan data/.
 * Desain menang (salinan FigCraft lebih baru). Usulan pindah ke data/game-bingo.ts ada di laporan agen.
 */

/** Sisa waktu yang tertulis di tiap frame, titik awal hitung mundur. */
export const SISA_FRAME = {
  papanAwal: "00:46:20", // 76357 P03
  misi: "00:45:10", // 76647 P04
  pratinjau: "00:45:10", // 76892 P06
  memeriksa: "00:45:10", // 76948 P07
  hasilSah: "00:44:50", // 76815 P08
  garisPertama: "00:44:30", // 76983 P09
  ditinjau: "00:43:00", // 76701 P10
  ditolak: "00:41:20", // 76756 P11
  papanGaris: "00:41:00", // 77070 P12
  papanCandidSah: "00:39:10", // 114471 P13
  beranda: "00:42:40", // 76281 P01
} as const;

/** 76892 P06: label anggota persis desain (data menulis departemen lain, mis. "Rani · FIN"). */
export const TANDAI_ANGGOTA: { id: string; label: string }[] = [
  { id: "rani", label: "Rani · CRE" },
  { id: "dimas", label: "Dimas · IT" },
  { id: "sari", label: "Sari · HR" },
  { id: "bima", label: "Bima · OPS" },
  { id: "nanda", label: "Nanda · SLS" },
  { id: "raka", label: "Raka · EVT" },
];

/** 76892 P06: tiga anggota pertama sudah ditandai. */
export const TANDAI_AWAL = ["rani", "dimas", "sari"];

/** 76647 P04: syarat Street Food (data menulis "Di area BNS"). */
export const SYARAT_LOKAL: Record<string, string[]> = {
  "street-food": ["Kamera langsung dari aplikasi", "Di area Batu Night Spectacular", "Minimal 2 hidangan di meja"],
};

/** 76869 P05: chip lokasi di kamera. */
export const LOKASI_KAMERA = "Di area BNS";

/** 76948 P07: lama pemeriksaan tiruan sebelum hasil keluar (desain: biasanya 3 sampai 8 detik). */
export const LAMA_PERIKSA_MS = 4000;

export const TEKS = {
  kicker: "NIGHT BINGO",
  kelompok: "Kelompok Paralayang",
  ambilFoto: "Ambil foto bukti",
  ambilUlang: "Ambil ulang",
  anggotaJudul: "Anggota di foto ini",
  anggotaPetunjuk: "Ketuk untuk tandai",
  kirim: "Kirim bukti",
  memeriksaJudul: "Memeriksa foto",
  memeriksaIsi: "Biasanya 3 sampai 8 detik. Kotak terkunci untuk timmu supaya tidak terkirim dua kali.",
  lanjutPapan: "Lanjut lihat papan",
  kembaliPapan: "Kembali ke papan",
  poinDidapat: "POIN DIDAPAT",
  poinSekarang: "Poin tim sekarang",
  bonusGaris: "Bonus garis lurus",
  menungguPanitia: "Menunggu panitia",
  notifPanitia: "Kamu dapat notifikasi saat panitia memutuskan.",
  tarik: "Tarik kiriman",
  fotoUlang: "Foto ulang",
  mintaCek: "Minta cek panitia",
  /** Tidak ada di desain: umpan balik sesudah Minta cek panitia (dilaporkan ke koordinator). */
  mintaCekTerkirim: "Permintaan cek terkirim ke panitia",
  kesempatan: (sisa: string) => `Kesempatan kirim ulang: ${sisa}`,
  melengkapi: (nama: string, bonus: number) => `Kotak ini melengkapi ${nama} (+${bonus} pt).`,
  toastSah: (judul: string, poin: number) => `Sah ${judul} · +${poin} pt`,
  kilat: "Kilat",
  balik: "Balik",
  legendaBingkai: "Bingkai merah: bagian garis",
} as const;
