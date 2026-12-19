import type { IdKelompok } from "./types";
import type { InfoGame, KeadaanGame, LayarGame, SkorKelompok } from "./game-tipe";

/*
 * Game 2 Night Bingo: Hari 2 malam di Batu Night Spectacular, papan 4 x 4 per kelompok, kotak sah lewat foto bukti.
 * Sumber: desain 22 Night Bingo, 09 Detail sesi, 34b Admin game, 24 Klasemen. Jam main 90 menit masih DRAF.
 */

// 123218 Detail sesi game, 77181 P02 Pembuka, 112455 P02b rincian aturan
export const BINGO_INFO: InfoGame = {
  id: "night-bingo",
  nama: "Night Bingo",
  nomor: 2,
  sesi: ["h2-bingo"],
  waktu: "Rab, 6 Jan · 19.30 sampai 21.00",
  tempat: "Batu Night Spectacular",
  judul: "Foto misi, bentuk garis",
  ringkas: "16 misi di papan 4x4. Waktu 90 menit.",
  aturan: [
    "Pilih kotak di papan, lalu jalankan misinya bersama kelompok.",
    "Satu orang memotret langsung dari aplikasi dan mengirim bukti.",
    "Kumpulkan 4 kotak sah berjajar (mendatar, menurun, atau diagonal) untuk bonus garis.",
  ],
  draf: ["Hari 2 malam di Batu Night Spectacular, 19.30 sampai 21.00 (90 menit, DRAF)."],
  kelompokContoh: "paralayang",
  pesertaContoh: "rani",
  kartu: {
    label: "NIGHT BINGO",
    judul: "Papan Kelompok Paralayang",
    baris: ["10 anggota", "4 dari 16 kotak sah · 1 garis"],
    sisa: "Sisa 00:42:40",
    tombol: "Buka papan",
  },
};

export type KategoriBingo = "Rides" | "Arcade" | "Landmark" | "Chill";

// 77181 P02 Pembuka, legenda papan
export const BINGO_KATEGORI: { kategori: KategoriBingo; poin: number }[] = [
  { kategori: "Rides", poin: 150 },
  { kategori: "Arcade", poin: 125 },
  { kategori: "Landmark", poin: 100 },
  { kategori: "Chill", poin: 75 },
];

// 112455 P02b rincian aturan
export const BINGO_POIN = {
  teks: "Tiap kotak sah dapat poin sesuai jenisnya. Tiap garis lurus +300. Papan penuh +500.",
  garis: 300,
  papanPenuh: 500,
  /** Garis pertama tercepat ke-1, ke-2, ke-3. */
  garisTercepat: [150, 100, 50],
  rincian: [
    ["Kotak sah", "75 sampai 150"],
    ["Satu garis lurus (4 kotak)", "+300"],
    ["Garis pertama tercepat ke-1, ke-2, ke-3", "+150, +100, +50"],
    ["Papan penuh 16 kotak", "+500"],
  ],
  catatan: "Tiap baris, kolom, dan diagonal berisi tepat satu Rides, Landmark, Arcade, dan Chill, jadi semua garis sama nilainya. Urutan kecepatan memakai jam kirim foto.",
} as const;

export type MisiBingo = {
  id: string;
  judul: string;
  kategori: KategoriBingo;
  poin: number;
  /** Posisi di papan, 1 sampai 4. */
  baris: 1 | 2 | 3 | 4;
  kolom: 1 | 2 | 3 | 4;
  /** Deskripsi misi. Hanya ada di desain untuk sebagian misi. */
  deskripsi?: string;
  /** Syarat yang tampil di sheet misi, atau syarat AI di admin. */
  syarat?: string[];
  /** Foto ubin kotak saat sah. */
  foto?: string;
};

// 76357 P03 Papan, 95425 Admin Daftar (kategori dan poin), 76647 P04 Sheet misi, 95803 Admin Ubah misi
export const BINGO_MISI: MisiBingo[] = [
  { id: "sky-conqueror", judul: "Sky Conqueror", kategori: "Rides", poin: 150, baris: 1, kolom: 1, foto: "/dev/wam2026-ui/bingo-sky-conqueror.jpg" },
  { id: "lampion-check", judul: "Lampion Check", kategori: "Landmark", poin: 100, baris: 1, kolom: 2, foto: "/dev/wam2026-ui/bingo-lampion-check.jpg" },
  { id: "sharpshooter", judul: "Sharpshooter", kategori: "Arcade", poin: 125, baris: 1, kolom: 3, foto: "/dev/wam2026-ui/bingo-sharpshooter.jpg" },
  {
    id: "street-food", judul: "Street Food", kategori: "Chill", poin: 75, baris: 1, kolom: 4,
    deskripsi: "Pesan minimal 2 hidangan hangat di satu meja, lalu foto kebersamaan tim sebelum makan.",
    syarat: ["Kamera langsung dari aplikasi", "Di area BNS", "Minimal 2 hidangan di meja"],
    foto: "/dev/wam2026-ui/bingo-street-food.jpg",
  },
  { id: "maze-escape", judul: "Maze Escape", kategori: "Arcade", poin: 125, baris: 2, kolom: 1 },
  {
    id: "candid-duo", judul: "Candid Duo", kategori: "Chill", poin: 75, baris: 2, kolom: 2,
    deskripsi: "Tangkap tawa alami 2 anggota dari departemen berbeda dalam satu foto candid.",
    syarat: ["2 anggota beda departemen"],
    foto: "/dev/wam2026-ui/bingo-candid-duo.jpg",
  },
  { id: "speed-gravity", judul: "Speed & Gravity", kategori: "Rides", poin: 150, baris: 2, kolom: 3 },
  { id: "trick-eye", judul: "Trick Eye", kategori: "Landmark", poin: 100, baris: 2, kolom: 4 },
  { id: "team-power-up", judul: "Team Power-Up", kategori: "Chill", poin: 75, baris: 3, kolom: 1 },
  { id: "go-kart-drift", judul: "Go-Kart Drift", kategori: "Arcade", poin: 125, baris: 3, kolom: 2 },
  { id: "night-fountain", judul: "Night Fountain", kategori: "Landmark", poin: 100, baris: 3, kolom: 3 },
  { id: "bumper-collision", judul: "Bumper Collision", kategori: "Rides", poin: 150, baris: 3, kolom: 4 },
  { id: "hidden-corner", judul: "Hidden Corner", kategori: "Landmark", poin: 100, baris: 4, kolom: 1 },
  { id: "4d-cinema", judul: "4D Cinema", kategori: "Rides", poin: 150, baris: 4, kolom: 2 },
  { id: "2027-squad-shot", judul: "2027 Squad Shot", kategori: "Chill", poin: 75, baris: 4, kolom: 3 },
  { id: "sync-jump", judul: "Sync Jump", kategori: "Arcade", poin: 125, baris: 4, kolom: 4 },
];

/** Status kotak di papan. Label layar: Sah, Ditinjau, Ulangi (ditolak), Diperiksa. Belum = tanpa label. */
export type StatusKotakBingo = "belum" | "diperiksa" | "sah" | "ditinjau" | "ditolak";

export type KotakBingo = {
  misi: string;
  status: StatusKotakBingo;
  /** Id orang pengirim bukti. */
  dikirimOleh?: string;
  jamKirim?: string;
  /** Cara sah: otomatis (lolos AI) atau panitia. */
  disetujui?: "otomatis" | "panitia";
  /** Keyakinan AI dalam persen. */
  ai?: number;
  /** Foto bukti yang tampil di sheet hasil. */
  fotoBukti?: string;
  /** Teks sheet hasil, persis seperti di desain. */
  catatan?: string;
  alasanTolak?: string;
  /** Kesempatan kirim ulang tersisa, mis. "4 dari 5". */
  kirimUlang?: string;
};

// 77070 P12 Papan garis dan keadaan (750 poin), 76815 P08, 76983 P09, 76701 P10, 76756 P11, 77553 A02b, 77591 TV
export const BINGO_PAPAN_PARALAYANG: KotakBingo[] = [
  { misi: "sky-conqueror", status: "sah", disetujui: "otomatis", ai: 92 },
  { misi: "lampion-check", status: "sah", dikirimOleh: "rani", jamKirim: "20.04", disetujui: "otomatis", ai: 94 },
  { misi: "sharpshooter", status: "sah", jamKirim: "20.15", disetujui: "otomatis", fotoBukti: "/dev/wam2026-ui/bukti-sharpshooter.jpg", catatan: "Disetujui otomatis · 20.15" },
  { misi: "street-food", status: "sah", jamKirim: "20.16", disetujui: "otomatis", fotoBukti: "/dev/wam2026-ui/bukti-street-food.jpg", catatan: "Kotak ini melengkapi Baris 1 (+300 pt)." },
  { misi: "maze-escape", status: "belum" },
  {
    misi: "candid-duo", status: "ditinjau", dikirimOleh: "rani", jamKirim: "20.17", ai: 62, fotoBukti: "/dev/wam2026-ui/bukti-candid-duo.jpg",
    catatan: "Pemeriksa otomatis belum yakin karena foto agak gelap. Lanjut saja ke misi lain. Jam kirim 20.17 tetap dipakai untuk urutan kecepatan.",
  },
  {
    misi: "speed-gravity", status: "ditolak", fotoBukti: "/dev/wam2026-ui/bukti-speed-gravity.jpg",
    alasanTolak: "Lintasan atau wahana belum terlihat jelas di foto.", kirimUlang: "4 dari 5",
  },
  { misi: "trick-eye", status: "belum" },
  { misi: "team-power-up", status: "belum" },
  { misi: "go-kart-drift", status: "belum" },
  { misi: "night-fountain", status: "belum" },
  { misi: "bumper-collision", status: "belum" },
  { misi: "hidden-corner", status: "belum" },
  { misi: "4d-cinema", status: "belum" },
  { misi: "2027-squad-shot", status: "belum" },
  { misi: "sync-jump", status: "belum" },
];

// 77070 P12: Baris 1 sah, bingkai merah
export const BINGO_GARIS_PARALAYANG = [
  { id: "baris-1", nama: "Baris 1", misi: ["sky-conqueror", "lampion-check", "sharpshooter", "street-food"], bonus: 300 },
] as const;

export type TahapSkorBingo = { kotakSah: number; garis: number; poin: number; sisa: string; frame: number };

// 76357 P03 (3 sah), 77070 P12 (4 sah, 1 garis), 114471 P13 Candid Duo sah
export const BINGO_TAHAP_PARALAYANG: TahapSkorBingo[] = [
  { kotakSah: 3, garis: 0, poin: 375, sisa: "Sisa 00:46:20", frame: 76357 },
  { kotakSah: 4, garis: 1, poin: 750, sisa: "Sisa 00:41:00", frame: 77070 },
  { kotakSah: 5, garis: 1, poin: 825, sisa: "Sisa 00:39:10", frame: 114471 },
];

// 77070 P12 dan 76281 P01 Beranda: keadaan utama papan
export const BINGO_RINGKAS_PARALAYANG = {
  anggota: 10,
  kotakSah: 4,
  kotak: 16,
  garis: 1,
  poin: 750,
  teksBeranda: "4 dari 16 kotak sah · 1 garis · 750 poin",
} as const;

// 76983 P09 Garis Bingo pertama
export const BINGO_GARIS_PERTAMA = {
  judul: "Garis Bingo pertama",
  teks: "4 kotak sah berjajar",
  kotak: 75,
  bonusGaris: 300,
  didapat: 375,
  poinTimSesudah: 750,
} as const;

/** Label anggota di layar Tandai anggota (P06). Kode departemen persis seperti di desain. */
// 76892 P06 Pratinjau dan tandai anggota
export const BINGO_TANDAI_ANGGOTA: { idOrang: string; label: string }[] = [
  { idOrang: "rani", label: "Rani · FIN" },
  { idOrang: "dimas", label: "Dimas · OPS" },
  { idOrang: "sari", label: "Sari · HR" },
  { idOrang: "bima", label: "Bima · SLS" },
  { idOrang: "nanda", label: "Nanda · CRE" },
  { idOrang: "raka", label: "Raka · IT" },
];

export type AntreanBingo = { kelompok: IdKelompok; misi: string; jam: string; ai: number; label?: string; dikirimOleh?: string };

// 77301 A01 Antrean tinjauan, 77394 A01b Sheet tolak, 77458 A02 Audit lolos AI
export const BINGO_TINJAUAN_PANITIA = {
  menunggu: 4,
  lolosAi: 34,
  timAktif: 6,
  perluDitinjau: 3,
  banding: 1,
  antrean: [
    { kelompok: "paralayang", misi: "candid-duo", jam: "20.17", ai: 62, label: "Foto gelap", dikirimOleh: "rani" },
    { kelompok: "jodipan", misi: "trick-eye", jam: "20.18", ai: 61 },
    { kelompok: "cangar", misi: "street-food", jam: "20.19", ai: 55 },
  ] as AntreanBingo[],
  catatanAi: "Terlihat 2 orang tertawa, tetapi foto gelap sehingga wajah sulit dipastikan. Ditandai di aplikasi: Rani (CRE) dan Sari (HR).",
  ditandai: ["rani", "sari"],
  fotoTinjauan: "/dev/wam2026-ui/bingo-tinjau-candid.jpg",
  alasanTolak: ["Salah lokasi", "Foto buram", "Anggota kurang", "Foto layar HP", "Wajah sulit dikenali"],
  catatanTolak: "Foto terlalu gelap, wajah sulit dikenali. Coba dekat lampu stan makanan.",
  audit: [
    { misi: "lampion-check", kelompok: "paralayang", ai: 94 },
    { misi: "sharpshooter", kelompok: "tugu", ai: 91 },
    { misi: "maze-escape", kelompok: "jodipan", ai: 89 },
    { misi: "sky-conqueror", kelompok: "paralayang", ai: 92 },
    { misi: "street-food", kelompok: "coban-rondo", ai: 96 },
    { misi: "sync-jump", kelompok: "kayutangan", ai: 87 },
  ] as { misi: string; kelompok: IdKelompok; ai: number }[],
  rekap: { kotakSah: 38, lolosAi: 34, disetujuiPanitia: 4 },
  batalkan: {
    misi: "lampion-check",
    teks: "Kotak kembali ke Belum dan garis Baris 1 Kelompok Paralayang batal. Poin tim turun dari 750 menjadi 350. Tim menerima pemberitahuan.",
    poinSebelum: 750,
    poinSesudah: 350,
  },
};

// 114749 Admin Pengaturan AI
export const BINGO_PENGATURAN_AI = {
  sahOtomatisMinimal: "85%",
  antreanPanitia: "50% sampai 84%",
  tolakOtomatisDiBawah: "50%, dengan alasan tertulis",
  kirimUlangPerKotak: 5,
  alasanTolakCepat: [
    "Lokasi di luar area BNS",
    "Foto buram atau terlalu gelap",
    "Anggota di foto kurang dari syarat",
    "Foto dari layar lain atau galeri",
    "Syarat misi belum terlihat jelas",
  ],
} as const;

// 77591 TV S01 Momen terbaru dan progres
export const BINGO_TV = {
  sisa: "00:42:40",
  ditutup: "Ditutup 21.00",
  kotakSah: 38,
  keterangan: "6 kelompok bermain · 16 kotak per papan",
  momen: [
    { kelompok: "paralayang", misi: "street-food", teks: "Street Food · Chill 75 · 20.16" },
    { kelompok: "tugu", misi: "sharpshooter", teks: "Sharpshooter · Arcade 125 · 20.12" },
    { kelompok: "jodipan", misi: "maze-escape", teks: "Maze Escape · Arcade 125 · 20.16" },
  ] as { kelompok: IdKelompok; misi: string; teks: string }[],
  catatan: "Peringkat dibuka di Award Night Hari 3 pukul 18.00",
};

// 77181 P02 Pembuka, 76281 P01 Beranda, 77591 TV (desain tanpa layar belum dibuka dan selesai untuk peserta)
export const BINGO_LAYAR: Record<KeadaanGame, LayarGame> = {
  "belum-dibuka": {
    chip: "NIGHT BINGO  ·  BATU NIGHT SPECTACULAR", judul: "Foto misi, bentuk garis", teks: "16 misi di papan 4x4. Waktu 90 menit.", tombol: "Buka papan", frame: 77181,
  },
  berlangsung: {
    chip: "Sedang berlangsung", judul: "Papan Kelompok Paralayang", teks: "4 dari 16 kotak sah · 1 garis · 750 poin", tombol: "Buka papan", frame: 76281,
  },
  selesai: {
    chip: "Ditutup 21.00", judul: "38 kotak sah malam ini", teks: "Peringkat dibuka di Award Night Hari 3 pukul 18.00", frame: 77591,
  },
};

// 79496 Klasemen lengkap: kolom Bingo
export const BINGO_SKOR_KELOMPOK: SkorKelompok = {
  paralayang: 1125,
  jodipan: 1000,
  tugu: 1400,
  kayutangan: 1100,
  cangar: 1000,
  "coban-rondo": 1225,
};

// 79355 Rapor Kelompokku: Night Bingo ke-3 dari 6
export const BINGO_RAPOR_PARALAYANG = { kotakSah: 6, garis: 1, peringkat: 3 } as const;
