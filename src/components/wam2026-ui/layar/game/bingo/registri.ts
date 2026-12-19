import type { EntriLayar } from "../../tipe";
import { GarisPertama } from "./GarisPertama";
import { HasilDitinjau } from "./HasilDitinjau";
import { HasilDitolak } from "./HasilDitolak";
import { LayarHasilSah } from "./HasilSah";
import { Kamera } from "./Kamera";
import { Memeriksa } from "./Memeriksa";
import { PapanAwal, PapanCandidSah, PapanGaris } from "./Papan";
import { PembukaBingo, PembukaBingoRincian } from "./Pembuka";
import { Pratinjau } from "./Pratinjau";
import { LayarMisi } from "./SheetMisi";
import { RUTE_BINGO } from "./logika";

/**
 * Registri Night Bingo (halaman 22, layar peserta). Satu entri per frame desain.
 * Frame Panitia (77301, 77394, 77458, 77553) dan TV (77591) tidak di sini.
 * 76281 P01 Beranda hanya komponen `KartuBerandaBingo`, tidak didaftarkan.
 */
const dasar = { peran: ["peserta"], tab: null, keadaan: "hari-2" } satisfies Partial<EntriLayar>;
const B = RUTE_BINGO;

export const LAYAR_BINGO: EntriLayar[] = [
  { ...dasar, pola: B.pembuka, judul: "Night Bingo · Pembuka", komponen: PembukaBingo, frame: "77181" },
  { ...dasar, pola: B.aturan, judul: "Night Bingo · Pembuka, rincian aturan dibuka", komponen: PembukaBingoRincian, frame: "112455" },
  { ...dasar, pola: B.papan, judul: "Night Bingo · Papan, 3 kotak sah", komponen: PapanAwal, frame: "76357" },
  { ...dasar, pola: B.misi(":misi"), judul: "Night Bingo · Sheet misi, belum", komponen: LayarMisi, frame: "76647", contoh: B.misi("street-food") },
  { ...dasar, pola: B.kamera(":misi"), judul: "Night Bingo · Kamera layar penuh", komponen: Kamera, frame: "76869", contoh: B.kamera("street-food") },
  { ...dasar, pola: B.pratinjau(":misi"), judul: "Night Bingo · Pratinjau dan tandai anggota", komponen: Pratinjau, frame: "76892", contoh: B.pratinjau("street-food") },
  { ...dasar, pola: B.memeriksa(":misi"), judul: "Night Bingo · Memeriksa foto", komponen: Memeriksa, frame: "76948", contoh: B.memeriksa("street-food") },
  { ...dasar, pola: B.hasil(":misi"), judul: "Night Bingo · Hasil sah", komponen: LayarHasilSah, frame: "76815", contoh: B.hasil("sharpshooter") },
  { ...dasar, pola: B.garisPertama, judul: "Night Bingo · Garis Bingo pertama", komponen: GarisPertama, frame: "76983" },
  { ...dasar, pola: B.ditinjau, judul: "Night Bingo · Hasil ditinjau", komponen: HasilDitinjau, frame: "76701" },
  { ...dasar, pola: B.ditolak, judul: "Night Bingo · Hasil ditolak", komponen: HasilDitolak, frame: "76756" },
  { ...dasar, pola: B.papanGaris, judul: "Night Bingo · Papan, garis dan keadaan", komponen: PapanGaris, frame: "77070" },
  { ...dasar, pola: B.papanCandidSah, judul: "Night Bingo · Papan, Candid Duo sah", komponen: PapanCandidSah, frame: "114471" },
];
