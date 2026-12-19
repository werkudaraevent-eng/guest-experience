"use client";

import { useSyncExternalStore } from "react";
import { keadaanAwal, type KeadaanWahana } from "./logika";

/*
 * Keadaan demo tantangan Wahana, bertahan saat pindah layar tanpa muat ulang (daftar, kamera, pratinjau).
 * Hanya di memori: muat ulang halaman kembali ke keadaan 10.45 di desain.
 */

const AWAL = keadaanAwal();
let keadaan: KeadaanWahana = AWAL;
const pendengar = new Set<() => void>();

function langgan(f: () => void) {
  pendengar.add(f);
  return () => { pendengar.delete(f); };
}

export function useWahana(): KeadaanWahana {
  return useSyncExternalStore(langgan, () => keadaan, () => AWAL);
}

export function ubahWahana(f: (k: KeadaanWahana) => KeadaanWahana) {
  const baru = f(keadaan);
  if (baru === keadaan) return;
  keadaan = baru;
  pendengar.forEach((l) => l());
}

export function bacaWahana(): KeadaanWahana {
  return keadaan;
}

/** Untuk uji: kembali ke keadaan awal. */
export function setelUlangWahana() {
  keadaan = keadaanAwal();
  pendengar.forEach((l) => l());
}
