"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { teks } from "../../../theme/Tema";
import s from "./kendali-b.module.css";

/**
 * Dialog konfirmasi di tengah layar (desain 77583, 79909, 80063): radius sheet, pad 24, judul Heading 3,
 * isi Body S, dua tombol bertumpuk. Tutup lewat scrim, Escape, atau tombol batal; fokus kembali ke pemicu.
 * Usulan fondasi: varian `tengah` di ui/Sheet.
 */
export function Dialog({ terbuka, onTutup, judul, isi, aksi }: { terbuka: boolean; onTutup: () => void; judul: string; isi: string; aksi: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const idJudul = useId();
  const idIsi = useId();
  useEffect(() => {
    if (!terbuka) return;
    const pemicu = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const tekan = (e: KeyboardEvent) => { if (e.key === "Escape") onTutup(); };
    document.addEventListener("keydown", tekan);
    return () => { document.removeEventListener("keydown", tekan); pemicu?.focus?.(); };
  }, [terbuka, onTutup]);
  if (!terbuka) return null;
  return (
    <div className={s.dialogScrim} onClick={onTutup}>
      <div ref={ref} className={s.dialog} role="alertdialog" aria-modal="true" aria-labelledby={idJudul} aria-describedby={idIsi} tabIndex={-1} onClick={(e) => e.stopPropagation()}>
        <h2 id={idJudul} className={teks.heading3}>{judul}</h2>
        <p id={idIsi} className={teks.bodyS}>{isi}</p>
        <div className={s.dialogAksi}>{aksi}</div>
      </div>
    </div>
  );
}
