import type { IdKelompok } from "./types";
import type { InfoGame, KeadaanGame, LayarGame, SkorKelompok } from "./game-tipe";

/*
 * Game 3 Karaoke Battle: Hari 2 di Ballroom hotel, 3 slider penilaian, BOD bobot 60%, penonton 40%.
 * Sumber: desain 21 Karaoke Battle, 09 Detail sesi, 34b Admin game (tab Karaoke Battle dan Vote), 32 BOD, 24 Award Night.
 * Penonton contoh: Yoga (Kelompok Coban Rondo); kelompok tampil contoh: Paralayang, urutan 4 dari 6.
 */

// 123374 Detail sesi game, 75283 P02c Sheet cara penilaian
export const KARAOKE_INFO: InfoGame = {
  id: "karaoke-battle",
  nama: "Karaoke Battle",
  nomor: 3,
  sesi: ["h2-karaoke"],
  waktu: "Rab, 6 Jan · 21.30 sampai 22.30",
  tempat: "Ballroom hotel",
  judul: "Karaoke Battle",
  ringkas: "Penilaian dibuka. Geser tiga nilai, lalu kirim.",
  aturan: [
    "Tiga nilai 0 sampai 100. Vokal, aksi panggung, dan kekompakan. Nilaimu adalah rata-rata ketiganya.",
    "BOD 60%, penonton 40%. 10% suara penonton terendah dan 10% tertinggi dibuang dulu, jadi nilai iseng tidak berpengaruh.",
    "Tidak menilai kelompok sendiri. Penonton adalah peserta dari 5 kelompok lain. Yang sedang tampil tidak bisa menilai.",
    "Nilai dirahasiakan. Layar hanya menampilkan jumlah suara masuk. Pemenang dibuka di Award Night Hari 3 pukul 18.00.",
  ],
  draf: ["BOD 60%, penonton 40%", "Tidak menilai kelompok sendiri", "Nilai dirahasiakan", "Tiga nilai 0 sampai 100"],
  kelompokContoh: "paralayang",
  pesertaContoh: "yoga",
  kartu: {
    label: "KARAOKE BATTLE",
    judul: "Penampilan 4 dari 6 · Kelompok Paralayang",
    baris: ["Penilaian dibuka. Geser tiga nilai, lalu kirim.", "41 dari 50 penonton sudah menilai"],
    sisa: "Sisa 00:32",
    tombol: "Beri penilaian",
  },
};

export type KriteriaSlider = { id: string; judul: string; keterangan: string; min: 0; maks: 100; penanda: number[] };

// 75080 P02a Penilaian 3 slider, 110458 Admin Vote Ubah Karaoke
export const KARAOKE_KRITERIA: KriteriaSlider[] = [
  { id: "vokal", judul: "Vokal dan harmoni", keterangan: "Nada, tempo, dan keselarasan menyanyi bersama", min: 0, maks: 100, penanda: [50, 70, 85, 100] },
  { id: "aksi", judul: "Aksi panggung dan energi", keterangan: "Ekspresi, koreografi, dan interaksi dengan penonton", min: 0, maks: 100, penanda: [50, 70, 85, 100] },
  { id: "kekompakan", judul: "Kekompakan dan kreativitas", keterangan: "Kerja sama semua anggota, properti, dan konsep tampil", min: 0, maks: 100, penanda: [50, 70, 85, 100] },
];

// 94140 Admin Daftar, 94718 Juri BOD, 110825 Ubah Karaoke pemilih dan hasil (DRAF)
export const KARAOKE_BOBOT = {
  bod: 60,
  penonton: 40,
  perJuri: 30,
  jendelaVote: "90 detik",
  pangkas: "10% suara penonton terendah dan 10% tertinggi dibuang dulu",
  rumusKlasemen: "Poin = nilai akhir × 10, ditambah bonus peringkat.",
  bonusJuara: [100, 60, 30],
} as const;

/** Juri BOD persis seperti tabel admin 34b. Lihat catatan pertentangan di laporan: keduanya anggota Paralayang di orang.ts. */
// 94140 Admin Karaoke Battle Daftar, Juri BOD · 2 orang
export const KARAOKE_JURI_BOD: { idOrang: string; bobot: number }[] = [
  { idOrang: "bima", bobot: 30 },
  { idOrang: "sari", bobot: 30 },
];

export type StatusPenampilan = "selesai" | "sedang-dinilai" | "berikutnya" | "menunggu";

export type PenampilanKaraoke = {
  urutan: 1 | 2 | 3 | 4 | 5 | 6;
  kelompok: IdKelompok;
  lagu: string;
  /** Suara penonton masuk saat penampilan selesai. */
  suaraAkhir: number;
  /** Jumlah penonton yang berhak menilai. */
  penonton: number;
  bodMenilai: string;
};

// 76055 A01c Semua penampilan selesai, 94140 Admin urutan tampil, 76201 TV S02 Penutup sesi
export const KARAOKE_URUTAN: PenampilanKaraoke[] = [
  { urutan: 1, kelompok: "tugu", lagu: "Belum diisi", suaraAkhir: 46, penonton: 50, bodMenilai: "2 dari 2" },
  { urutan: 2, kelompok: "cangar", lagu: "Belum diisi", suaraAkhir: 44, penonton: 51, bodMenilai: "2 dari 2" },
  { urutan: 3, kelompok: "jodipan", lagu: "Belum diisi", suaraAkhir: 47, penonton: 50, bodMenilai: "2 dari 2" },
  { urutan: 4, kelompok: "paralayang", lagu: "Belum diisi", suaraAkhir: 48, penonton: 50, bodMenilai: "2 dari 2" },
  { urutan: 5, kelompok: "coban-rondo", lagu: "Belum diisi", suaraAkhir: 45, penonton: 49, bodMenilai: "2 dari 2" },
  { urutan: 6, kelompok: "kayutangan", lagu: "Belum diisi", suaraAkhir: 46, penonton: 50, bodMenilai: "2 dari 2" },
];

// 76201 TV S02 Penutup sesi, 76055 A01c
export const KARAOKE_TOTAL_SUARA = { total: 288, penonton: 276, bod: 12, teks: "Semua 6 penampilan selesai dinilai. Total 288 suara masuk." } as const;

// 75783 A01 Kendali live, 75352 P02b, 76166 TV S01: saat penampilan 4 dinilai
export const KARAOKE_LIVE = {
  urutan: 4,
  kelompok: "paralayang" as IdKelompok,
  sisa: "00:32",
  suara: 41,
  penonton: 50,
  persen: 82,
  bodMenilai: "2 dari 2",
  status: [
    { kelompok: "tugu", status: "selesai", teks: "Selesai · 46 dari 50 penonton · BOD 2 dari 2" },
    { kelompok: "cangar", status: "selesai", teks: "Selesai · 44 dari 51 penonton · BOD 2 dari 2" },
    { kelompok: "jodipan", status: "selesai", teks: "Selesai · 47 dari 50 penonton · BOD 2 dari 2" },
    { kelompok: "paralayang", status: "sedang-dinilai", teks: "Sedang dinilai · 41 dari 50 penonton · BOD 2 dari 2" },
    { kelompok: "coban-rondo", status: "berikutnya", teks: "Berikutnya" },
    { kelompok: "kayutangan", status: "menunggu", teks: "Menunggu giliran" },
  ] as { kelompok: IdKelompok; status: StatusPenampilan; teks: string }[],
  /** 75917 A01b: keadaan BOD belum lengkap. */
  bodBelumLengkap: { bodMenilai: "1 dari 2", teks: "BOD 1 dari 2. Tunggu BOD sebelum menutup vote." },
};

// 75181 P02a terisi, 75416 P03 Terkirim rahasia: penilaian Yoga untuk Paralayang
export const KARAOKE_PENILAIAN_PENONTON = {
  idOrang: "yoga",
  kelompok: "paralayang" as IdKelompok,
  nilai: { vokal: 82, aksi: 88, kekompakan: 85 },
  rataRata: 85,
  jamKirim: "21.14",
  sisaUbah: "00:24",
  suaraSesudahKirim: 42,
};

// 75660 B01 Penilaian BOD
export const KARAOKE_PENILAIAN_BOD = {
  kelompok: "paralayang" as IdKelompok,
  kalibrasi: [
    { kelompok: "tugu", nilai: 91 },
    { kelompok: "cangar", nilai: 82 },
    { kelompok: "jodipan", nilai: 86 },
  ] as { kelompok: IdKelompok; nilai: number }[],
  nilai: { vokal: 87, aksi: 90, kekompakan: 87 },
  rataRata: 88,
  catatanMc: "Tulis satu baris",
};

// 75024 P01 Beranda vote dibuka, 75541 P03b Vote ditutup, 76201 TV S02
export const KARAOKE_LAYAR: Record<KeadaanGame, LayarGame> = {
  "belum-dibuka": {
    chip: "Menunggu giliran", judul: "Kelompok Kayutangan", teks: "Pemenang dan poin dibuka bersama di Award Night Hari 3 pukul 18.00.", frame: 75416,
  },
  berlangsung: {
    chip: "Sedang berlangsung", judul: "Penampilan 4 dari 6 · Kelompok Paralayang", teks: "41 dari 50 penonton sudah menilai", tombol: "Beri penilaian", frame: 75024,
  },
  selesai: {
    chip: "Selesai", judul: "Vote untuk Kelompok Paralayang sudah ditutup. Penilaianmu terkunci.",
    teks: "Pemenang dan poin dibuka bersama di Award Night Hari 3 pukul 18.00.", frame: 75541,
  },
};

// 84837 BOD Skor per game (Karaoke), 80124 Award Night TV juara, 79496 Klasemen kolom Karaoke
export const KARAOKE_SKOR_KELOMPOK: SkorKelompok = {
  paralayang: 923,
  jodipan: 868,
  tugu: 982,
  kayutangan: 807,
  cangar: 802,
  "coban-rondo": 836,
};
