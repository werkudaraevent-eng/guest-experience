import type { EntriLayar } from "../../tipe";
import { RUTE } from "../../rute";
import { AkhirKuis } from "./Akhir";
import { AturanMainKuis } from "./AturanMain";
import { HasilSoalKuis } from "./HasilSoal";
import { LobiKuis } from "./Lobi";
import { PapanSkorKuis } from "./PapanSkor";
import { PertanyaanKuis } from "./Pertanyaan";
import { TerjawabKuis } from "./Terjawab";
import { TerputusKuis } from "./Terputus";

/**
 * Registri Kuis live (cadangan), halaman 25. Kuis tidak punya baris agenda, jadi tanpa `keadaan`.
 * Alur: Lobi, Aturan main, Pertanyaan, Terjawab, Hasil soal, Papan skor, Akhir; Terputus terpisah.
 */
const K = RUTE.kuis;

export const LAYAR_KUIS: EntriLayar[] = [
  { pola: K, judul: "Kuis · Lobi", peran: ["peserta"], tab: null, komponen: LobiKuis, frame: "16449" },
  { pola: `${K}/aturan-main`, judul: "Kuis · Aturan main", peran: ["peserta"], tab: null, komponen: AturanMainKuis, frame: "16653" },
  { pola: `${K}/soal`, judul: "Kuis · Pertanyaan", peran: ["peserta"], tab: null, komponen: PertanyaanKuis, frame: "16502" },
  { pola: `${K}/terjawab/:kunci`, judul: "Kuis · Terjawab", peran: ["peserta"], tab: null, komponen: TerjawabKuis, frame: "16552", contoh: `${K}/terjawab/a-437` },
  { pola: `${K}/hasil/:kunci`, judul: "Kuis · Hasil soal", peran: ["peserta"], tab: null, komponen: HasilSoalKuis, frame: "16598", contoh: `${K}/hasil/a-437` },
  { pola: `${K}/papan-skor`, judul: "Kuis · Papan skor", peran: ["peserta"], tab: null, komponen: PapanSkorKuis, frame: "16644" },
  { pola: `${K}/terputus`, judul: "Kuis · Terputus", peran: ["peserta"], tab: null, komponen: TerputusKuis, frame: "16826" },
  { pola: `${K}/akhir`, judul: "Kuis · Akhir", peran: ["peserta"], tab: null, komponen: AkhirKuis, frame: "16648" },
];
