"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import type { TingkatWahana } from "../../../data/game-wahana";
import { teks } from "../../../theme/Tema";
import { IkonTombol } from "../../../ui";
import ui from "../../../ui/ui.module.css";
import { WARNA_TINGKAT } from "./logika";
import s from "./sheet-wahana.module.css";

/** Titik warna + label tingkat (mis. "Ekstrem" atau "Ekstrem · 300 pt"). */
export function LabelTingkat({ tingkat, children }: { tingkat: TingkatWahana; children?: ReactNode }) {
  return (
    <span className={s.tingkat} style={{ color: WARNA_TINGKAT[tingkat] }}>
      <span className={s.titik} aria-hidden />
      {children ?? tingkat}
    </span>
  );
}

type Props = {
  terbuka: boolean;
  onTutup: () => void;
  judul: string;
  /** Label tingkat di atas judul, mis. Ekstrem · 300 pt (sheet wahana). */
  tingkat?: { tingkat: TingkatWahana; label: string };
  children?: ReactNode;
};

/**
 * Sheet bawah halaman Wahana: pegangan 40 x 4, kepala (tingkat, judul Heading 2, tombol tutup 44),
 * pad 12 16 24, jarak 16 (desain P03j sampai P07d). Memakai scrim dan sheet fondasi; Escape menutup,
 * fokus kembali ke pemicu.
 */
export function SheetWahana({ terbuka, onTutup, judul, tingkat, children }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const idJudul = useId();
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
    <div className={ui.scrim} onClick={onTutup}>
      <div ref={ref} className={`${ui.sheet} ${s.sheet}`} role="dialog" aria-modal="true" aria-labelledby={idJudul} tabIndex={-1} onClick={(e) => e.stopPropagation()}>
        <div className={s.pegangan} aria-hidden><span /></div>
        <div className={s.kepala}>
          <div className={s.judul}>
            {tingkat ? <LabelTingkat tingkat={tingkat.tingkat}>{tingkat.label}</LabelTingkat> : null}
            <h2 id={idJudul} className={teks.heading2}>{judul}</h2>
          </div>
          <IkonTombol ikon="x" label="Tutup" onClick={onTutup} />
        </div>
        {children}
      </div>
    </div>
  );
}
