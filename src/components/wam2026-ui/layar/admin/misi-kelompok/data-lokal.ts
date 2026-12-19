import { anggotaKelompok } from "../../../data/orang";
import type { IdKelompok } from "../../../data/types";

/*
 * Data dummy layar admin Misi (desain 34: 63949, 120118, 64316, 64615, 64948, 65236, 65372, 65512) dan
 * Bagi kelompok (desain 18: 73201). Teks dan angka persis desain. Nilai yang tidak tertulis di desain
 * (isian laci untuk misi selain Tiga kelompok dan Alun-Alun, tiga kiriman tinjauan terakhir) disusun dari
 * teks kartu yang sama supaya laci dan antrean berisi.
 */

export type Deteksi = "Hanya yang pasti cocok" | "Termasuk yang mungkin cocok" | "Mati";
export const PILIHAN_DETEKSI: Deteksi[] = ["Hanya yang pasti cocok", "Termasuk yang mungkin cocok", "Mati"];
export const PILIHAN_JENIS = ["Foto langsung"];
export const PILIHAN_SIAPA = ["Orang dari kelompok lain", "Anggota kelompok", "BOD", "Panitia", "Orang dari departemen lain"];

export type JenisMisiAdmin = "kelompok" | "mandiri";

export type MisiAdmin = {
  id: string;
  jenis: JenisMisiAdmin;
  tema: string;
  judul: string;
  poin: number;
  aktif: boolean;
  tinjauDulu: boolean;
  deteksi: Deteksi;
  /** Baris aturan kartu tanpa bagian "maks N kirim". */
  ringkas: string;
  maks: number | null;
  /** Akhiran batas kirim di kartu: " per kelompok", " per orang", atau kosong. */
  akhiranMaks: string;
  penjelasan: string;
  lokasi?: { nama: string; lintang: string; bujur: string; radius: string };
  tandai?: { jumlah: string; siapa: string; wajib: boolean };
  pose?: { label: string; isi: string };
  jam?: { mulai: string; sampai: string };
  selesai: number;
  menunggu: number;
  ditolak: number;
};

type Isian = Omit<MisiAdmin, "jenis" | "aktif" | "tema" | "akhiranMaks"> & { akhiranMaks?: string };
const kel = (tema: string, m: Isian): MisiAdmin => ({ jenis: "kelompok", aktif: true, tema, akhiranMaks: "", ...m });
const man = (tema: string, m: Isian): MisiAdmin => ({ jenis: "mandiri", aktif: true, tema, akhiranMaks: " per orang", ...m });

const JAM_JELAJAH = { mulai: "07 Jan 2027, 12.30", sampai: "07 Jan 2027, 16.00" };
const JAM_AWARD = { mulai: "07 Jan 2027, 18.00", sampai: "08 Jan 2027, 00.00" };

// [63949] Admin · Misi · Daftar: 13 misi, 5 tema, 800 poin. Penjelasan dari data/misi.ts kecuali yang tertulis di laci 64316 dan 64615.
export const MISI_ADMIN_AWAL: MisiAdmin[] = [
  kel("Foto Kelompok", {
    id: "foto-kelompok-lengkap", judul: "Foto kelompok lengkap", poin: 90, tinjauDulu: true, deteksi: "Hanya yang pasti cocok",
    ringkas: "Semua anggota kelompok tampak di foto", maks: 3, akhiranMaks: " per kelompok",
    penjelasan: "Semua anggota kelompok satu foto, dengan gaya yang menggambarkan nama kelompok.",
    tandai: { jumlah: "10", siapa: "Anggota kelompok", wajib: true }, selesai: 4, menunggu: 1, ditolak: 0,
  }),
  kel("Foto Kelompok", {
    id: "sate-pertama", judul: "Sate pertama di Batu", poin: 40, tinjauDulu: false, deteksi: "Hanya yang pasti cocok",
    ringkas: "Foto kelompok dengan sate · di lokasi makan malam", maks: 2,
    penjelasan: "Foto kelompok bersama live grilling sate saat penyambutan di hari pertama.",
    pose: { label: "Sate", isi: "Sate tampak di foto" }, selesai: 3, menunggu: 1, ditolak: 1,
  }),
  kel("Foto Kelompok", {
    id: "pagi-sejuk", judul: "Pagi sejuk di Batu", poin: 40, tinjauDulu: false, deteksi: "Hanya yang pasti cocok",
    ringkas: "Foto kelompok di luar hotel · Rab, 6 Jan 06.00 sampai 09.00", maks: 2,
    penjelasan: "Foto kelompok menikmati udara pagi di luar ruangan sekitar hotel.",
    jam: { mulai: "06 Jan 2027, 06.00", sampai: "06 Jan 2027, 09.00" }, selesai: 0, menunggu: 1, ditolak: 0,
  }),
  kel("Kenalan Lintas Kelompok", {
    id: "tiga-kelompok", judul: "Tiga kelompok satu foto", poin: 90, tinjauDulu: true, deteksi: "Termasuk yang mungkin cocok",
    ringkas: "Tandai 2 orang dari 2 kelompok lain", maks: 3, akhiranMaks: " per kelompok",
    penjelasan: "Foto bareng orang dari dua kelompok lain.",
    tandai: { jumlah: "3", siapa: "Orang dari kelompok lain", wajib: true }, selesai: 2, menunggu: 1, ditolak: 0,
  }),
  kel("Kenalan Lintas Kelompok", {
    id: "teman-sebangku", judul: "Teman sebangku di kereta", poin: 50, tinjauDulu: false, deteksi: "Hanya yang pasti cocok",
    ringkas: "Foto berdua dengan teman satu bangku · Sel, 5 Jan selama di kereta", maks: 2,
    penjelasan: "Selfie di kereta bareng teman sebangkumu.", selesai: 5, menunggu: 0, ditolak: 0,
  }),
  kel("Kenalan Lintas Kelompok", {
    id: "teman-sekamar", judul: "Teman sekamar", poin: 30, tinjauDulu: false, deteksi: "Hanya yang pasti cocok",
    ringkas: "Foto berdua dengan teman sekamar", maks: 2,
    penjelasan: "Selfie bareng teman sekamarmu, lalu tandai dia.", selesai: 4, menunggu: 0, ditolak: 0,
  }),
  kel("Sapa BOD dan Panitia", {
    id: "foto-bareng-bod", judul: "Foto bareng BOD", poin: 150, tinjauDulu: true, deteksi: "Mati",
    ringkas: "Tandai 2 BOD · minimal 3 anggota kelompok", maks: 2,
    penjelasan: "Foto bareng dua anggota BOD dan minimal tiga anggota kelompokmu.",
    tandai: { jumlah: "2", siapa: "BOD", wajib: true }, selesai: 1, menunggu: 1, ditolak: 0,
  }),
  kel("Sapa BOD dan Panitia", {
    id: "terima-kasih-panitia", judul: "Terima kasih panitia", poin: 30, tinjauDulu: false, deteksi: "Hanya yang pasti cocok",
    ringkas: "Foto kelompok dengan satu panitia", maks: 2,
    penjelasan: "Foto kelompok bareng satu panitia WAM, sambil bilang terima kasih.",
    tandai: { jumlah: "1", siapa: "Panitia", wajib: true }, selesai: 2, menunggu: 0, ditolak: 0,
  }),
  kel("Jelajah Batu", {
    id: "jajan-khas-batu", judul: "Jajan khas Batu", poin: 60, tinjauDulu: false, deteksi: "Hanya yang pasti cocok",
    ringkas: "Foto kelompok dengan jajanan khas Batu · Kam, 7 Jan 12.30 sampai 16.00", maks: 3,
    penjelasan: "Foto kelompok bersama satu jajanan khas Batu, boleh dibeli patungan.", jam: JAM_JELAJAH, selesai: 0, menunggu: 0, ditolak: 0,
  }),
  kel("Jelajah Batu", {
    id: "alun-alun-batu", judul: "Alun-Alun Batu", poin: 40, tinjauDulu: false, deteksi: "Hanya yang pasti cocok",
    ringkas: "Foto kelompok di Alun-Alun Batu, radius 150 m · Kam, 7 Jan 12.30 sampai 16.00", maks: 2,
    penjelasan: "Foto kelompok di Alun-Alun Batu, dengan apel raksasa di belakang.",
    lokasi: { nama: "Alun-Alun Batu", lintang: "-7.87070", bujur: "112.52830", radius: "150" },
    pose: { label: "Apel raksasa", isi: "Patung apel besar tampak di belakang kelompok" },
    jam: JAM_JELAJAH, selesai: 0, menunggu: 0, ditolak: 0,
  }),
  kel("Jelajah Batu", {
    id: "oleh-oleh-umkm", judul: "Oleh-oleh UMKM lokal", poin: 40, tinjauDulu: false, deteksi: "Hanya yang pasti cocok",
    ringkas: "Foto kelompok di toko UMKM · Kam, 7 Jan 12.30 sampai 16.00", maks: 2,
    penjelasan: "Foto kelompok dengan satu produk UMKM lokal di toko oleh-oleh.", jam: JAM_JELAJAH, selesai: 0, menunggu: 0, ditolak: 0,
  }),
  kel("Award Night", {
    id: "kru-mission-tomorrow", judul: "Kru Mission Tomorrow", poin: 80, tinjauDulu: true, deteksi: "Hanya yang pasti cocok",
    ringkas: "Seluruh kelompok berkostum · Kam, 7 Jan 18.00 sampai Jum, 8 Jan 00.00", maks: 3,
    penjelasan: "Foto kelompok bergaya kru luar angkasa di Award Night.", jam: JAM_AWARD, selesai: 0, menunggu: 0, ditolak: 0,
  }),
  kel("Award Night", {
    id: "satu-meja-award-night", judul: "Satu meja Award Night", poin: 60, tinjauDulu: false, deteksi: "Hanya yang pasti cocok",
    ringkas: "Foto kelompok di meja Award Night · Kam, 7 Jan 18.00 sampai Jum, 8 Jan 00.00", maks: 2,
    penjelasan: "Foto satu meja Award Night berisi minimal empat orang, termasuk kamu.", jam: JAM_AWARD, selesai: 0, menunggu: 0, ditolak: 0,
  }),
  // [120118] Admin · Misi · Daftar misi mandiri: 6 misi, 2 tema, 330 poin.
  man("Kenalan dan gaya", {
    id: "lintas-departemen", judul: "Foto lintas departemen", poin: 90, tinjauDulu: true, deteksi: "Hanya yang pasti cocok",
    ringkas: "Tandai 2 rekan dari departemen lain", maks: 1,
    penjelasan: "Foto bareng dua rekan dari departemen lain, beda departemen satu sama lain.",
    tandai: { jumlah: "2", siapa: "Orang dari departemen lain", wajib: true }, selesai: 21, menunggu: 2, ditolak: 1,
  }),
  man("Kenalan dan gaya", {
    id: "kaos-wam", judul: "Kaos WAM 2026", poin: 40, tinjauDulu: false, deteksi: "Hanya yang pasti cocok",
    ringkas: "Selfie memakai kaos WAM 2026", maks: 1,
    penjelasan: "Selfie memakai kaos WAM 2026 di mana saja.", selesai: 38, menunggu: 0, ditolak: 0,
  }),
  man("Kenalan dan gaya", {
    id: "selfie-panitia", judul: "Selfie dengan panitia", poin: 30, tinjauDulu: false, deteksi: "Hanya yang pasti cocok",
    ringkas: "Tandai 1 panitia", maks: 1,
    penjelasan: "Selfie bareng satu panitia WAM, lalu tandai dia.",
    tandai: { jumlah: "1", siapa: "Panitia", wajib: true }, selesai: 26, menunggu: 1, ditolak: 0,
  }),
  man("Jelajah sendiri", {
    id: "plank-jatim-park", judul: "Plank di Jatim Park 1", poin: 80, tinjauDulu: true, deteksi: "Termasuk yang mungkin cocok",
    ringkas: "Foto di area Jatim Park 1 · Kam, 7 Jan 09.00 sampai 13.00", maks: 2,
    penjelasan: "Foto dirimu sedang plank di area Jatim Park 1. Boleh minta teman memotret.",
    jam: { mulai: "07 Jan 2027, 09.00", sampai: "07 Jan 2027, 13.00" }, selesai: 0, menunggu: 0, ditolak: 0,
  }),
  man("Jelajah sendiri", {
    id: "sunrise-hotel", judul: "Sunrise dari hotel", poin: 50, tinjauDulu: false, deteksi: "Hanya yang pasti cocok",
    ringkas: "Foto di area hotel · pukul 04.30 sampai 07.00", maks: 1,
    penjelasan: "Foto matahari terbit dari area hotel, pukul 04.30 sampai 07.00.", selesai: 17, menunggu: 0, ditolak: 2,
  }),
  man("Jelajah sendiri", {
    id: "tugu-apel", judul: "Tugu apel Alun-Alun Batu", poin: 40, tinjauDulu: false, deteksi: "Hanya yang pasti cocok",
    ringkas: "Foto di Alun-Alun Batu, radius 150 m · Kam, 7 Jan 12.30 sampai 16.00", maks: 3,
    penjelasan: "Selfie di depan tugu apel Alun-Alun Batu.",
    lokasi: { nama: "Alun-Alun Batu", lintang: "-7.87070", bujur: "112.52830", radius: "150" }, jam: JAM_JELAJAH, selesai: 0, menunggu: 0, ditolak: 0,
  }),
];

/** Baris aturan kartu: ringkas + batas kirim. */
export function barisAturan(m: MisiAdmin): string {
  return m.maks ? `${m.ringkas} · maks ${m.maks} kirim${m.akhiranMaks}` : m.ringkas;
}

/** Baris hitungan kartu: "Selesai 4 dari 6 kelompok · menunggu 1 · ditolak 0". */
export function barisHitungan(m: MisiAdmin): string {
  const dari = m.jenis === "kelompok" ? "6 kelompok" : "60 orang";
  return `Selesai ${m.selesai} dari ${dari} · menunggu ${m.menunggu} · ditolak ${m.ditolak}`;
}

/* ---------- Tinjauan ---------- */

export type StatusSyarat = "terpenuhi" | "belum" | "dinilai";
export type KirimanTinjau = {
  id: string;
  misi: string;
  judul: string;
  poin: number;
  otomatisMomen: boolean;
  kelompok: IdKelompok;
  info: string;
  syarat: { status: StatusSyarat; teks: string }[];
  ditandai: string;
  pemeriksa: string;
  /** Posisi potongan foto KV supaya tiap kartu tidak sama persis. */
  posisiFoto: string;
};

// [64948] dua kiriman pertama persis desain. Tiga lainnya dari angka "menunggu 1" di kartu Sate pertama, Pagi sejuk,
// dan Foto bareng BOD (63949), supaya Tinjauan (5) berisi lima kiriman.
export const TINJAUAN_AWAL: KirimanTinjau[] = [
  {
    id: "t1", misi: "foto-kelompok-lengkap", judul: "Foto kelompok lengkap", poin: 90, otomatisMomen: true, kelompok: "kayutangan",
    info: "Kelompok Kayutangan, 10 orang · dikirim Sel, 5 Jan 19.12 · percobaan 1 dari 3",
    syarat: [
      { status: "terpenuhi", teks: "Foto langsung dari kamera aplikasi" },
      { status: "terpenuhi", teks: "Lokasi aktif saat foto diambil" },
      { status: "dinilai", teks: "Semua anggota kelompok tampak di foto" },
    ],
    ditandai: "Ditandai: 10 dari 10 anggota", pemeriksa: "Pemeriksa: Ragu · skor 0,62 · satu wajah terpotong di tepi foto.", posisiFoto: "70% 80%",
  },
  {
    id: "t2", misi: "tiga-kelompok", judul: "Tiga kelompok satu foto", poin: 90, otomatisMomen: false, kelompok: "tugu",
    info: "Kelompok Tugu, 10 orang · dikirim Sel, 5 Jan 20.40 · percobaan 2 dari 3",
    syarat: [
      { status: "terpenuhi", teks: "Foto langsung dari kamera aplikasi" },
      { status: "belum", teks: "Tiga orang dari kelompok lain ditandai (baru 2)" },
      { status: "dinilai", teks: "Foto tampak akrab, bukan foto bersama dari jauh" },
    ],
    ditandai: "Ditandai: 3 orang dari Kelompok Jodipan dan Cangar", pemeriksa: "Pemeriksa: Gagal · skor 0,31 · baru dua orang dari kelompok lain yang tampak.", posisiFoto: "85% 70%",
  },
  {
    id: "t3", misi: "sate-pertama", judul: "Sate pertama di Batu", poin: 40, otomatisMomen: false, kelompok: "paralayang",
    info: "Kelompok Paralayang, 10 orang · dikirim Sel, 5 Jan 19.41 · percobaan 2 dari 2",
    syarat: [
      { status: "terpenuhi", teks: "Foto langsung dari kamera aplikasi" },
      { status: "terpenuhi", teks: "Lokasi aktif saat foto diambil" },
      { status: "dinilai", teks: "Sate tampak di foto" },
    ],
    ditandai: "Ditandai: 2 dari 10 anggota", pemeriksa: "Pemeriksa: Ragu · skor 0,55.", posisiFoto: "60% 90%",
  },
  {
    // Keputusan S8 9ai-b: Pagi sejuk menunggu 1 dari Paralayang, sama dengan Misi peserta 23111 (desain 64948 menulis Coban Rondo).
    id: "t4", misi: "pagi-sejuk", judul: "Pagi sejuk di Batu", poin: 40, otomatisMomen: false, kelompok: "paralayang",
    info: "Kelompok Paralayang, 10 orang · dikirim Rab, 6 Jan 07.20 · percobaan 1 dari 2",
    syarat: [
      { status: "terpenuhi", teks: "Foto langsung dari kamera aplikasi" },
      { status: "terpenuhi", teks: "Lokasi aktif saat foto diambil" },
      { status: "dinilai", teks: "Foto diambil di luar hotel" },
    ],
    ditandai: "Ditandai: 4 dari 10 anggota", pemeriksa: "Pemeriksa: Ragu · skor 0,58.", posisiFoto: "40% 60%",
  },
  {
    id: "t5", misi: "foto-bareng-bod", judul: "Foto bareng BOD", poin: 150, otomatisMomen: false, kelompok: "jodipan",
    info: "Kelompok Jodipan, 10 orang · dikirim Rab, 6 Jan 08.37 · percobaan 1 dari 2",
    syarat: [
      { status: "terpenuhi", teks: "Foto langsung dari kamera aplikasi" },
      { status: "dinilai", teks: "2 BOD dan minimal 3 anggota kelompok tampak di foto" },
    ],
    ditandai: "Ditandai: 1 BOD dan 4 anggota", pemeriksa: "Pemeriksa: Ragu · skor 0,49.", posisiFoto: "90% 50%",
  },
];

/* ---------- Semua bukti ---------- */

export type StatusBukti = "disetujui" | "ditolak" | "perlu";
export type Bukti = { id: string; judul: string; info: string; status: StatusBukti; alasan?: string; tinjau?: string; posisiFoto: string };

// [65236] Admin · Misi · Semua bukti. Dua bukti "Perlu ditinjau" adalah kiriman t1 dan t2 di Tinjauan.
export const BUKTI_AWAL: Bukti[] = [
  { id: "b1", judul: "Foto kelompok lengkap", info: "Kelompok Paralayang · Sel, 5 Jan 18.44", status: "disetujui", posisiFoto: "70% 80%" },
  { id: "b2", judul: "Teman sebangku di kereta", info: "Kelompok Cangar · Sel, 5 Jan 12.02", status: "disetujui", posisiFoto: "85% 70%" },
  { id: "b3", judul: "Sate pertama di Batu", info: "Kelompok Paralayang · Sel, 5 Jan 19.31", status: "ditolak", alasan: "Satenya belum tampak di foto.", posisiFoto: "75% 90%" },
  { id: "b4", judul: "Foto kelompok lengkap", info: "Kelompok Kayutangan · Sel, 5 Jan 19.12", status: "perlu", tinjau: "t1", posisiFoto: "70% 85%" },
  { id: "b5", judul: "Teman sekamar", info: "Kelompok Cangar · Sel, 5 Jan 17.20", status: "disetujui", posisiFoto: "88% 70%" },
  { id: "b6", judul: "Tiga kelompok satu foto", info: "Kelompok Tugu · Sel, 5 Jan 20.40", status: "perlu", tinjau: "t2", posisiFoto: "72% 88%" },
];

/** Hitungan chip saring di 65236 (keseluruhan bukti, bukan hanya enam baris contoh). */
export const HITUNGAN_BUKTI = { menunggu: 3, semua: 31, ditolak: 2, disetujui: 26 };

/* ---------- Bagi kelompok ---------- */

/** BOD (Pak Surya) di luar kelompok, jadi bukan dasar pembagian (desain 73201 masih menulis BOD). */
export const DASAR_BAGI = ["MBTI", "Kuesioner", "GM", "HOD", "Leader"] as const;

export type BarisBagi = { kelompok: IdKelompok; ie: string; gm: number; hod: number; leader: number; kuesioner: number };

const hitungJabatan = (id: IdKelompok, jabatan: string) => anggotaKelompok(id).filter((o) => o.jabatan === jabatan).length;

// [73201] Admin · Bagi kelompok · Dasar dan pratinjau. I dan E serta kuesioner masih DRAF di desain;
// GM, HOD, dan Leader dihitung dari orang.ts.
const DESAIN_BAGI: { kelompok: IdKelompok; ie: string; kuesioner: number }[] = [
  { kelompok: "paralayang", ie: "I 5 · E 5", kuesioner: 84 },
  { kelompok: "jodipan", ie: "I 5 · E 5", kuesioner: 81 },
  { kelompok: "tugu", ie: "I 4 · E 6", kuesioner: 86 },
  { kelompok: "kayutangan", ie: "I 5 · E 5", kuesioner: 83 },
  { kelompok: "cangar", ie: "I 5 · E 5", kuesioner: 79 },
  { kelompok: "coban-rondo", ie: "I 5 · E 5", kuesioner: 85 },
];
export const BAGI_KELOMPOK: BarisBagi[] = DESAIN_BAGI.map((b) => ({
  ...b, gm: hitungJabatan(b.kelompok, "GM"), hod: hitungJabatan(b.kelompok, "HOD"), leader: hitungJabatan(b.kelompok, "Leader"),
}));
const jumlah = (k: "gm" | "hod" | "leader") => BAGI_KELOMPOK.reduce((t, b) => t + b[k], 0);
export const TOTAL_BAGI = { orang: "60 orang", ie: "I 29 · E 31", gm: jumlah("gm"), hod: jumlah("hod"), leader: jumlah("leader"), kuesioner: 83 };

/* ---------- Impor kelompok ---------- */

// [22257] contoh tabel yang ditempel: Kelompok, Nama kelompok, Nama karyawan, Koordinator.
export const CONTOH_IMPOR: string[][] = [
  ["1", "Paralayang", "Rani Wijaya", ""],
  ["1", "Paralayang", "Hendra", "ya"],
  ["3", "Tugu", "Rani Wijaya", ""],
  ["3", "Tugu", "Yoga", "ya"],
  ["3", "Tugu", "Wulan", "ya"],
];
