"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { IkonTombol } from "../../../ui";
import u from "../../../ui/ui.module.css";

/*
 * Sheet dengan judul Heading 2 (18) dan tombol tutup, seperti [40561] Foto profil dan [41057] Sheet pengumuman.
 * Sheet fondasi hanya punya judul 18 tanpa tombol tutup (konfirmasi) atau judul 28 dengan tombol tutup (formulir).
 * Usulan fondasi: varian ini masuk ke ui/Sheet.tsx. Perilaku sama: scrim, Escape, fokus kembali ke pemicu.
 */
export function SheetKecil({ terbuka, onTutup, judul, children, aksi }: { terbuka: boolean; onTutup: () => void; judul: string; children?: ReactNode; aksi?: ReactNode }) {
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
      <div ref={ref} className={u.sheet} style={{ paddingLeft: "var(--w-space-16)", paddingRight: "var(--w-space-16)" }} role="dialog" aria-modal="true" aria-labelledby={idJudul} tabIndex={-1} onClick={(e) => e.stopPropagation()}>
        <div className={u.pegangan} aria-hidden><span /></div>
        <div className={u.sheetKepala} style={{ alignItems: "center" }}>
          <h2 id={idJudul} className={u.sheetJudulKecil}>{judul}</h2>
          <IkonTombol ikon="x" label="Tutup" onClick={onTutup} />
        </div>
        {children}
        {aksi ? <div className={u.sheetAksi}>{aksi}</div> : null}
      </div>
    </div>
  );
}
