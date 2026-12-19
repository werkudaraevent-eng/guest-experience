import type { IdKelompok } from "../../../data/types";
import { anggotaKelompok, cariKelompok, cariOrang } from "../../../data/orang";
import { BINGO_MISI, BINGO_SKOR_KELOMPOK, BINGO_TINJAUAN_PANITIA, type AntreanBingo, type MisiBingo } from "../../../data/game-bingo";
import { WAHANA_DAFTAR, WAHANA_TINJAUAN_PANITIA, type Wahana } from "../../../data/game-wahana";
import { FINALISASI_AWARD_NIGHT, JUARA_PER_GAME, KLASEMEN_FINAL, KOMPONEN_KLASEMEN, type ButirFinalisasi, type IdKomponenKlasemen } from "../../../data/klasemen";

/*
 * Data tambahan sub-area kendali-b (halaman 22 Night Bingo, 23 Wahana, 24 Award Night). Dummy.
 * Urutan game ikut keputusan 17 Des dan desain 79733, 79959, 80124: Game 2 Night Bingo, Game 3 Karaoke Battle.
 * data/klasemen.ts masih menulis Karaoke sebagai Game 2, jadi judul tahap dan butir finalisasi disusun ulang di sini.
 */

/** 1400 jadi "1.400". */
export function angka(n: number): string {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

export const namaKelompok = (id: IdKelompok) => `Kelompok ${cariKelompok(id).nama}`;

/* ---------- Night Bingo (22) ---------- */

export function cariMisiBingo(id: string): MisiBingo | undefined {
  return BINGO_MISI.find((m) => m.id === id);
}

/** Foto bukti per misi. Misi tanpa foto di desain memakai foto bukti lain (dummy). */
const FOTO_MISI: Record<string, string> = {
  "candid-duo": BINGO_TINJAUAN_PANITIA.fotoTinjauan,
  "trick-eye": "/dev/wam2026-ui/bukti-candid-duo.jpg",
  "street-food": "/dev/wam2026-ui/bukti-street-food.jpg",
  "maze-escape": "/dev/wam2026-ui/bukti-sharpshooter.jpg",
  "sync-jump": "/dev/wam2026-ui/bukti-speed-gravity.jpg",
  "speed-gravity": "/dev/wam2026-ui/bukti-speed-gravity.jpg",
};

export function fotoMisi(id: string): string {
  return FOTO_MISI[id] ?? cariMisiBingo(id)?.foto ?? "/dev/wam2026-ui/bukti-sharpshooter.jpg";
}

export type KirimanBingo = AntreanBingo & { id: string; catatanAi?: string; banding?: boolean };

/** 77301: catatan AI persis desain (Rani dari Kreatif, kode CRE). */
export const CATATAN_AI_CANDID =
  "Terlihat 2 orang di arena gokar, tetapi foto gelap sehingga tawa dan wajah sulit dipastikan. Ditandai di aplikasi: Rani (CRE) dan Sari (HR).";

export const ANTREAN_BINGO: KirimanBingo[] = BINGO_TINJAUAN_PANITIA.antrean.map((a, i) => ({
  ...a,
  id: `${a.kelompok}-${a.misi}`,
  catatanAi: i === 0 ? CATATAN_AI_CANDID : undefined,
}));

/** Isi tab Banding (desain hanya menulis jumlah 1). Dummy dari kotak Speed & Gravity yang ditolak di papan Paralayang. */
export const BANDING_BINGO: KirimanBingo[] = [
  { id: "banding-speed-gravity", kelompok: "paralayang", misi: "speed-gravity", jam: "20.21", ai: 48, label: "Banding", banding: true },
];

/** Baris info kartu terbuka: "Candid Duo · Chill 75 · dikirim Rani 20.17". */
export function infoKiriman(k: KirimanBingo): string {
  const m = cariMisiBingo(k.misi);
  const oleh = k.dikirimOleh ? `dikirim ${cariOrang(k.dikirimOleh).panggilan} ${k.jam}` : `dikirim ${k.jam}`;
  return `${m?.judul ?? k.misi} · ${m?.kategori ?? ""} ${m?.poin ?? ""} · ${oleh}`;
}

/** Baris info daftar ringkas: "Trick Eye · dikirim 20.18 · AI 61%". */
export function infoRingkas(k: KirimanBingo): string {
  return `${cariMisiBingo(k.misi)?.judul ?? k.misi} · dikirim ${k.jam} · AI ${k.ai}%`;
}

/** 77553: teks batal tiap foto lolos AI. Hanya Lampion Check yang ada di desain; lainnya kalimat yang sama tanpa garis. */
export function teksBatalkan(misi: string): string {
  if (misi === BINGO_TINJAUAN_PANITIA.batalkan.misi) return BINGO_TINJAUAN_PANITIA.batalkan.teks;
  return "Kotak kembali ke Belum. Tim menerima pemberitahuan.";
}

/** 77591 dan 80124: podium Night Bingo dari skor per kelompok. */
export function podium(skor: Record<IdKelompok, number>): { kelompok: IdKelompok; poin: number }[] {
  return (Object.entries(skor) as [IdKelompok, number][]).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([kelompok, poin]) => ({ kelompok, poin }));
}

/* ---------- Wahana (23) ---------- */

export function cariWahana(id: string): Wahana | undefined {
  return WAHANA_DAFTAR.find((w) => w.id === id);
}

export type KirimanWahana = (typeof WAHANA_TINJAUAN_PANITIA.antrean)[number] & { id: string; pemegangId: string; catatanAi?: string };

/** Pemegang slot selain Nadia tidak tertulis di desain; dipakai anggota pertama kelompoknya (dummy). */
export const ANTREAN_WAHANA: KirimanWahana[] = WAHANA_TINJAUAN_PANITIA.antrean.map((a, i) => ({
  ...a,
  id: `${a.kelompok}-${a.wahana}`,
  pemegangId: a.pemegang ?? anggotaKelompok(a.kelompok)[0].id,
  catatanAi: i === 0 ? WAHANA_TINJAUAN_PANITIA.catatanAi : undefined,
}));

export const FOTO_WAHANA = "/dev/wam2026-ui/foto-rani-jatimpark.jpg";

export const SLOT_WAHANA = {
  label: "JUMLAH SLOT",
  nilai: 3,
  pilihan: [2, 3, 4],
  teks: (n: number) => `${n} slot per wahana untuk tiap kelompok`,
  keterangan: "Berlaku untuk semua wahana. Slot yang sedang dipegang tidak berubah.",
  catatan: "Matikan wahana yang tutup, lalu nyalakan cadangan dengan tingkat yang sama. Wahana yang tutup hilang dari layar peserta.",
};

/* ---------- Award Night (24) ---------- */

/** Susun butir finalisasi ke urutan desain 79733: Game 2 Night Bingo, Game 3 Karaoke Battle. */
function urutDesain(butir: readonly ButirFinalisasi[]): ButirFinalisasi[] {
  const [spot, karaoke, bingo, ...sisa] = butir;
  return [spot, { ...bingo, judul: "Game 2 · Night Bingo" }, { ...karaoke, judul: "Game 3 · Karaoke Battle" }, ...sisa];
}

export const FINALISASI = {
  ...FINALISASI_AWARD_NIGHT,
  antrean: { ...FINALISASI_AWARD_NIGHT.antrean, butir: urutDesain(FINALISASI_AWARD_NIGHT.antrean.butir) },
  siap: { ...FINALISASI_AWARD_NIGHT.siap, butir: urutDesain(FINALISASI_AWARD_NIGHT.siap.butir) },
};

export type StatusTahap = "sudah-dibuka" | "sedang-tampil" | "terkunci";

export type Tahap = {
  nomor: number;
  judul: string;
  /** Nama untuk teks podium dan konfirmasi, mis. "Night Bingo". */
  nama: string;
  /** Judul tombol dan konfirmasi, mis. "Game 3". */
  pendek: string;
  juara: { kelompok: IdKelompok; poin: number };
  keterangan?: string;
};

const juara = (k: IdKomponenKlasemen) => {
  const j = JUARA_PER_GAME.find((x) => x.komponen === k)!;
  return { kelompok: j.kelompok, poin: j.poin };
};
const nama = (k: IdKomponenKlasemen) => KOMPONEN_KLASEMEN.find((x) => x.id === k)!.nama;

// 79959 A02 Kendali layar Award Night
export const TAHAP: Tahap[] = [
  { nomor: 1, judul: "Game 1 · Guess the Spot", nama: nama("spot"), pendek: "Game 1", juara: juara("spot") },
  { nomor: 2, judul: "Game 2 · Night Bingo", nama: nama("bingo"), pendek: "Game 2", juara: juara("bingo") },
  { nomor: 3, judul: "Game 3 · Karaoke Battle", nama: nama("karaoke"), pendek: "Game 3", juara: juara("karaoke") },
  { nomor: 4, judul: "Game 4 · Wahana Jatim Park 1", nama: nama("wahana"), pendek: "Game 4", juara: juara("wahana") },
  {
    nomor: 5, judul: "Grand Reveal · Juara umum WAM 2026", nama: "juara umum WAM 2026", pendek: "Grand Reveal",
    juara: { kelompok: KLASEMEN_FINAL[0].kelompok, poin: KLASEMEN_FINAL[0].total },
    keterangan: "Podium juara umum dan klasemen 6 kelompok, termasuk kolom Misi.",
  },
];

/** Keadaan desain 79959: tahap 1 sudah dibuka, tahap 2 sedang tampil. */
export const STATUS_AWAL: StatusTahap[] = ["sudah-dibuka", "sedang-tampil", "terkunci", "terkunci", "terkunci"];

export const KENDALI = {
  judul: "Kendali Layar Award Night",
  status: "Skor final terkunci · Layar besar terhubung",
  petunjuk: "Buka tahap sesuai aba-aba MC. Tiap tahap membuka layar besar dan HP peserta bersamaan, dan tidak bisa ditutup lagi.",
  catatanMisi: "Misi tidak punya tahap sendiri. Poinnya tampil sebagai kolom di Grand Reveal.",
  tombol: (t: Tahap) => `Buka ${t.pendek} di layar`,
  juara: (t: Tahap) => `Juara ${namaKelompok(t.juara.kelompok)} · ${angka(t.juara.poin)} poin`,
  tampil: (t: Tahap) => (t.nomor === 5 ? "Layar besar dan HP peserta menampilkan podium juara umum." : `Layar besar dan HP peserta menampilkan podium ${t.nama}.`),
  syarat: (t: Tahap) => `Bisa dibuka setelah tahap ${t.nomor - 1}`,
  // 80063 A02b
  konfirmasiJudul: (t: Tahap) => (t.nomor === 5 ? "Buka Grand Reveal" : `Buka ${t.pendek} ${t.nama}`),
  konfirmasiTeks: (t: Tahap) => `Layar besar dan HP 60 peserta langsung menampilkan juara ${t.nama}. Tahap yang sudah dibuka tidak bisa ditutup lagi.`,
  aksi: "Buka sekarang",
  batal: "Batal",
};

// 80124 S01 Reveal juara Game 2 Night Bingo (teks persis desain)
export const TV_REVEAL = {
  judul: "Award Night WAM 2026",
  tahap: "Tahap 2 dari 5",
  skorFinal: "Skor final",
  label: "JUARA GAME 2",
  game: "Night Bingo",
  caraLabel: "CARA DAPAT POIN",
  caraJudul: "Kotak sah · garis +300",
  caraTeks: "Tiap kotak sah dapat poin sesuai jenisnya. Papan penuh +500. Foto bukti ditinjau panitia.",
  sorotanLabel: "SOROTAN MALAM ITU",
  sorotan: "44 kotak sah dari 6 papan",
  foto: "/dev/wam2026-ui/bingo-lampion-check.jpg",
  berikutnya: "Game 3 Karaoke Battle dibuka berikutnya. Klasemen lengkap tampil di Grand Reveal.",
  podium: podium(BINGO_SKOR_KELOMPOK),
};

// 80180 S02 Grand Reveal (catatan persis desain)
export const TV_GRAND = {
  judul: "Award Night WAM 2026",
  tahap: "Tahap 5 dari 5",
  skorFinal: "Skor final",
  label: "GRAND REVEAL",
  judulBesar: "Juara umum WAM 2026",
  kolom: ["spot", "karaoke", "bingo", "wahana", "misi"] as IdKomponenKlasemen[],
  catatan: "Total = Spot + Bingo + Karaoke + Wahana + Misi.",
  hadiah: "Hadiah untuk para juara diumumkan malam ini oleh MC",
};

export const labelKomponen = (k: IdKomponenKlasemen) => KOMPONEN_KLASEMEN.find((x) => x.id === k)!.label;
export const namaKomponen = nama;
