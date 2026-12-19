import type { EntriAdmin } from "../tipe";
import { LAYAR_ISI_ACARA } from "./isi-acara/registri";
import { LAYAR_MISI_KELOMPOK } from "./misi-kelompok/registri";
import { LAYAR_MODUL_B } from "./modul-bingo-wahana-wlm-vote/registri";
import { LAYAR_MODUL_A } from "./modul-kuis-spot-karaoke/registri";
import { LAYAR_RINGKASAN_PENGATURAN } from "./ringkasan-pengaturan/registri";

/**
 * Registri area admin: 33 (Fotografer dan admin desktop), 34 Admin isi acara, 34b Admin game, bagian admin 18 Kelompok.
 * Tiap subfolder punya registri sendiri. Satu pola boleh muncul beberapa kali dengan `contoh` berbeda
 * (`?keadaan=kosong` dan seterusnya) untuk membuka frame keadaan; entri pertama yang cocok dipakai untuk rute.
 * Hanya satu entri per menu yang memuat `menu`.
 */
export const LAYAR_ADMIN: EntriAdmin[] = [
  ...LAYAR_RINGKASAN_PENGATURAN,
  ...LAYAR_ISI_ACARA,
  ...LAYAR_MISI_KELOMPOK,
  ...LAYAR_MODUL_A,
  ...LAYAR_MODUL_B,
];
