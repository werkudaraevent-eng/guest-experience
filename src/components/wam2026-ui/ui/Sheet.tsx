"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { IkonTombol } from "./dasar";
import s from "./ui.module.css";

type Props = {
  terbuka: boolean;
  onTutup: () => void;
  judul: string;
  /** `konfirmasi`: judul Heading 2 dan tombol bertumpuk. `formulir`: judul besar dengan tombol tutup. */
  varian?: "biasa" | "konfirmasi" | "formulir";
  children?: ReactNode;
  /** Tombol di bawah, bertumpuk selebar sheet. */
  aksi?: ReactNode;
};

/**
 * Sheet bawah: radius 28 atas, pegangan 40 x 4, pad 12 20 24, bayangan sheet.
 * Tutup lewat scrim, Escape, atau tombol tutup; fokus kembali ke pemicu.
 * Dirender di dalam bingkai ponsel (posisi absolut terhadap shell).
 */
export function Sheet({ terbuka, onTutup, judul, varian = "biasa", children, aksi }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const idJudul = useId();
  // onTutup disimpan di ref: pemanggil sering memberi fungsi baru tiap render, dan efek fokus
  // tidak boleh berjalan ulang karenanya (fokus akan terebut dari isian di dalam sheet).
  const tutupRef = useRef(onTutup);
  useEffect(() => { tutupRef.current = onTutup; });
  useEffect(() => {
    if (!terbuka) return;
    const pemicu = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const tekan = (e: KeyboardEvent) => { if (e.key === "Escape") tutupRef.current(); };
    document.addEventListener("keydown", tekan);
    return () => { document.removeEventListener("keydown", tekan); pemicu?.focus?.(); };
  }, [terbuka]);
  if (!terbuka) return null;
  return (
    <div className={s.scrim} onClick={onTutup}>
      <div ref={ref} className={s.sheet} role="dialog" aria-modal="true" aria-labelledby={idJudul} tabIndex={-1} onClick={(e) => e.stopPropagation()}>
        <div className={s.pegangan} aria-hidden><span /></div>
        <div className={s.sheetKepala}>
          <h2 id={idJudul} className={varian === "konfirmasi" ? s.sheetJudulKecil : s.sheetJudul}>{judul}</h2>
          {varian === "formulir" ? <IkonTombol ikon="x" label="Tutup" onClick={onTutup} /> : null}
        </div>
        {children}
        {aksi ? <div className={s.sheetAksi}>{aksi}</div> : null}
      </div>
    </div>
  );
}
