"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { IkonTombol } from "../../../ui";
import { teks } from "../../../theme/Tema";
import s from "./pengaturan.module.css";

/**
 * Sheet Pengaturan: judul Montserrat 18 dengan tombol Tutup 44 (desain [37690] [41358] [39575]).
 * Sheet fondasi memberi judul 18 tanpa tombol tutup, atau judul 28 dengan tombol tutup; karena itu versi lokal.
 * Perilaku sama dengan fondasi: scrim, Escape, fokus masuk ke sheet lalu kembali ke pemicu.
 */
export function SheetLokal({ terbuka, onTutup, judul, children }: { terbuka: boolean; onTutup: () => void; judul: string; children: ReactNode }) {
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
    <div className={s.scrim} onClick={onTutup}>
      <div ref={ref} className={s.sheet} role="dialog" aria-modal="true" aria-labelledby={idJudul} tabIndex={-1} onClick={(e) => e.stopPropagation()}>
        <div className={s.pegangan} aria-hidden><span /></div>
        <div className={s.sheetKepala}>
          <h2 id={idJudul} className={s.sheetJudul}>{judul}</h2>
          <IkonTombol ikon="x" label="Tutup" onClick={onTutup} />
        </div>
        {children}
      </div>
    </div>
  );
}

/** Langkah bernomor: lingkaran primary 32, judul Title, isi Body S. */
export function DaftarLangkah({ langkah }: { langkah: readonly { judul: string; isi: string }[] }) {
  return (
    <ol className={s.langkah}>
      {langkah.map((l, i) => (
        <li key={l.judul}>
          <span className={`${s.nomor} ${teks.heading3}`} aria-hidden>{i + 1}</span>
          <span className={s.langkahTeks}>
            <span className={teks.title}>{l.judul}</span>
            <span className={`${teks.bodyS} ${s.info}`}>{l.isi}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}
