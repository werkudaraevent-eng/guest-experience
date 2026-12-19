import { WRAPPED_RANI, type KartuWrapped } from "../../../data/wrapped";

/*
 * Data lokal Wrapped: urutan kartu untuk URL, tema bilah, dan gambar latar dari desain 27.
 * Gambar latar diekspor dari frame desain (11643, 11811, 11973, 12111, 12137, 12309, 30530) dan disimpan
 * di folder aset/ area ini (usulan: pindahkan ke public/dev/wam2026-ui/ lewat fondasi).
 */

const url = (nama: string) => new URL(`./aset/${nama}`, import.meta.url).href;

export const ASET_WRAPPED = {
  kvPembuka: url("kv-pembuka.jpg"),
  kvKarbon: url("kv-karbon.jpg"),
  lockup: url("lockup-2026.png"),
  potretMisi: url("potret-misi.jpg"),
  salamBod: url("salam-bod.jpg"),
  penutup: url("penutup.jpg"),
  kartuBagikan: url("kartu-bagikan.jpg"),
  pengantar: url("pengantar.jpg"),
};

/** Kode kartu di URL `momen/wrapped/cerita/:kartu`, urut seperti WRAPPED_RANI (12 segmen bilah). */
export const KODE_KARTU = ["01", "02", "03", "04", "05", "06", "07", "08", "08b", "09", "10", "11"] as const;

/** Keadaan kartu Salam dari BOD: siap 11968, offline 12071, memuat 12033, belum tersedia 12003. */
export type KeadaanBod = "siap" | "offline" | "memuat" | "belum";

export type PilihanCerita = { indeks: number; bod: KeadaanBod; rincian: boolean };

/**
 * Terjemahkan param URL jadi kartu awal. "08c" = Klasemen dengan sheet Rincian poin WLM terbuka (101812),
 * "10-offline", "10-memuat", "10-belum" = keadaan kartu Salam dari BOD.
 */
export function pilihKartu(kode: string | undefined): PilihanCerita {
  const k = (kode ?? "01").toLowerCase();
  if (k === "08c") return { indeks: KODE_KARTU.indexOf("08b"), bod: "siap", rincian: true };
  const [dasar, varian] = k.split("-");
  const indeks = Math.max(0, KODE_KARTU.indexOf(dasar as (typeof KODE_KARTU)[number]));
  const bod: KeadaanBod = varian === "offline" || varian === "memuat" || varian === "belum" ? varian : "siap";
  return { indeks, bod, rincian: false };
}

export const KARTU = WRAPPED_RANI;
export type { KartuWrapped };

/** Kartu berlatar gelap: bilah putih dan tombol tutup putih. */
export function bilahGelap(kartu: KartuWrapped, bod: KeadaanBod): boolean {
  if (kartu.jenis === "salam-bod") return bod !== "belum";
  return kartu.jenis === "pembuka" || kartu.jenis === "misi" || kartu.jenis === "jejak-karbon" || kartu.jenis === "penutup";
}

/** Label baris di sheet Rincian poin WLM persis seperti desain 101812. */
export const LABEL_RINCIAN: Record<string, string> = { "Guess the Spot": "Guess the Spot, skormu" };

export const RINCIAN_TEKS = { judul: "Rincian poin WLM", pribadi: "Poin pribadimu", totalPribadi: "Total pribadi", totalBonus: "Total bonus kelompok" };

/** Ucapan tertulis dibuka dari tombol "Baca ucapan tertulis" di kartu Salam dari BOD. */
export const JUDUL_UCAPAN = "Ucapan tertulis";

/** Durasi video Salam dari BOD dalam detik (0:48). */
export const DURASI_VIDEO = 48;
