import { KUIS_SKOR_AKHIR } from "../../../data/game-kuis";
import type { IdKelompok } from "../../../data/types";

/*
 * Data dummy lokal sub-area kuis (halaman 28). Angka dan teks persis desain.
 * Soal, opsi, dan sebaran memakai KUIS_SOAL_CONTOH dari data/game-kuis.ts; yang di sini hanya
 * yang belum ada di data bersama: keadaan Kendali kuis, layar TV (lobi, papan skor, juara), dan Kerjakan misi.
 */

export const SOAL_KENDALI = {
  teks: "WAM 2026 berlangsung di kota mana?",
  kepala: "Soal 7 dari 18 · Sedang",
  terjawab: 41,
  anggota: 60,
  petunjuk: "Kunci jawaban tampil saat jawaban dibuka, sama seperti di semua layar.",
} as const;

export type TahapKendali =
  | "belum"
  | "lobi-menunggu"
  | "lobi-siap"
  | "soal"
  | "jawaban"
  | "skor"
  | "dijeda"
  | "dibatalkan"
  | "podium"
  | "selesai";

export type TitikNada = "netral" | "peringatan" | "sukses" | "info";

/** Isi kartu status dan tombol Lanjut per tahap. 44338 sampai 44683. */
export const KENDALI: Record<TahapKendali, {
  frame: string;
  nada: TitikNada;
  status: string;
  keterangan: string;
  anggota: number;
  lanjut: string;
  /** Tombol Lanjut aktif. */
  lanjutAktif: boolean;
  jedaAktif: boolean;
  batalAktif: boolean;
  skorAktif: boolean;
  /** Kartu soal tampil di bawah tombol. */
  soal: "tidak" | "berjalan" | "dibuka";
}> = {
  belum: {
    frame: "44338", nada: "netral", status: "Kuis belum dibuka", keterangan: "Lanjut membuka lobi supaya anggota bisa ikut.",
    anggota: 0, lanjut: "Lanjut: Buka lobi", lanjutAktif: true, jedaAktif: false, batalAktif: false, skorAktif: false, soal: "tidak",
  },
  "lobi-menunggu": {
    frame: "44361", nada: "peringatan", status: "Lobi terbuka · 0 dari 60 anggota", keterangan: "Anggota membuka sesi Kuis di Agenda, lalu mengetuk Ikut.",
    anggota: 0, lanjut: "Menunggu anggota bergabung", lanjutAktif: false, jedaAktif: false, batalAktif: false, skorAktif: false, soal: "tidak",
  },
  "lobi-siap": {
    frame: "44384", nada: "peringatan", status: "Lobi terbuka · 60 dari 60 anggota", keterangan: "Anggota membuka sesi Kuis di Agenda, lalu mengetuk Ikut.",
    anggota: 60, lanjut: "Lanjut: Tutup lobi, mulai kuis", lanjutAktif: true, jedaAktif: false, batalAktif: false, skorAktif: false, soal: "tidak",
  },
  soal: {
    frame: "44407", nada: "sukses", status: "Soal 7 dari 18 · Sedang · 14 dtk lagi", keterangan: "41 dari 60 sudah menjawab · tidak ditutup lebih awal",
    anggota: 60, lanjut: "Soal berjalan sampai waktu habis", lanjutAktif: false, jedaAktif: true, batalAktif: true, skorAktif: false, soal: "berjalan",
  },
  jawaban: {
    frame: "44457", nada: "peringatan", status: "Jawaban dibuka · menunggu MC", keterangan: "Soal 7 dari 18 · Sedang",
    anggota: 60, lanjut: "Lanjut: Bersiap soal 8", lanjutAktif: true, jedaAktif: false, batalAktif: true, skorAktif: true, soal: "dibuka",
  },
  skor: {
    frame: "44502", nada: "peringatan", status: "Papan skor · menunggu MC", keterangan: "Setelah soal 5 dari 18",
    anggota: 60, lanjut: "Lanjut: Kartu level Sedang", lanjutAktif: true, jedaAktif: false, batalAktif: false, skorAktif: false, soal: "tidak",
  },
  dijeda: {
    frame: "44525", nada: "info", status: "Dijeda · Soal 7 dari 18 · Sedang", keterangan: "Berhenti 00:42 · waktu jeda tidak dihitung ke waktu jawab",
    anggota: 60, lanjut: "Lanjutkan soal", lanjutAktif: true, jedaAktif: true, batalAktif: false, skorAktif: false, soal: "berjalan",
  },
  dibatalkan: {
    frame: "44637", nada: "peringatan", status: "Soal 7 dibatalkan · menunggu MC", keterangan: "Tidak dinilai",
    anggota: 60, lanjut: "Lanjut: Bersiap soal 8", lanjutAktif: true, jedaAktif: false, batalAktif: false, skorAktif: true, soal: "tidak",
  },
  podium: {
    frame: "44660", nada: "peringatan", status: "Podium · menunggu MC", keterangan: "1 dari 3 kelompok juara dibuka",
    anggota: 60, lanjut: "Lanjut: Buka kelompok juara #2", lanjutAktif: true, jedaAktif: false, batalAktif: false, skorAktif: false, soal: "tidak",
  },
  selesai: {
    frame: "44683", nada: "netral", status: "Kuis selesai", keterangan: "Hasil tim dan rincian anggota ada di Admin WAM, Kuis live.",
    anggota: 60, lanjut: "Kuis selesai", lanjutAktif: false, jedaAktif: false, batalAktif: false, skorAktif: false, soal: "tidak",
  },
};

export const JUDUL_KUIS = (anggota: number) => `Kuis WAM 2026 · permainan 1 · ${anggota} anggota`;

/* ---------- TV ---------- */

/**
 * 43731 Lobi: anggota masuk per kelompok. `sorot` = kartu bertepi merah (baru penuh).
 * Tiap kelompok 10 anggota (orang.ts). Desain menulis Cangar 6 dari 9 dan Coban Rondo 10 dari 11; di sini
 * Cangar 7 dari 10 dan Coban Rondo 9 dari 10 supaya jumlah tetap 53 dan daftar "sudah penuh" tetap tiga kelompok.
 */
export const LOBI_TV: { kelompok: IdKelompok; masuk: number; dari: number; sorot?: boolean }[] = [
  { kelompok: "paralayang", masuk: 10, dari: 10 },
  { kelompok: "jodipan", masuk: 10, dari: 10, sorot: true },
  { kelompok: "tugu", masuk: 10, dari: 10, sorot: true },
  { kelompok: "kayutangan", masuk: 7, dari: 10 },
  { kelompok: "cangar", masuk: 7, dari: 10 },
  { kelompok: "coban-rondo", masuk: 9, dari: 10 },
];
export const LOBI_TV_MASUK = 53;
export const LOBI_TV_PENUH: IdKelompok[] = ["tugu", "jodipan", "paralayang"];
export const LANGKAH_GABUNG = ["Siapkan HP-mu", "Buka sesi Kuis di Agenda aplikasi WAM.", "Ketuk Ikut di kartu Kuis."];

/** 44048 Jawaban dibuka: jumlah anggota per pilihan (persen dari KUIS_SOAL_CONTOH). */
export const SEBARAN_ANGGOTA: Record<"A" | "B" | "C" | "D", number> = { A: 43, B: 9, C: 4, D: 2 };
export const SEBARAN_CATATAN = {
  tertipu: "16% tertipu pilihan B",
  benar: "74% menjawab benar",
  tercepat: "Tercepat: Kelompok Tugu, 1,2 detik",
  tercepatKelompok: "tugu" as IdKelompok,
  jumlah: "58 menjawab · 2 tidak menjawab",
};

/**
 * 44132 Papan skor setelah babak Sulit. Angka desain, berbeda dengan KUIS_SKOR_SOAL_7 (titik waktu lain).
 * `isi` = panjang bilah desain dari jalur 600 px. Bilah Coban Rondo memakai warna primary seperti desain.
 */
export const PAPAN_SKOR_TV: { kelompok: IdKelompok; tambah: string; skor: string; isi: number; warna?: string }[] = [
  { kelompok: "jodipan", tambah: "+8.420", skor: "49.310", isi: 600 },
  { kelompok: "paralayang", tambah: "+8.160", skor: "48.020", isi: 584 },
  { kelompok: "tugu", tambah: "+7.930", skor: "47.150", isi: 574 },
  { kelompok: "coban-rondo", tambah: "+7.410", skor: "46.480", isi: 566, warna: "var(--w-primary)" },
  { kelompok: "kayutangan", tambah: "+7.690", skor: "45.770", isi: 557 },
  { kelompok: "cangar", tambah: "+6.880", skor: "41.260", isi: 502 },
];
export const PAPAN_SKOR_SUB = "Setelah babak Sulit, 15 dari 18 soal. Berikutnya babak Sangat sulit, 40 detik per soal.";

/** 44200 Juara. Satu sumber dengan layar peserta dan admin: KUIS_SKOR_AKHIR (data/game-kuis.ts). Urutan podium 2, 1, 3. */
export const JUARA_TV: { juara: 1 | 2 | 3; kelompok: IdKelompok; poin: string }[] = ([2, 1, 3] as const).map((p) => {
  const b = KUIS_SKOR_AKHIR.find((x) => x.peringkat === p)!;
  return { juara: p, kelompok: b.kelompok, poin: b.skor.toLocaleString("id-ID") };
});

/* ---------- Kerjakan misi (lapangan) ---------- */

export type TahapMisi = "luar-area" | "izin-ditolak" | "lokasi-mati" | "kamera-belum" | "ditutup" | "batas";

export const ID_MISI_LAPANGAN = "alun-alun-batu";

/** Banner lokasi di layar Kerjakan misi. 44761, 44786, 44811, 44836. */
export const BANNER_LOKASI: Record<"luar-area" | "izin-ditolak" | "lokasi-mati" | "kamera-belum", { judul: string; isi: string; aksi?: string; aktif?: boolean }> = {
  "luar-area": { judul: "Di luar area misi", isi: "Kamu belum di Alun-Alun Batu. Dekati sampai radius 100 m.", aksi: "Cek lagi" },
  "izin-ditolak": { judul: "Izin lokasi ditolak", isi: "Izinkan Lokasi untuk WAM di pengaturan browser, lalu coba lagi.", aksi: "Cek lagi" },
  "lokasi-mati": { judul: "Lokasi mati", isi: "Aktifkan lokasi agar misi bisa dikerjakan.", aksi: "Aktifkan lokasi" },
  "kamera-belum": { judul: "Lokasi aktif", isi: "Di Alun-Alun Batu · di dalam area misi", aktif: true },
};

export const KAMERA_TEKS = {
  terkunci: "Kamera terkunci sampai lokasi aktif",
  chip: "Kamera langsung · tanpa galeri",
  belumJudul: "Kamera belum diizinkan",
  belumIsi: "Misi foto hanya menerima foto langsung dari kamera. Izinkan kamera untuk WAM di pengaturan HP, lalu coba lagi.",
  izinkan: "Izinkan kamera",
  ambil: "Ambil foto",
};

/** 44862, 44898 Detail misi. */
export const DETAIL_LAPANGAN = {
  berlaku: "Berlaku sampai Kam, 7 Jan, 16.00",
  alasan: "Alasan: Bukan di lokasi",
  percobaan: "Percobaan 2 dari 2",
  syarat: [
    { ikon: "camera" as const, judul: "Foto langsung dari kamera", isi: "Hanya dari kamera aplikasi, dengan lokasi aktif. Foto dari galeri tidak dihitung." },
    { ikon: "map-pin" as const, judul: "Lokasi aktif dan di area misi", isi: "Berada dalam radius 100 m dari Alun-Alun Batu saat memotret." },
  ],
  tombolDitutup: "Misi sudah ditutup",
  tombolBatas: "Batas kirim sudah tercapai",
};
