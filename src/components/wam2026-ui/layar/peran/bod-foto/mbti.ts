import { anggotaKelompok, isPimpinan } from "../../../data/orang";
import { MBTI_PARALAYANG } from "../../../data/peran";
import type { IdKelompok, Orang } from "../../../data/types";
import { MBTI_LAIN } from "./data-lokal";

/** MBTI fiktif per orang: Paralayang dari data/peran.ts, kelompok lain dari data-lokal.ts. */
export const mbtiOrang = (id: string): string | undefined => MBTI_PARALAYANG[id] ?? MBTI_LAIN[id];

/** Baris kedua di daftar profil: "ESTP · Leader" untuk pimpinan, "ENFP" untuk staf (85313). */
export const infoProfil = (o: Orang) => [mbtiOrang(o.id), isPimpinan(o) ? o.jabatan : null].filter(Boolean).join(" · ");

/** Anggota kelompok; Paralayang mengikuti urutan desain 85313 (Rani, Bima, Dimas, ...). */
export function anggotaUrut(k: IdKelompok): Orang[] {
  const semua = anggotaKelompok(k);
  if (k !== "paralayang") return semua;
  return Object.keys(MBTI_PARALAYANG).map((id) => semua.find((o) => o.id === id)!).filter(Boolean);
}
