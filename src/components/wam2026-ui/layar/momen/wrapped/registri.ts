import type { EntriLayar } from "../../tipe";
import { CeritaBagikan, CeritaSedikit, CeritaWrapped } from "./Cerita";
import { LayarKartuBagikan, MemuatWrapped, OfflineWrapped, PengantarWrapped, TidakIkutWrapped } from "./Pengantar";

/**
 * Registri WAM Wrapped (desain 27). Digabung koordinator ke registri area momen.
 * Pola tetap didaftarkan sebelum pola berparam `momen/wrapped/cerita/:kartu`.
 */

const dasar = { peran: ["peserta"] as EntriLayar["peran"], tab: null, keadaan: "sesudah" as const };

const CERITA: [string, string, string][] = [
  ["01", "11642", "Wrapped 01 · Pembuka"],
  ["02", "11611", "Wrapped 02 · Foto"],
  ["03", "11675", "Wrapped 03 · Kehadiran"],
  ["04", "11733", "Wrapped 04 · Hari paling ramai"],
  ["05", "11773", "Wrapped 05 · Momen"],
  ["06", "11810", "Wrapped 06 · Misi"],
  ["07", "11839", "Wrapped 07 · Jejak karbon"],
  ["08", "70027", "Wrapped 08 · Game kelompok"],
  ["08b", "11879", "Wrapped 08b · Klasemen akhir dan Mozaik"],
  ["08c", "101812", "Wrapped 08c · Rincian poin WLM"],
  ["09", "11938", "Wrapped 09 · Award Night"],
  ["10", "11968", "Wrapped 10 · Salam dari BOD (siap)"],
  ["10-offline", "12071", "Wrapped 10 · Salam dari BOD (offline)"],
  ["10-memuat", "12033", "Wrapped 10 · Salam dari BOD (memuat)"],
  ["10-belum", "12003", "Wrapped 10 · Salam dari BOD (belum tersedia)"],
  ["11", "12110", "Wrapped 11 · Penutup"],
];

export const LAYAR_WRAPPED: EntriLayar[] = [
  { ...dasar, pola: "momen/wrapped", judul: "WAM Wrapped · Pengantar dan pilihan ikut", komponen: PengantarWrapped, frame: "12304" },
  { ...dasar, pola: "momen/wrapped/tidak-ikut", judul: "WAM Wrapped · Sheet Tidak ikut", komponen: TidakIkutWrapped, frame: "12322" },
  { ...dasar, pola: "momen/wrapped/sedikit", judul: "Wrapped 02 · Foto (data sedikit)", komponen: CeritaSedikit, frame: "12352" },
  { ...dasar, pola: "momen/wrapped/memuat", judul: "WAM Wrapped · Memuat cerita", komponen: MemuatWrapped, frame: "12379" },
  { ...dasar, pola: "momen/wrapped/offline", judul: "WAM Wrapped · Offline", komponen: OfflineWrapped, frame: "12412" },
  { ...dasar, pola: "momen/wrapped/bagikan", judul: "WAM Wrapped · Sheet Bagikan kartuku", komponen: CeritaBagikan, frame: "12153" },
  { ...dasar, pola: "momen/wrapped/kartu-bagikan", judul: "WAM Wrapped · Kartu bagikan 9:16", komponen: LayarKartuBagikan, frame: "12136" },
  ...CERITA.map(([kode, frame, judul]): EntriLayar => ({
    ...dasar, pola: "momen/wrapped/cerita/:kartu", judul, komponen: CeritaWrapped, frame, contoh: `momen/wrapped/cerita/${kode}`,
  })),
];
