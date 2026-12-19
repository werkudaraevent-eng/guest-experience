import type { EntriLayar } from "../tipe";
import { BerandaPeserta } from "./Beranda";

/**
 * Registri area peserta-inti: masuk, Beranda, Agenda, Detail sesi, ceklis, Kondisi Batu, Peta.
 * Hanya agen area ini yang mengubah berkas ini. Tambahkan satu entri per layar.
 */
export const LAYAR_PESERTA_INTI: EntriLayar[] = [
  { pola: "", judul: "Beranda · Sedang berlangsung (Hari 2)", peran: ["peserta"], tab: "beranda", komponen: BerandaPeserta, frame: "613", keadaan: "hari-2" },
];
