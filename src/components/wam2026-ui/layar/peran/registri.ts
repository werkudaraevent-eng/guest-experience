import type { EntriLayar } from "../tipe";
import { LAYAR_PANITIA_INTI } from "./panitia-inti/registri";
import { LAYAR_ABSEN } from "./absen/registri";
import { LAYAR_PENGUMUMAN } from "./pengumuman/registri";
import { LAYAR_MODERASI } from "./moderasi/registri";
import { LAYAR_KUIS } from "./kuis/registri";
import { LAYAR_KELOMPOK_MISI } from "./kelompok-misi/registri";
import { LAYAR_KENDALI_A } from "./kendali-a/registri";
import { LAYAR_KENDALI_B } from "./kendali-b/registri";
import { LAYAR_KARBON_INTERN } from "./karbon-intern/registri";
import { LAYAR_BOD_FOTO } from "./bod-foto/registri";

/**
 * Registri area peran: Panitia, Intern, BOD, Fotografer di HP dan tablet, plus layar TV yang dikendalikan panitia.
 * Tiap sub-folder punya registri sendiri; berkas ini hanya menggabungkan.
 */
export const LAYAR_PERAN: EntriLayar[] = [
  ...LAYAR_PANITIA_INTI,
  ...LAYAR_ABSEN,
  ...LAYAR_PENGUMUMAN,
  ...LAYAR_MODERASI,
  ...LAYAR_KUIS,
  ...LAYAR_KELOMPOK_MISI,
  ...LAYAR_KENDALI_A,
  ...LAYAR_KENDALI_B,
  ...LAYAR_KARBON_INTERN,
  ...LAYAR_BOD_FOTO,
];
