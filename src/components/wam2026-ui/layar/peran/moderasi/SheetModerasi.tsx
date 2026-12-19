"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { IkonTombol } from "../../../ui";
import s from "./moderasi.module.css";

/**
 * Sheet moderasi: judul Heading 2 dengan subjudul dan tombol tutup 44 (desain 51173, 51322).
 * Sheet fondasi belum punya subjudul + tombol tutup pada judul kecil, jadi dibuat lokal dengan perilaku sama:
 * tutup lewat scrim, Escape, atau tombol tutup; fokus kembali ke pemicu.
 */
export function SheetModerasi({ judul, subjudul, onTutup, children, aksi }: { judul: string; subjudul?: string; onTutup: () => void; children?: ReactNode; aksi: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const idJudul = useId();
  const tutupRef = useRef(onTutup);
  useEffect(() => { tutupRef.current = onTutup; });
  useEffect(() => {
    const pemicu = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const tekan = (e: KeyboardEvent) => { if (e.key === "Escape") tutupRef.current(); };
    document.addEventListener("keydown", tekan);
    return () => { document.removeEventListener("keydown", tekan); pemicu?.focus?.(); };
  }, []);
  return (
    <div className={s.scrim} onClick={onTutup}>
      <div ref={ref} className={s.sheet} role="dialog" aria-modal="true" aria-labelledby={idJudul} tabIndex={-1} onClick={(e) => e.stopPropagation()}>
        <div className={s.pegangan} aria-hidden><span /></div>
        <div className={s.sheetKepala}>
          <div className={s.sheetJudulGrup}>
            <h2 id={idJudul} className={s.sheetJudul}>{judul}</h2>
            {subjudul ? <p className={s.redup}>{subjudul}</p> : null}
          </div>
          <IkonTombol ikon="x" label="Tutup" onClick={onTutup} />
        </div>
        {children}
        <div className={s.sheetAksi}>{aksi}</div>
      </div>
    </div>
  );
}
