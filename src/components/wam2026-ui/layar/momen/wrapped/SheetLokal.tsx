"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { Ikon } from "../../../ui";
import ui from "../../../ui/ui.module.css";
import s from "./wrapped.module.css";

/*
 * Sheet bawah dengan gaya Sheet fondasi, ditambah dua hal yang dipakai desain 27:
 * judul Heading 2 dengan tombol tutup (101812) dan pratinjau di atas sheet (12153).
 * Usulan fondasi: tambahkan opsi `tutup` dan `atas` di ui/Sheet.
 */
export function SheetLokal({ terbuka, onTutup, judul, tutup, atas, aksi, children }: {
  terbuka: boolean;
  onTutup: () => void;
  judul: string;
  tutup?: boolean;
  atas?: ReactNode;
  aksi?: ReactNode;
  children?: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const idJudul = useId();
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
    <div className={`${ui.scrim} ${s.scrimKolom}`} onClick={onTutup}>
      {atas ? <div className={s.atasSheet} aria-hidden>{atas}</div> : null}
      <div ref={ref} className={ui.sheet} role="dialog" aria-modal="true" aria-labelledby={idJudul} tabIndex={-1} onClick={(e) => e.stopPropagation()}>
        {tutup ? null : <div className={ui.pegangan} aria-hidden><span /></div>}
        <div className={ui.sheetKepala}>
          <h2 id={idJudul} className={ui.sheetJudulKecil}>{judul}</h2>
          {tutup ? (
            <button type="button" className={ui.ikonTombol} aria-label="Tutup" onClick={onTutup}>
              <Ikon nama="x" />
            </button>
          ) : null}
        </div>
        {children}
        {aksi ? <div className={ui.sheetAksi}>{aksi}</div> : null}
      </div>
    </div>
  );
}
