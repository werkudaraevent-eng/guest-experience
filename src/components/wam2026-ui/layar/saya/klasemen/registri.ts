import type { EntriLayar } from "../../tipe";
import { RUTE } from "../../rute";
import { Klasemen, LayarAwardNight, LayarLengkap, LayarRapor, LayarTerkunci } from "./Klasemen";

/** Registri bagian klasemen area saya (desain 24, versi peserta). Literal sebelum pola umum. */
export const LAYAR_KLASEMEN: EntriLayar[] = [
  { pola: `${RUTE.klasemen}/terkunci`, judul: "Klasemen · P01a Terkunci sebelum Award Night", peran: ["peserta"], tab: "saya", komponen: LayarTerkunci, frame: "79112", keadaan: "hari-3" },
  { pola: `${RUTE.klasemen}/rapor`, judul: "Klasemen · P02 Rapor Kelompokku", peran: ["peserta"], tab: "saya", komponen: LayarRapor, frame: "79355", keadaan: "hari-4" },
  { pola: `${RUTE.klasemen}/lengkap`, judul: "Klasemen · P03 Klasemen lengkap 6 kelompok", peran: ["peserta"], tab: "saya", komponen: LayarLengkap, frame: "79496", keadaan: "hari-4" },
  { pola: RUTE.klasemen, judul: "Klasemen WAM (terkunci sampai Award Night, lalu final)", peran: ["peserta"], tab: "saya", komponen: Klasemen, frame: "79112", keadaan: "hari-3" },
  { pola: RUTE.awardNight, judul: "Klasemen · P01b Award Night, tahap 1 dan 2 dibuka (sebelum Award Night: undangan)", peran: ["peserta"], tab: "saya", komponen: LayarAwardNight, frame: "79229", keadaan: "hari-4" },
];
