import type { IdKelompok } from "./types";

/*
 * Momen (Timeline, Instan, komentar, reaksi, kamera, editor, Fotoku) dan Mozaik.
 * Sumber: desain 06 (frame Momen), 13 Momen, 14 Momen dan Jejak karbon, 26 Mozaik, 02 (teks kartu Mozaik).
 * Kelompok penulis diambil dari orang.ts lewat id; teks lokasi dan jam persis seperti di desain.
 */

const FOTO = (nama: string) => `/dev/wam2026-ui/${nama}.jpg`;

/** Empat jenis reaksi, urut seperti di pemilih reaksi (v03). */
export type JenisReaksi = "suka" | "tepuk" | "api" | "senyum";

export type InfoReaksi = { jenis: JenisReaksi; label: string; ikon: string };

// [106428] v03 pemilih reaksi: label di atas ikon
export const REAKSI: InfoReaksi[] = [
  { jenis: "suka", label: "Suka", ikon: "heart" },
  { jenis: "tepuk", label: "Tepuk tangan", ikon: "hands-clapping" },
  { jenis: "api", label: "Keren", ikon: "fire" },
  { jenis: "senyum", label: "Lucu", ikon: "smiley" },
];

export type JumlahReaksi = Record<JenisReaksi, number>;

export type Komentar = {
  id: string;
  /** Id orang di orang.ts. */
  penulis: string;
  waktu: string;
  teks: string;
  balasan?: Komentar[];
  /** Komentar milik pemirsa: tombolnya Hapus, bukan Laporkan. */
  milikPemirsa?: boolean;
};

export type PosMomen = {
  id: string;
  /** Id orang di orang.ts (peserta atau fotografer). */
  penulis: string;
  /** Kelompok yang tampil. Diambil dari orang.ts; null untuk fotografer. */
  kelompok: IdKelompok | null;
  /** Teks lokasi di bawah nama, mis. "Kereta ke Malang". */
  lokasi: string;
  waktu: string;
  /** Nomor hari agenda (0 = H-3, 1 sampai 4). */
  hari: 0 | 1 | 2 | 3 | 4;
  foto: string[];
  keterangan: string;
  reaksi: JumlahReaksi;
  /** Teks ringkas reaksi di bawah foto, persis seperti desain. */
  ringkasReaksi?: string;
  jumlahKomentar: number;
  komentar: Komentar[];
};

const nol: JumlahReaksi = { suka: 0, tepuk: 0, api: 0, senyum: 0 };

// [122499] i07 dan [106942] v10 Sheet komentar: 12 komentar, 5 tampil, Rani membalas Raka
const KOMENTAR_RANI: Komentar[] = [
  { id: "k-sari", penulis: "sari", waktu: "10.05", teks: "Fotonya keren banget" },
  {
    id: "k-raka", penulis: "raka", waktu: "10.07", teks: "Nanti sore kita foto di stasiun ya",
    balasan: [{ id: "k-rani", penulis: "rani", waktu: "10.08", teks: "Siap, sesudah makan siang" }],
  },
  { id: "k-eko", penulis: "eko", waktu: "10.15", teks: "Yang di kiri itu siapa sih, ganggu foto aja" },
  { id: "k-nanda", penulis: "nanda", waktu: "10.20", teks: "Aku ikut foto nanti sore", milikPemirsa: true },
];

// [106251] v01, [106340] v02, [107760] v15, [122108] i01, [106828] v08, [122197] i02, [14892] m25
export const POS_MOMEN: PosMomen[] = [
  {
    id: "rani-kereta", penulis: "rani", kelompok: "paralayang", lokasi: "Kereta ke Malang", waktu: "10.02", hari: 1,
    // Slide 2 dan 3 tidak terlihat di desain (1/3); diisi foto grup yang paling mirip.
    foto: [FOTO("foto-rani-berangkat"), FOTO("foto-tandai-grup"), FOTO("foto-editor-tim")],
    keterangan: "Foto bareng dulu sebelum naik kereta. Siapa ikut foto lagi di Stasiun Malang nanti sore?",
    reaksi: { suka: 12, tepuk: 6, api: 4, senyum: 2 },
    ringkasReaksi: "Sari, Laras, dan 22 lainnya",
    jumlahKomentar: 12,
    komentar: KOMENTAR_RANI,
  },
  {
    id: "bagas-stasiun", penulis: "bagas", kelompok: "paralayang", lokasi: "Stasiun Tugu", waktu: "09.48", hari: 1,
    foto: [FOTO("foto-bagas-stasiun")],
    keterangan: "", reaksi: nol, jumlahKomentar: 0, komentar: [],
  },
  {
    id: "laras-pagi", penulis: "laras", kelompok: "cangar", lokasi: "Yogyakarta", waktu: "07.05", hari: 1,
    foto: [FOTO("foto-laras-sarapan")],
    keterangan: "Pagi cerah sebelum ke stasiun.", reaksi: nol, jumlahKomentar: 0, komentar: [],
  },
  // [14892] m25 dan [1531] Momen lama: foto Sari 10.02 hanya muncul di pemandang foto
  {
    id: "sari-pemandang", penulis: "sari", kelompok: "paralayang", lokasi: "", waktu: "10.02", hari: 1,
    foto: [FOTO("foto-pemandang-sari")],
    keterangan: "", reaksi: nol, jumlahKomentar: 0, komentar: [],
  },
];

/** Urutan kartu Timeline (v01 sampai v08). */
export const URUTAN_TIMELINE = ["rani-kereta", "bagas-stasiun", "laras-pagi"] as const;
/** Urutan kartu Instan: Rani lalu Laras saat digeser (i01, i02). */
export const URUTAN_INSTAN = ["rani-kereta", "laras-pagi"] as const;

/** Pemirsa di sheet komentar adalah Nanda (avatar N, komentarnya bertombol Hapus). */
export const PEMIRSA_KOMENTAR = "nanda";

/** Reaksi yang sudah dipilih pemirsa (hati merah terisi di v01, v02, i01). */
export const REAKSI_DIPILIH: Record<string, JenisReaksi> = { "rani-kereta": "suka" };

// [107760] v15 Sheet reaksi: 24 orang, 6 baris tampil
export const JUDUL_SHEET_REAKSI = "24 orang memberi reaksi untuk foto Rani";
export const REAKSI_ORANG: { pos: string; orang: string; jenis: JenisReaksi }[] = [
  { pos: "rani-kereta", orang: "sari", jenis: "tepuk" },
  { pos: "rani-kereta", orang: "laras", jenis: "suka" },
  { pos: "rani-kereta", orang: "bima", jenis: "api" },
  { pos: "rani-kereta", orang: "putri", jenis: "suka" },
  { pos: "rani-kereta", orang: "raka", jenis: "senyum" },
  // "Tika · Jodipan" di desain; di orang.ts tokoh Jodipan bernama Tika adalah Maya Tika.
  { pos: "rani-kereta", orang: "maya", jenis: "suka" },
];

/** Angka reaksi di kartu Instan (i01, m23, m24). Berbeda dari 24 di Timeline. */
export const REAKSI_INSTAN_TEKS = "25 reaksi";

// [107474] v13 alasan laporan komentar
export const ALASAN_LAPOR = ["Kasar atau menyinggung", "Data pribadi", "Spam", "Lainnya"] as const;

// [107118] v11 membalas, [107286] v12 hapus, [107933] v16 offline
export const DRAF_BALASAN = { ke: "raka", teks: "Aku ikut juga ya" };
export const KOMENTAR_TERTUNDA = { penulis: "nanda", waktu: "10.24", teks: "Aku ikut foto nanti sore", status: "Belum terkirim" };
export const KOMENTAR_DISEMBUNYIKAN = { judul: "Komentarmu disembunyikan panitia", alasan: "Alasan: Ada yang keberatan. Hanya kamu yang melihat ini." };

// [106533] v04, [106626] v05, [45505] kamera offline
export const UNGGAHAN_BARU = 3;
export const UNGGAHAN_BERJALAN = { jumlah: 2, ke: 1 };
export const FOTO_ANTRE_OFFLINE = 2;

/** Bingkai editor foto (urutan seperti desain). */
export type Bingkai = "tanpa" | "tanda" | "label" | "bingkai" | "film";

// [1585] Foto baru, [44997] Editor beberapa foto
export const BINGKAI: { id: Bingkai; label: string }[] = [
  { id: "tanpa", label: "Tanpa" },
  { id: "tanda", label: "Tanda" },
  { id: "label", label: "Label" },
  { id: "bingkai", label: "Bingkai" },
  { id: "film", label: "Film" },
];

/** Pratinjau bingkai per foto contoh: pra-<foto>-<bingkai>.jpg. */
export const PRATINJAU_BINGKAI: Record<"ballroom" | "grup" | "tim", Record<Bingkai, string>> = {
  ballroom: { tanpa: FOTO("pra-ballroom-tanpa"), tanda: FOTO("pra-ballroom-tanda"), label: FOTO("pra-ballroom-label"), bingkai: FOTO("pra-ballroom-bingkai"), film: FOTO("pra-ballroom-film") },
  grup: { tanpa: FOTO("pra-grup-tanpa"), tanda: FOTO("pra-grup-tanda"), label: FOTO("pra-grup-label"), bingkai: FOTO("pra-grup-bingkai"), film: FOTO("pra-grup-film") },
  tim: { tanpa: FOTO("pra-tim-tanpa"), tanda: FOTO("pra-tim-tanda"), label: FOTO("pra-tim-label"), bingkai: FOTO("pra-tim-bingkai"), film: FOTO("pra-tim-film") },
};

// [44997] Foto 1 dari 4, [45065] 7 orang ditandai, [45114] Tag orang 3 dipilih, [122842] m07b
export const EDITOR = {
  /** Urutan 4 foto tidak terbaca dari teks desain; dipakai foto editor yang tersedia. */
  fotoBanyak: [FOTO("foto-editor-tim"), FOTO("foto-editor-resto"), FOTO("foto-editor-sate"), FOTO("foto-editor-tenda")],
  fotoSatu: FOTO("foto-pratinjau-lobi"),
  contohKeterangan: "Lobi hotel masih sepi pagi ini",
  jumlahDitandai: 7,
  tagDipilih: ["rani", "bagas", "laras"],
  /** Baris pertama daftar Semua orang: BOD. Desain menulis "Pak Hendra", BOD di orang.ts adalah Pak Surya. */
  tagDaftarAtas: ["surya", "rani", "bagas"],
};

export type StatusFotoku = "Antre" | "Gagal" | "Ditinjau" | "Disembunyikan";

// [45235] Fotoku, status foto
export const FOTOKU_STATUS: { foto: string; status: StatusFotoku }[] = [
  { foto: FOTO("foto-status-award"), status: "Antre" },
  { foto: FOTO("foto-status-bns"), status: "Gagal" },
  { foto: FOTO("foto-status-sate"), status: "Ditinjau" },
  { foto: FOTO("foto-status-makan"), status: "Disembunyikan" },
];
export const FOTOKU_TAB = ["Fotoku", "Ditandai", "Fotografer"] as const;

/** Pemilik Fotoku di semua sampel Mozaik dan Beranda. */
export const PEMILIK_FOTOKU = "rani";

/** Posisi satu foto Rani di mozaik, pecahan 0..1 dari lebar dan tinggi gambar. */
export type FotoDiMozaik = { nomor: number; foto: string; x: number; y: number };

// [45370] Mozaik, fotoku ditandai: lingkaran bernomor 1 sampai 8
export const FOTOKU_DI_MOZAIK: FotoDiMozaik[] = [
  { nomor: 1, foto: FOTO("rani-1"), x: 0.145, y: 0.207 },
  { nomor: 2, foto: FOTO("rani-2"), x: 0.453, y: 0.123 },
  { nomor: 3, foto: FOTO("rani-3"), x: 0.877, y: 0.291 },
  { nomor: 4, foto: FOTO("rani-4"), x: 0.285, y: 0.514 },
  { nomor: 5, foto: FOTO("rani-5"), x: 0.648, y: 0.458 },
  { nomor: 6, foto: FOTO("rani-6"), x: 0.201, y: 0.821 },
  { nomor: 7, foto: FOTO("rani-7"), x: 0.536, y: 0.877 },
  { nomor: 8, foto: FOTO("rani-8"), x: 0.844, y: 0.709 },
];

// [14920] m26, [45326] Mozaik lengkap, 02 kartu Mozaik
export const MOZAIK = {
  judul: "Mozaik WAM 2026",
  terkumpul: 842,
  target: 1200,
  pesertaIkut: 60,
  fotoku: 8,
  teksTerkumpul: "842 dari 1.200 foto",
  teksFotokuKartu: "8 fotomu ada di mozaik",
  teksFotokuBeranda: "8 fotomu sudah masuk ke mozaik.",
  teksFotokuKosong: "Fotomu belum ada di mozaik",
  teksAjakKosong: "Kirim foto untuk semua peserta.",
  teksKeterangan: "Disusun dari semua foto Momen untuk semua peserta, bukan lomba. Tayang juga di TV venue.",
  judulLengkap: "Mozaik lengkap · 1.200 foto",
  teksLengkap: "Foto baru tetap tampil di Momen.",
  gambar: FOTO("mozaik-70"),
  gambarLengkap: FOTO("mozaik-lengkap"),
  gambarMini: FOTO("mozaik-mini"),
  gambarDekat: FOTO("mozaik-dekat"),
};

export type TahapMozaik = { id: string; gambar: string; jumlahFoto: number | null };

/** Gambar mozaik dari kosong sampai lengkap. Jumlah foto tiap tahap hanya tertulis untuk 842 dan 1.200. */
export const TAHAP_MOZAIK: TahapMozaik[] = [
  { id: "awal", gambar: FOTO("mozaik-tahap-awal"), jumlahFoto: null },
  { id: "tengah", gambar: FOTO("mozaik-tahap-tengah"), jumlahFoto: null },
  { id: "sekarang", gambar: FOTO("mozaik-70"), jumlahFoto: 842 },
  { id: "akhir", gambar: FOTO("mozaik-tahap-akhir"), jumlahFoto: null },
  { id: "lengkap", gambar: FOTO("mozaik-lengkap"), jumlahFoto: 1200 },
];

export type AturanMozaik = { judul: string; teks: string; draf: boolean };

// [18006] Mozaik / Aturan main; tiap butir bertanda DRAF, perlu persetujuan pemilik
export const ATURAN_MOZAIK: AturanMozaik[] = [
  { judul: "Foto jadi kotak", teks: "Tiap foto yang kamu kirim ke Momen jadi satu kotak di mozaik.", draf: true },
  { judul: "Foto yang masuk", teks: "Hanya foto untuk semua peserta yang masuk. Mozaik juga tayang di TV venue.", draf: true },
  { judul: "Hapus foto", teks: "Foto yang kamu hapus ikut hilang dari Momen dan Mozaik.", draf: true },
  { judul: "Laporkan foto", teks: "Ada foto yang mengganggu? Laporkan. Hanya panitia yang melihat laporanmu.", draf: true },
];
export const ATURAN_MOZAIK_PEMBUKA = "Ini yang perlu kamu tahu soal mozaik.";

// [17951] Mozaik / Cara kerja
export const CARA_KERJA_MOZAIK: AturanMozaik[] = [
  { judul: "Satu foto, satu kotak", teks: "Setiap foto yang dikirim ke Momen menjadi satu kotak. Semua foto peserta membentuk mozaik WAM 2026.", draf: true },
  { judul: "Hanya foto untuk semua peserta", teks: "Hanya foto untuk semua peserta yang masuk ke mozaik.", draf: true },
  { judul: "Tayang di TV venue", teks: "Mozaik ini juga tayang di TV venue.", draf: true },
  { judul: "Hapus fotomu", teks: "Foto yang kamu hapus hilang dari Momen dan Mozaik.", draf: true },
];

// [14063] m22 Pengaturan, [15017] m28 dimatikan
export const PENGATURAN_FOTO = {
  simpanKeGaleri: true,
  teksNyala: "Salinan asli, tanpa tanda, ikut disimpan di HP tiap kamu mengirim foto. Sama dengan tombol Galeri HP di kamera.",
  teksMati: "Aktifkan supaya salinan asli, tanpa tanda, ikut disimpan di HP tiap kamu mengirim foto.",
  toastMati: "Dimatikan. Foto tetap terkirim ke Momen.",
};

export function cariPos(id: string): PosMomen | undefined {
  return POS_MOMEN.find((p) => p.id === id);
}

export function totalReaksi(r: JumlahReaksi): number {
  return r.suka + r.tepuk + r.api + r.senyum;
}
