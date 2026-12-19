import type { EntriLayar } from "../../tipe";
import { RUTE_UNDANGAN, Undangan, UndanganTerbuka } from "./Undangan";

/** Undangan Award Night (halaman 06). Tanpa tab bar. Literal sebelum pola umum. */
export const LAYAR_UNDANGAN: EntriLayar[] = [
  { pola: `${RUTE_UNDANGAN}/terbuka`, judul: "Undangan Award Night · kartu terbuka", peran: ["peserta"], tab: null, komponen: UndanganTerbuka, frame: "1917", keadaan: "hari-3" },
  { pola: RUTE_UNDANGAN, judul: "Undangan Award Night · amplop tersegel, ketuk segel membuka kartu 1917", peran: ["peserta"], tab: null, komponen: Undangan, frame: "1905", keadaan: "hari-3" },
];
