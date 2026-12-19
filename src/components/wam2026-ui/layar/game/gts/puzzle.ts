import type { AturanTingkatGts, TingkatGts } from "../../../data/game-gts";

/*
 * Logika murni puzzle Guess the Spot: susunan acak bersemai, tukar dua keping, cek keping pas, cek selesai,
 * dan poin tingkat dari GTS_ATURAN_TINGKAT. Tanpa React, tanpa DOM, supaya bisa diuji di node.
 *
 * Susunan = larik panjang n x n. `susunan[slot] = keping`: keping ke-k benar bila berada di slot k.
 */

export type Susunan = readonly number[];

/** PRNG kecil bersemai (mulberry32). Semai sama memberi urutan sama, jadi render server dan klien cocok. */
export function acak(semai: number): () => number {
  let a = semai >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Sisi grid dari jumlah keping: 16 jadi 4, 64 jadi 8. */
export function sisiGrid(keping: number): number {
  const n = Math.round(Math.sqrt(keping));
  if (n * n !== keping || n < 2) throw new Error(`Jumlah keping ${keping} bukan kuadrat`);
  return n;
}

/**
 * Susunan acak bersemai dengan tepat `pas` keping di tempatnya, tidak pernah langsung selesai.
 * Keping yang tidak pas diputar dalam satu siklus (algoritme Sattolo), jadi tidak ada yang kebetulan pas.
 */
export function buatSusunan(keping: number, semai: number, pas = 0): number[] {
  sisiGrid(keping);
  const r = acak(semai);
  const jumlahPas = Math.max(0, Math.min(Math.floor(pas), keping - 2));
  const slot = Array.from({ length: keping }, (_, i) => i);
  // Kocok urutan slot (Fisher-Yates), ambil sisanya sebagai slot yang diacak.
  for (let i = slot.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [slot[i], slot[j]] = [slot[j], slot[i]];
  }
  const diacak = slot.slice(jumlahPas).sort((a, b) => a - b);
  const isi = diacak.slice();
  // Sattolo: permutasi satu siklus, tidak ada titik tetap untuk panjang >= 2.
  for (let i = isi.length - 1; i > 0; i--) {
    const j = Math.floor(r() * i);
    [isi[i], isi[j]] = [isi[j], isi[i]];
  }
  const hasil = Array.from({ length: keping }, (_, i) => i);
  diacak.forEach((s, k) => {
    hasil[s] = isi[k];
  });
  return hasil;
}

/** Tukar isi dua slot. Mengembalikan larik baru. */
export function tukar(susunan: Susunan, a: number, b: number): number[] {
  const baru = susunan.slice();
  if (a === b) return baru;
  [baru[a], baru[b]] = [baru[b], baru[a]];
  return baru;
}

export function kepingPas(susunan: Susunan, slot: number): boolean {
  return susunan[slot] === slot;
}

export function jumlahPas(susunan: Susunan): number {
  let n = 0;
  for (let i = 0; i < susunan.length; i++) if (susunan[i] === i) n++;
  return n;
}

export function selesai(susunan: Susunan): boolean {
  return jumlahPas(susunan) === susunan.length;
}

/** "MM:SS" ke detik. */
export function keDetik(mmss: string): number {
  const [m, s] = mmss.split(":").map(Number);
  return m * 60 + s;
}

/** Detik ke "MM:SS". */
export function formatWaktu(detik: number): string {
  const d = Math.max(0, Math.floor(detik));
  return `${String(Math.floor(d / 60)).padStart(2, "0")}:${String(d % 60).padStart(2, "0")}`;
}

/** Selesai sebelum atau tepat di target = susun cepat. */
export function sebelumTarget(aturan: AturanTingkatGts, detik: number): boolean {
  return detik <= keDetik(aturan.target);
}

export type PoinTingkat = { susun: number; tebak: number; total: number; cepat: boolean };

/** Poin satu tingkat: susun (angka besar bila sebelum target, kecil bila lewat) + tebak (0 bila salah). */
export function poinTingkat(aturan: AturanTingkatGts, detik: number, benar: boolean): PoinTingkat {
  const cepat = sebelumTarget(aturan, detik);
  const susun = cepat ? aturan.susunCepat : aturan.susunLewat;
  const tebak = benar ? aturan.tebakBenar : 0;
  return { susun, tebak, total: susun + tebak, cepat };
}

export const URUTAN_TINGKAT: TingkatGts[] = [1, 2, 3, 4, "bonus"];

/** Tingkat sesudahnya; null sesudah bonus. Sesudah tingkat 4 berikutnya bonus (opsional). */
export function tingkatBerikut(t: TingkatGts): TingkatGts | null {
  const i = URUTAN_TINGKAT.indexOf(t);
  return i >= 0 && i < URUTAN_TINGKAT.length - 1 ? URUTAN_TINGKAT[i + 1] : null;
}

/** Nilai param rute ("1" sampai "4", "bonus") ke tingkat. */
export function tingkatDariParam(p: string | undefined): TingkatGts | null {
  if (p === "bonus") return "bonus";
  const n = Number(p);
  return n === 1 || n === 2 || n === 3 || n === 4 ? n : null;
}

/** Jumlah poin sesi: tingkat 1 sampai 4, bonus dipisah. */
export function totalSesi(daftar: { tingkat: TingkatGts; total: number }[]): { tanpaBonus: number; bonus: number; total: number } {
  let tanpaBonus = 0;
  let bonus = 0;
  for (const h of daftar) {
    if (h.tingkat === "bonus") bonus += h.total;
    else tanpaBonus += h.total;
  }
  return { tanpaBonus, bonus, total: tanpaBonus + bonus };
}
