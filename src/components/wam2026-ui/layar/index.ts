import { LAYAR_ADMIN } from "./admin/registri";
import { LAYAR_GAME } from "./game/registri";
import { LAYAR_MOMEN } from "./momen/registri";
import { LAYAR_PERAN } from "./peran/registri";
import { LAYAR_PESERTA_INTI } from "./peserta-inti/registri";
import { LAYAR_SAYA } from "./saya/registri";
import type { Area, EntriAdmin, EntriLayar } from "./tipe";

/*
 * Gabungan registri semua area. Berkas ini milik fondasi: agen layar tidak perlu mengubahnya,
 * cukup registri di folder areanya sendiri.
 */
export const AREA_APP: { area: Area; judul: string; layar: EntriLayar[] }[] = [
  { area: "peserta-inti", judul: "Peserta inti", layar: LAYAR_PESERTA_INTI },
  { area: "momen", judul: "Momen", layar: LAYAR_MOMEN },
  { area: "saya", judul: "Saya", layar: LAYAR_SAYA },
  { area: "game", judul: "Game", layar: LAYAR_GAME },
  { area: "peran", judul: "Peran lain", layar: LAYAR_PERAN },
];

export const SEMUA_LAYAR_APP: EntriLayar[] = AREA_APP.flatMap((a) => a.layar);
export const SEMUA_LAYAR_ADMIN: EntriAdmin[] = LAYAR_ADMIN;

export * from "./tipe";
