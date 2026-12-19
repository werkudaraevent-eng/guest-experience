"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { IkonTombol } from "../../../ui";
import u from "../../../ui/ui.module.css";
import s from "./pengumuman.module.css";

/*
 * Sheet formulir halaman 29 (Pilih penerima, Pilih kelompok, Pilih departemen, Pengumuman terkirim,
 * Detail terkirim): judul Montserrat 18, subjudul Body S, tombol tutup 44 di kanan. Sheet fondasi
 * belum punya kombinasi judul 18 + subjudul + tutup, jadi dibuat lokal memakai kelas scrim dan sheet fondasi.
 */
export function Lembar({ terbuka, onTutup, judul, subjudul, children, aksi }: { terbuka: boolean; onTutup: () => void; judul: string; subjudul?: string; children?: ReactNode; aksi?: ReactNode }) {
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
    <div className={u.scrim} onClick={onTutup}>
      <div ref={ref} className={`${u.sheet} ${s.lembar}`} role="dialog" aria-modal="true" aria-labelledby={idJudul} tabIndex={-1} onClick={(e) => e.stopPropagation()}>
        <div className={u.pegangan} aria-hidden><span /></div>
        <div className={s.lembarKepala}>
          <div className={s.lembarJudul}>
            <h2 id={idJudul} className={s.judul18}>{judul}</h2>
            {subjudul ? <p className={s.teks2}>{subjudul}</p> : null}
          </div>
          <IkonTombol ikon="x" label="Tutup" onClick={onTutup} />
        </div>
        {children}
        {aksi ? <div className={u.sheetAksi}>{aksi}</div> : null}
      </div>
    </div>
  );
}
