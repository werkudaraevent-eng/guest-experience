"use client";

import { useSyncExternalStore } from "react";
import { TUGAS_INTERN } from "../../../data/peran";

/*
 * State lokal demo yang bertahan saat pindah layar (tanpa muat ulang), tidak disimpan ke mana pun:
 * isian jejak karbon yang sudah disimpan (orang -> kg) dan tugas intern yang sudah ditandai selesai.
 */

type Toko = { karbon: Record<string, number>; tugas: Record<string, boolean> };

const awal = (): Toko => ({ karbon: {}, tugas: Object.fromEntries(TUGAS_INTERN.map((t) => [t.id, t.selesai])) });

let toko: Toko = awal();
let bukaTerisi = false;
const pendengar = new Set<() => void>();
const ubah = (baru: Toko) => { toko = baru; pendengar.forEach((f) => f()); };
const langgan = (f: () => void) => { pendengar.add(f); return () => { pendengar.delete(f); }; };

export function useToko(): Toko {
  return useSyncExternalStore(langgan, () => toko, () => toko);
}

/** Simpan isian. `bukaTerisi`: daftar berikutnya dibuka di tab Terisi (seperti [82100]). */
export function simpanKarbon(orang: string, kg: number, buka = false) {
  const karbon = { ...toko.karbon };
  delete karbon[orang];
  bukaTerisi = buka;
  ubah({ ...toko, karbon: { ...karbon, [orang]: kg } });
}

/** Dibaca daftar saat dibuka, lalu dilupakan lewat `lupakanBukaTerisi` di efek. */
export function lihatBukaTerisi(): boolean {
  return bukaTerisi;
}

export function lupakanBukaTerisi() {
  bukaTerisi = false;
}

export function aturTugas(id: string, selesai: boolean) {
  ubah({ ...toko, tugas: { ...toko.tugas, [id]: selesai } });
}

/** Untuk uji: kembali ke keadaan awal. */
export function resetToko() {
  bukaTerisi = false;
  ubah(awal());
}
