"use client";

import { useSyncExternalStore } from "react";
import { BANK_AWAL, JUMLAH_BANK_DESAIN, KUIS_AWAL, POIN_AWAL, SLOT_AWAL, type AturanPoin, type IdSesiGts, type Kuis, type SlotGts, type SpotBank } from "./data-lokal";

/*
 * Penyimpanan di memori untuk layar admin yang berbagi data antar rute (Daftar dan Detail kuis, Daftar dan Slot
 * Guess the Spot). Tidak ada yang dikirim ke mana pun; muat ulang halaman mengembalikan data awal.
 */

type Toko<T> = { ambil: () => T; ubah: (f: (n: T) => T) => void; langgan: (p: () => void) => () => void; setel: (n: T) => void };

function buatToko<T>(awal: T): Toko<T> {
  let nilai = awal;
  const pendengar = new Set<() => void>();
  const kabari = () => pendengar.forEach((p) => p());
  return {
    ambil: () => nilai,
    ubah: (f) => { nilai = f(nilai); kabari(); },
    setel: (n) => { nilai = n; kabari(); },
    langgan: (p) => { pendengar.add(p); return () => { pendengar.delete(p); }; },
  };
}

export function useToko<T>(toko: Toko<T>): T {
  return useSyncExternalStore(toko.langgan, toko.ambil, toko.ambil);
}

/* Kuis */
export const tokoKuis = buatToko<Kuis[]>(KUIS_AWAL);

/* Guess the Spot. `berjalan` hanya menyala di keadaan demo Hapus diblok (93032). */
export type DataGts = {
  bank: SpotBank[];
  slot: Record<IdSesiGts, (SlotGts | null)[]>;
  poin: Record<IdSesiGts, AturanPoin[]>;
  satuKali: boolean;
  berjalan: IdSesiGts | null;
  /** Spot bank yang tidak tampil di desain (30 dikurangi yang bernama). Ikut dihitung di judul Bank foto. */
  jumlahLain: number;
};
export const dataGtsAwal = (): DataGts => ({
  bank: BANK_AWAL.map((b) => ({ ...b })),
  slot: { 1: SLOT_AWAL[1].map((x) => ({ ...x })), 2: SLOT_AWAL[2].map((x) => ({ ...x })) },
  poin: { 1: POIN_AWAL.map((p) => ({ ...p })), 2: POIN_AWAL.map((p) => ({ ...p })) },
  satuKali: true,
  berjalan: null,
  jumlahLain: JUMLAH_BANK_DESAIN - BANK_AWAL.length,
});
export const tokoGts = buatToko<DataGts>(dataGtsAwal());

/** Slot siap: nama spot dan tiga pengecoh terisi. */
export const slotSiap = (x: SlotGts | null): x is SlotGts => !!x && !!x.nama.trim() && x.pengecoh.every((p) => p.trim());
/** Jumlah slot terisi (siap) pada satu sesi. */
export const slotTerisi = (d: DataGts, sesi: IdSesiGts) => d.slot[sesi].filter(slotSiap).length;
/** Data kosong untuk keadaan demo Kosong (93534). */
export const dataGtsKosong = (): DataGts => ({ ...dataGtsAwal(), bank: [], slot: { 1: [null, null, null, null, null], 2: [null, null, null, null, null] }, jumlahLain: 0 });

let demoGts: string | null = null;
/**
 * Keadaan demo yang mengubah data (Kosong, Hapus diblok): data diganti sekali. Saat halaman dibuka lagi tanpa
 * keadaan itu, data kembali ke awal.
 */
export function terapkanDemoGts(kunci: string | null, buat: (() => DataGts) | null) {
  if (kunci && buat) {
    if (demoGts !== kunci) { demoGts = kunci; tokoGts.setel(buat()); }
  } else if (demoGts) {
    demoGts = null;
    tokoGts.setel(dataGtsAwal());
  }
}
