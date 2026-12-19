
import type { TingkatGts } from "../../../data/game-gts";

/*
 * Data tambahan kendali-a (dummy). Teks yang tertulis di desain tetapi belum ada di data/:
 * 74779 dan 104988 (jendela sesi panitia), 74890 (slot Sesi 2), 76166 dan 109038 (teks TV), 109507 (kendali vote).
 */

// 74779 A01 Kendali 2 sesi: baris jam tiap sesi persis desain (Sesi 2 menulis 1,5 jam, data GTS_SESI menulis sekitar 1 jam)
export const GTS_JENDELA_KENDALI: Record<1 | 2, string> = {
  1: "Dibuka panitia, contoh 10.30 sampai 11.30 · 4 tingkat dan bonus, sekitar 20 menit per peserta",
  2: "1,5 jam sebelum tiba, contoh 15.30 sampai 16.30 · 4 tingkat dan bonus, sekitar 20 menit per peserta",
};

export const GTS_TEKS_KENDALI = {
  ingatkan: "Ingatkan yang menunggu sinkron untuk membuka aplikasi saat sinyal ada.",
  catatanTutup: "Tutup dan simpan meminta konfirmasi dulu. Poin yang masuk setelah ditutup tetap diterima bila jam selesainya masih di dalam jendela sesi.",
  fotoSesiInfo: "5 slot per sesi: 4 tingkat dan 1 bonus",
  catatanFoto: "Foto, jawaban, dan poin diubah admin di Admin game, tab Guess the Spot. Panitia di lapangan cukup memeriksa semua slot siap sebelum membuka sesi.",
  /** Lama jendela saat Sesi 2 dibuka dari tombol Buka 1 jam. */
  bukaMenit: 60,
} as const;

/** Slot Sesi 2 (dummy): desain 74890 hanya menampilkan Sesi 1; spot Sesi 2 diambil dari pilihan jawaban di data GTS. */
export const GTS_SLOT_SESI_2: { tingkat: TingkatGts; keping: number; jawaban: string }[] = [
  { tingkat: 1, keping: 16, jawaban: "Coban Rondo" },
  { tingkat: 2, keping: 25, jawaban: "Jatim Park 1" },
  { tingkat: 3, keping: 36, jawaban: "Eco Green Park" },
  { tingkat: 4, keping: 49, jawaban: "Pemandian Air Panas Cangar" },
  { tingkat: "bonus", keping: 64, jawaban: "Museum Satwa (Jatim Park 2)" },
];

// 75783, 75917, 76055 catatan bawah kendali Karaoke
export const KARAOKE_TEKS_KENDALI = {
  aktifSetelah: "Aktif setelah vote penampilan 6 ditutup.",
  nilaiTersembunyi: "Nilai tetap tersembunyi. Pemenang dan poin dibuka di Award Night Hari 3 pukul 18.00.",
  hanyaMenghitung: "Layar hanya menghitung suara masuk. Peserta yang tidak hadir karena rapat tidak dihitung sebagai penonton.",
  /** Jendela vote tiap penampilan (data KARAOKE_BOBOT.jendelaVote = 90 detik). */
  jendelaDetik: 90,
} as const;

// 76166 S01, 76201 S02
export const KARAOKE_TEKS_TV = {
  merek: "Karaoke Battle WAM",
  garisBawah: "Buka aplikasi WAM di HP untuk menilai. Nilai disembunyikan dan diumumkan bersama di Award Night Hari 3 pukul 18.00.",
  kickerPenutup: "MALAM KARAOKE BATTLE",
  pengumuman: "Pemenang dan poin diumumkan di Award Night Hari 3 pukul 18.00",
} as const;

// 109038 S01, 109073 S02
export const VOTE_TEKS_TV = {
  merek: "Vote WAM",
  pemilih: "Semua peserta memilih",
  garisBawah: "Buka aplikasi WAM di HP, lalu pilih lewat kartu Vote. Hasil dibuka MC sesudah vote ditutup.",
  rahasia: "Pilihan tetap rahasia",
} as const;

// 109507 A01, 109729 A04, 109810 A05
export const VOTE_TEKS_KENDALI = {
  catatan: "Nilai tidak tampil di HP panitia. Hasil hanya dibuka MC lewat layar besar.",
  /** Durasi vote Foto terbaik dalam menit (VOTE_FOTO_TERBAIK.durasi = 10 menit). */
  durasiFotoMenit: 10,
} as const;



