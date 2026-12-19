import { RUTE } from "../../rute";

/** Pola rute tantangan Wahana di bawah RUTE.wahana (game/wahana). */
export const RUTE_WAHANA = {
  pembuka: RUTE.wahana,
  aturan: `${RUTE.wahana}/aturan`,
  daftar: `${RUTE.wahana}/daftar`,
  bonusJelajah: `${RUTE.wahana}/daftar/bonus-jelajah`,
  bonusKompak: `${RUTE.wahana}/daftar/bonus-kompak`,
  ambilSlot: `${RUTE.wahana}/daftar/ambil-slot`,
  slotmu: `${RUTE.wahana}/daftar/slotmu`,
  fotokanTeman: `${RUTE.wahana}/daftar/fotokan-teman`,
  kamera: (wahana: string, teman?: string) => (teman ? `${RUTE.wahana}/kamera/${wahana}/untuk/${teman}` : `${RUTE.wahana}/kamera/${wahana}`),
  bukti: (wahana: string, tahap?: "memeriksa" | "sah" | "ditolak" | "ditinjau") =>
    tahap ? `${RUTE.wahana}/daftar/bukti/${wahana}/${tahap}` : `${RUTE.wahana}/daftar/bukti/${wahana}`,
} as const;
