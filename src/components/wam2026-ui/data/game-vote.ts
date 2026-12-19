import { cariKelompok, cariOrang } from "./orang";
import type { IdKelompok } from "./types";
import type { InfoGame, KeadaanGame, LayarGame } from "./game-tipe";

/*
 * Vote umum: satu fitur untuk keperluan apa saja (pilih satu, skala 1 sampai 5, slider kriteria).
 * Karaoke Battle memakai fitur ini; layarnya tetap di game-karaoke.ts.
 * Sumber: desain 21b Vote dan 34b Admin game tab Vote. Pemilih contoh: Yoga (Kelompok Coban Rondo). Nama kandidat adalah contoh.
 */

// 108755 P01 Beranda kartu vote, 108753 Catatan
export const VOTE_INFO: InfoGame = {
  id: "vote",
  nama: "Vote",
  nomor: null,
  sesi: [],
  waktu: "Dibuka manual oleh panitia dari HP.",
  tempat: "Layar besar dan aplikasi WAM",
  judul: "Kostum terbaik",
  ringkas: "Pilih satu peserta dengan kostum paling niat. Pilihanmu rahasia.",
  aturan: [
    "Pilih satu peserta. Pilihanmu rahasia dan bisa diubah selama vote dibuka.",
    "Hasil dibuka MC di layar besar sesudah vote ditutup. Nilai tidak tampil di HP.",
    "Vote ini tidak masuk klasemen WAM",
  ],
  pesertaContoh: "yoga",
  kartu: {
    label: "VOTE",
    judul: "Kostum terbaik",
    baris: ["Pilih satu peserta dengan kostum paling niat. Pilihanmu rahasia.", "38 dari 60 peserta sudah memilih"],
    sisa: "Sisa 04:12",
    tombol: "Pilih sekarang",
  },
};

export type CaraMenilai = "pilih-satu" | "skala-1-5" | "slider";
export type StatusVote = "draf" | "siap" | "dibuka" | "ditutup" | "selesai";

export type SesiVote = {
  id: string;
  judul: string;
  /** Teks kolom Pilihan dan cara menilai di admin. */
  pilihan: string;
  cara: CaraMenilai;
  pemilih: string;
  /** Status di tabel admin 34b. */
  statusAdmin: StatusVote;
  /** Status di kendali panitia 21b. */
  statusPanitia: string;
  masukKlasemen: boolean;
  keterangan: string;
};

// 109896 Admin Vote Daftar, 109507 Panitia A01 Kendali vote
export const VOTE_SESI: SesiVote[] = [
  {
    id: "kostum-terbaik", judul: "Kostum terbaik", pilihan: "Orang · pilih satu", cara: "pilih-satu", pemilih: "Semua peserta",
    statusAdmin: "dibuka", statusPanitia: "Dibuka · sisa 04:12", masukKlasemen: false, keterangan: "Semua peserta · pilih satu orang",
  },
  {
    id: "karaoke-battle", judul: "Karaoke Battle", pilihan: "Kelompok · slider 3 kriteria", cara: "slider", pemilih: "BOD 60%, semua peserta 40%",
    statusAdmin: "siap", statusPanitia: "Per penampilan", masukKlasemen: true, keterangan: "Dibuka dari kendali Karaoke, satu jendela per penampilan",
  },
  {
    id: "foto-terbaik", judul: "Foto terbaik", pilihan: "Foto · skala 1 sampai 5", cara: "skala-1-5", pemilih: "Semua peserta",
    statusAdmin: "draf", statusPanitia: "Belum dibuka", masukKlasemen: false, keterangan: "Semua peserta · skala 1 sampai 5 · 10 menit",
  },
  {
    id: "ide-terbaik", judul: "Ide terbaik", pilihan: "Kelompok · slider 2 kriteria", cara: "slider", pemilih: "BOD",
    statusAdmin: "selesai", statusPanitia: "Ditutup", masukKlasemen: false, keterangan: "BOD · slider 2 kriteria · 2 dari 2 sudah menilai",
  },
];

export type KandidatVote = { idOrang: string; /** Baris kedua persis seperti di desain. */ keterangan: string; bisaDipilih: boolean };

/** Kelompok orang diambil dari orang.ts (tabel tokoh menang atas desain 109196 dan 109073). */
const namaKelompokOrang = (idOrang: string) => {
  const k = cariOrang(idOrang).kelompok;
  return k ? cariKelompok(k).nama : "";
};
const kandidat = (idOrang: string): KandidatVote => ({ idOrang, keterangan: `Kelompok ${namaKelompokOrang(idOrang)}`, bisaDipilih: true });

// 109196 P03 Pilih satu orang. Desain menulis Bagas Tugu, Nanda Jodipan, Raka Cangar; kelompok ikut orang.ts.
export const VOTE_KOSTUM_KANDIDAT: KandidatVote[] = [
  kandidat("rani"),
  kandidat("bagas"),
  kandidat("dimas"),
  kandidat("nanda"),
  kandidat("raka"),
  { idOrang: "yoga", keterangan: "Kamu · tidak bisa memilih diri sendiri", bisaDipilih: false },
];

// 108755 P01, 108913 P06 Terkirim, 109316 P07 Ditutup, 109038 TV S01, 109073 TV S02
export const VOTE_KOSTUM = {
  sisa: "04:12",
  pemilih: 60,
  sudahMemilih: 38,
  persen: 63,
  pilihanYoga: { idOrang: "nanda", jam: "21.14", sisaUbah: "03:40", suaraSesudah: 39 },
  akhir: { suara: 57, dari: 60 },
  // 109073 TV S02. Desain menulis Nanda Jodipan dan Rani Kayutangan; kelompok ikut orang.ts (Paralayang).
  hasil: ([["nanda", 1], ["dimas", 2], ["rani", 3]] as const).map(([idOrang, juara]) => ({
    juara, idOrang, keterangan: `Juara ${juara} · ${namaKelompokOrang(idOrang)}`,
  })),
  catatanHasil: "Vote ini tidak masuk klasemen WAM",
} as const;

// 109265 P04 Skala 1 sampai 5 (contoh Foto terbaik), 109363 P08 Belum dibuka
export const VOTE_FOTO_TERBAIK = {
  petunjuk: "Beri nilai 1 sampai 5 untuk tiap foto. Foto kelompokmu tidak ikut dinilai.",
  foto: [
    { kelompok: "tugu", nilai: 4 },
    { kelompok: "cangar", nilai: null },
  ] as { kelompok: IdKelompok; nilai: number | null }[],
  progres: "Sudah menilai 1 dari 5 foto",
  durasi: "10 menit",
};

// 108811 P05 Slider kriteria, pemilih BOD (contoh Ide terbaik)
export const VOTE_IDE_TERBAIK = {
  ide: "Ide 2 dari 5 · vote dibuka",
  kelompok: "paralayang" as IdKelompok,
  sisa: "01:20",
  bodMenilai: "1 dari 2",
  kriteria: [
    { id: "langsung-dipakai", judul: "Bisa langsung dipakai", keterangan: "Seberapa mudah ide dijalankan di kantor", nilai: 82 },
    { id: "kebaruan", judul: "Kebaruan", keterangan: "Seberapa baru ide ini untuk tim", nilai: 88 },
  ],
  rataRata: 85,
};

// 109363 P08 Belum dibuka, 108755 P01 Beranda, 109316 P07 Ditutup
export const VOTE_LAYAR: Record<KeadaanGame, LayarGame> = {
  "belum-dibuka": {
    chip: "Vote belum dibuka", judul: "Foto terbaik",
    teks: "Panitia membuka vote sesudah semua foto kelompok masuk. Kartu Vote muncul di Beranda dan Agenda saat dibuka.", tombol: "Kembali ke Agenda", frame: 109363,
  },
  berlangsung: {
    chip: "Vote dibuka", judul: "Kostum terbaik", teks: "38 dari 60 peserta sudah memilih", tombol: "Pilih sekarang", frame: 108755,
  },
  selesai: {
    chip: "Vote sudah ditutup", judul: "Kostum terbaik", teks: "57 dari 60 peserta memilih. Pilihanmu tetap rahasia.", tombol: "Kembali ke Agenda", frame: 109316,
  },
};

// 109433 P09 Gagal kirim, 109810 A05 Gagal menutup
export const VOTE_GAGAL = {
  kirim: { teks: "Pilihan belum terkirim. Periksa sinyal, lalu kirim lagi.", tombol: "Kirim lagi" },
  tutup: { teks: "Vote belum ditutup. Periksa sinyal, lalu coba lagi.", tombol: "Coba lagi" },
} as const;
