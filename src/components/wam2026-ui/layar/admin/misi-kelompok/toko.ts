"use client";

import { useSyncExternalStore } from "react";
import { KELOMPOK, PESERTA } from "../../../data/orang";
import { PERINGKAT_MISI_ADMIN } from "../../../data/peran";
import type { IdKelompok } from "../../../data/types";
import { BUKTI_AWAL, MISI_ADMIN_AWAL, TINJAUAN_AWAL, type Bukti, type KirimanTinjau, type MisiAdmin } from "./data-lokal";

/*
 * Keadaan dummy bersama antar layar Misi dan Kelompok. Disimpan di memori modul supaya pindah tab
 * (tanpa muat ulang) tidak menghapus perubahan: setujui di Tinjauan menambah poin di Peringkat, pindah orang
 * di Kelompok terlihat dari Bagi kelompok. Hilang saat halaman dimuat ulang. Tidak ada yang dikirim ke mana pun.
 */

type Toko<T> = { ambil: () => T; atur: (ubah: (s: T) => T) => void; langgan: (f: () => void) => () => void; ulang: () => void };

function buatToko<T>(awal: () => T): Toko<T> {
  let s = awal();
  const pendengar = new Set<() => void>();
  const kabari = () => pendengar.forEach((f) => f());
  return {
    ambil: () => s,
    atur: (ubah) => { s = ubah(s); kabari(); },
    langgan: (f) => { pendengar.add(f); return () => { pendengar.delete(f); }; },
    ulang: () => { s = awal(); kabari(); },
  };
}

function useToko<T>(t: Toko<T>): T {
  return useSyncExternalStore(t.langgan, t.ambil, t.ambil);
}

/* ---------- Misi ---------- */

export type CatatanPoin = { id: string; kelompok: IdKelompok; poin: number; alasan: string; waktu: string };

export type KeadaanMisi = {
  misi: MisiAdmin[];
  tinjauan: KirimanTinjau[];
  bukti: Bukti[];
  poin: Record<IdKelompok, number>;
  catatan: CatatanPoin[];
  pengaturan: { radius: string; ketelitian: string; peringkatTerbuka: boolean };
};

const misiAwal = (): KeadaanMisi => ({
  misi: MISI_ADMIN_AWAL.map((m) => ({ ...m })),
  tinjauan: TINJAUAN_AWAL.map((t) => ({ ...t })),
  bukti: BUKTI_AWAL.map((b) => ({ ...b })),
  poin: Object.fromEntries(PERINGKAT_MISI_ADMIN.peringkat.map((p) => [p.kelompok, p.poin])) as Record<IdKelompok, number>,
  catatan: [{ id: "c1", ...PERINGKAT_MISI_ADMIN.poinManual }],
  pengaturan: { radius: "100", ketelitian: "80", peringkatTerbuka: true },
});

export const tokoMisi = buatToko(misiAwal);
export const useMisi = () => useToko(tokoMisi);

/** Setujui kiriman: keluar dari antrean, poin masuk ke kelompok, hitungan misi dan status bukti ikut berubah. */
export function setujuiKiriman(id: string) {
  tokoMisi.atur((s) => {
    const k = s.tinjauan.find((x) => x.id === id);
    if (!k) return s;
    return {
      ...s,
      tinjauan: s.tinjauan.filter((x) => x.id !== id),
      poin: { ...s.poin, [k.kelompok]: s.poin[k.kelompok] + k.poin },
      misi: s.misi.map((m) => (m.id === k.misi ? { ...m, selesai: m.selesai + 1, menunggu: Math.max(0, m.menunggu - 1) } : m)),
      bukti: s.bukti.map((b) => (b.tinjau === id ? { ...b, status: "disetujui" } : b)),
    };
  });
}

/** Tolak kiriman dengan alasan yang dibaca kelompok. */
export function tolakKiriman(id: string, alasan: string) {
  tokoMisi.atur((s) => {
    const k = s.tinjauan.find((x) => x.id === id);
    if (!k) return s;
    return {
      ...s,
      tinjauan: s.tinjauan.filter((x) => x.id !== id),
      misi: s.misi.map((m) => (m.id === k.misi ? { ...m, ditolak: m.ditolak + 1, menunggu: Math.max(0, m.menunggu - 1) } : m)),
      bukti: s.bukti.map((b) => (b.tinjau === id ? { ...b, status: "ditolak", alasan } : b)),
    };
  });
}

/* ---------- Kelompok ---------- */

export type KeadaanKelompok = {
  anggota: Record<IdKelompok, string[]>;
  nama: Record<IdKelompok, string>;
  koordinator: Record<IdKelompok, string | null>;
  terpilih: IdKelompok;
  terbit: boolean;
};

const kelompokAwal = (): KeadaanKelompok => ({
  anggota: Object.fromEntries(KELOMPOK.map((k) => [k.id, PESERTA.filter((o) => o.kelompok === k.id).map((o) => o.id)])) as Record<IdKelompok, string[]>,
  nama: Object.fromEntries(KELOMPOK.map((k) => [k.id, k.nama])) as Record<IdKelompok, string>,
  koordinator: Object.fromEntries(KELOMPOK.map((k) => [k.id, null])) as Record<IdKelompok, string | null>,
  terpilih: "paralayang",
  terbit: false,
});

export const tokoKelompok = buatToko(kelompokAwal);
export const useKelompok = () => useToko(tokoKelompok);

/** Kelompok tempat seseorang sekarang. */
export function kelompokDari(s: KeadaanKelompok, idOrang: string): IdKelompok | null {
  for (const k of KELOMPOK) if (s.anggota[k.id].includes(idOrang)) return k.id;
  return null;
}

/** Pindahkan beberapa orang ke kelompok tujuan. Koordinator yang pindah dilepas dari kelompok asalnya. */
export function pindahkanOrang(ids: string[], tujuan: IdKelompok) {
  tokoKelompok.atur((s) => {
    const anggota = { ...s.anggota };
    const koordinator = { ...s.koordinator };
    for (const k of KELOMPOK) {
      if (k.id === tujuan) continue;
      anggota[k.id] = anggota[k.id].filter((o) => !ids.includes(o));
      if (koordinator[k.id] && ids.includes(koordinator[k.id]!)) koordinator[k.id] = null;
    }
    anggota[tujuan] = [...anggota[tujuan], ...ids.filter((o) => !anggota[tujuan].includes(o))];
    return { ...s, anggota, koordinator };
  });
}

/** Ukuran kelompok yang sehat: 9 sampai 11 orang. */
export const ukuranWajar = (n: number) => n >= 9 && n <= 11;

/** Kembalikan semua keadaan ke awal (dipakai tes). */
export function ulangSemua() {
  tokoMisi.ulang();
  tokoKelompok.ulang();
}
