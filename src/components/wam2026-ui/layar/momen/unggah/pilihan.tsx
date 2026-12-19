"use client";

import { useRef, useState, type ChangeEvent } from "react";
import { useToast } from "../../../ui";
import { GagalFoto, PESAN_GAGAL, TERIMA_FOTO, perkecilFoto } from "./berkas";
import s from "./unggah.module.css";

/*
 * Foto yang dipilih dari galeri HP, sudah diperkecil, dibawa dari kamera ke editor.
 * Disimpan di modul (tanpa DB, tanpa fetch); hilang saat halaman dimuat ulang.
 */

export type FotoPilihan = { url: string; lebar: number; tinggi: number };

let pilihan: FotoPilihan[] = [];

export function ambilPilihan(): FotoPilihan[] {
  return pilihan;
}

/** Ganti pilihan; URL objek yang lama dilepas. */
export function simpanPilihan(baru: FotoPilihan[]): void {
  if (typeof URL !== "undefined" && typeof URL.revokeObjectURL === "function") {
    for (const f of pilihan) if (!baru.includes(f)) URL.revokeObjectURL(f.url);
  }
  pilihan = baru;
}

/**
 * Input berkas tersembunyi (tidak display none: Safari iPhone lama tidak membuka pemilih dari input yang disembunyikan penuh) untuk "Pilih dari galeri". `buka()` membuka pemilih foto HP.
 * Tiap berkas diperkecil; yang gagal memunculkan toast galat, yang berhasil diteruskan ke `onSiap`.
 */
export function usePilihFoto(onSiap: (foto: FotoPilihan[]) => void) {
  const toast = useToast();
  const ref = useRef<HTMLInputElement>(null);
  const [memproses, setMemproses] = useState(false);

  const saatPilih = async (e: ChangeEvent<HTMLInputElement>) => {
    const berkas = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (!berkas.length) return;
    setMemproses(true);
    const siap: FotoPilihan[] = [];
    let pesanGagal: string | null = null;
    for (const b of berkas) {
      try {
        const hasil = await perkecilFoto(b);
        siap.push({ url: URL.createObjectURL(hasil.blob), lebar: hasil.lebar, tinggi: hasil.tinggi });
      } catch (galat) {
        pesanGagal = galat instanceof GagalFoto ? galat.message : PESAN_GAGAL["tidak-terbaca"];
      }
    }
    setMemproses(false);
    if (pesanGagal) {
      toast(siap.length ? `${siap.length} foto siap. ${pesanGagal}` : pesanGagal, "galat");
    }
    if (siap.length) onSiap(siap);
  };

  const masukan = (
    <input
      ref={ref} type="file" accept={TERIMA_FOTO} multiple className={s.berkasTersembunyi} tabIndex={-1} aria-hidden
      data-testid="pilih-foto" onChange={saatPilih}
    />
  );
  return { masukan, buka: () => ref.current?.click(), memproses };
}
