"use client";

import { useSyncExternalStore } from "react";
import { ANTREAN_PERSETUJUAN, type KirimanAntrean } from "../../../data/misi";
import { KELOMPOK, anggotaKelompok, cariOrang } from "../../../data/orang";
import type { IdKelompok } from "../../../data/types";
import { BELUM_PUNYA_CONTOH, PANITIA_DEMO, RIWAYAT_AWAL, type ButirRiwayat } from "./data-lokal";

/*
 * Keadaan lokal dummy layar Panitia Kelompok dan Persetujuan Misi. Bertahan selama pindah layar (navigasi klien),
 * hilang saat muat ulang. Tidak ada yang disimpan ke server.
 */

export type ToastAksi = { id: number; pesan: string; batal?: () => void };

export type KeadaanToko = {
  anggota: Record<IdKelompok, string[]>;
  nama: Record<IdKelompok, string>;
  koordinator: Record<IdKelompok, string | null>;
  belumPunya: string[];
  riwayat: ButirRiwayat[];
  antrean: KirimanAntrean[];
  toast: ToastAksi | null;
};

const peta = <T,>(f: (id: IdKelompok) => T) => Object.fromEntries(KELOMPOK.map((k) => [k.id, f(k.id)])) as Record<IdKelompok, T>;

function awal(): KeadaanToko {
  return {
    anggota: peta((id) => anggotaKelompok(id).map((o) => o.id)),
    nama: peta((id) => KELOMPOK.find((k) => k.id === id)!.nama),
    koordinator: peta(() => null),
    belumPunya: [...BELUM_PUNYA_CONTOH],
    riwayat: [...RIWAYAT_AWAL],
    antrean: [...ANTREAN_PERSETUJUAN],
    toast: null,
  };
}

let keadaan = awal();
const pendengar = new Set<() => void>();
let nomorToast = 0;

function ubah(f: (k: KeadaanToko) => KeadaanToko) {
  keadaan = f(keadaan);
  pendengar.forEach((p) => p());
}

const dengar = (p: () => void) => {
  pendengar.add(p);
  return () => pendengar.delete(p);
};

export function useToko(): KeadaanToko {
  return useSyncExternalStore(dengar, () => keadaan, () => keadaan);
}

/** Untuk uji: kembali ke data awal. */
export function aturUlangToko() {
  keadaan = awal();
  pendengar.forEach((p) => p());
}

export function ambilToko() {
  return keadaan;
}

const jamSekarang = () => {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}.${String(d.getMinutes()).padStart(2, "0")}`;
};
const catat = (teks: string): ButirRiwayat => ({ ikon: "arrows-left-right", teks, oleh: `${PANITIA_DEMO}, panitia · Hari ini ${jamSekarang()}` });

export function tampilToast(pesan: string, batal?: () => void) {
  const id = ++nomorToast;
  ubah((k) => ({ ...k, toast: { id, pesan, batal } }));
  return id;
}

export function tutupToast(id?: number) {
  ubah((k) => (k.toast && (id === undefined || k.toast.id === id) ? { ...k, toast: null } : k));
}

export function kelompokDari(orang: string): IdKelompok | null {
  for (const [id, daftar] of Object.entries(keadaan.anggota)) if (daftar.includes(orang)) return id as IdKelompok;
  return null;
}

/** Pindahkan satu orang, opsional ditukar dengan satu anggota kelompok tujuan. Mengembalikan fungsi batal. */
export function pindahkan(orang: string, ke: IdKelompok, tukar?: string): () => void {
  const sebelum = keadaan;
  const dari = kelompokDari(orang);
  if (!dari || dari === ke) return () => {};
  ubah((k) => {
    const anggota = { ...k.anggota };
    anggota[dari] = anggota[dari].filter((x) => x !== orang);
    anggota[ke] = [...anggota[ke].filter((x) => x !== tukar), orang];
    if (tukar) anggota[dari] = [...anggota[dari], tukar];
    const koordinator = { ...k.koordinator };
    if (koordinator[dari] === orang) koordinator[dari] = null;
    if (tukar && koordinator[ke] === tukar) koordinator[ke] = null;
    const nama = (id: string) => cariOrang(id).panggilan;
    const butir = catat(`${nama(orang)} dipindah dari ${k.nama[dari]} ke ${k.nama[ke]}`);
    return { ...k, anggota, koordinator, riwayat: [butir, ...k.riwayat] };
  });
  return () => ubah((k) => ({ ...k, anggota: sebelum.anggota, koordinator: sebelum.koordinator, riwayat: sebelum.riwayat }));
}

/** Orang tanpa kelompok (contoh 20995) masuk ke satu kelompok. */
export function masukkanKelompok(orang: string, ke: IdKelompok): () => void {
  const sebelum = keadaan;
  ubah((k) => ({ ...k, belumPunya: k.belumPunya.filter((x) => x !== orang) }));
  return () => ubah((k) => ({ ...k, belumPunya: sebelum.belumPunya }));
}

export function gantiNama(id: IdKelompok, baru: string) {
  ubah((k) => {
    const lama = k.nama[id];
    if (lama === baru) return k;
    const nomor = KELOMPOK.find((x) => x.id === id)!.nomor;
    const butir: ButirRiwayat = { ...catat(`Kelompok ${nomor} diganti nama dari ${lama} jadi ${baru}`), ikon: "pencil-simple" };
    return { ...k, nama: { ...k.nama, [id]: baru }, riwayat: [butir, ...k.riwayat] };
  });
}

export function aturKoordinator(id: IdKelompok, orang: string) {
  ubah((k) => ({ ...k, koordinator: { ...k.koordinator, [id]: orang } }));
}

const samaKiriman = (a: KirimanAntrean, b: Pick<KirimanAntrean, "kelompok" | "misi">) => a.kelompok === b.kelompok && a.misi === b.misi;

/** Keluarkan kiriman dari antrean (setuju atau tolak). Mengembalikan fungsi batal. */
export function selesaikanKiriman(kiriman: Pick<KirimanAntrean, "kelompok" | "misi">): () => void {
  const sebelum = keadaan.antrean;
  ubah((k) => ({ ...k, antrean: k.antrean.filter((a) => !samaKiriman(a, kiriman)) }));
  return () => ubah((k) => ({ ...k, antrean: sebelum }));
}
