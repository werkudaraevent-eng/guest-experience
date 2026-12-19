"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import type { MisiBingo } from "../../../data";
import { teks } from "../../../theme/Tema";
import { IkonTombol } from "../../../ui";
import { labelKategori } from "./logika";
import { WARNA_KATEGORI } from "./PapanLatar";
import s from "./sheet-bingo.module.css";

/*
 * Sheet misi dan hasil Night Bingo (76647, 76892, 76948, 76815, 76983, 76701, 76756):
 * radius 28 atas, pegangan 40 x 4, pad 12 16 24, gap 16. Kepala: titik kategori + "Chill · 75 pt",
 * nama misi Montserrat 18, tombol Tutup 44. Tutup lewat scrim, Escape, atau tombol tutup.
 * Bedanya dengan ui/Sheet: kepala bergaris kategori dan tombol tutup selalu ada.
 */
export function SheetBingo({ misi, onTutup, children, aksi }: { misi: MisiBingo; onTutup: () => void; children?: ReactNode; aksi?: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const idJudul = useId();
  useEffect(() => {
    ref.current?.focus();
    const tekan = (e: KeyboardEvent) => { if (e.key === "Escape") onTutup(); };
    document.addEventListener("keydown", tekan);
    return () => document.removeEventListener("keydown", tekan);
  }, [onTutup]);
  return (
    <div className={s.scrim} onClick={onTutup}>
      <div ref={ref} className={s.sheet} role="dialog" aria-modal="true" aria-labelledby={idJudul} tabIndex={-1} onClick={(e) => e.stopPropagation()}>
        <div className={s.pegangan} aria-hidden><span /></div>
        <div className={s.kepala}>
          <div className={s.judul}>
            <p className={`${teks.label} ${s.kategori}`}>
              <span className={s.titik} style={{ background: WARNA_KATEGORI[misi.kategori] }} aria-hidden />
              {labelKategori(misi)}
            </p>
            <h2 id={idJudul} className={teks.heading2}>{misi.judul}</h2>
          </div>
          <IkonTombol ikon="x" label="Tutup" onClick={onTutup} />
        </div>
        {children}
        {aksi ? <div className={s.aksi}>{aksi}</div> : null}
      </div>
    </div>
  );
}

/** Foto bukti 358 x 200 radius 20. */
export function FotoBukti({ src, children }: { src: string; children?: ReactNode }) {
  return (
    <div className={s.foto}>
      <img src={src} alt="Foto bukti" width={358} height={200} />
      {children}
    </div>
  );
}

/** Kartu poin: POIN DIDAPAT + angka, baris rincian, baris Poin tim sekarang (76815, 76983). */
export function KartuPoin({ didapat, rincian, sekarang }: { didapat: number; rincian: [string, number][]; sekarang: number }) {
  return (
    <section className={s.kartuPoin} aria-label="Poin didapat">
      <div className={s.barisAtas}>
        <p className={`${teks.kicker} ${s.redup}`}>POIN DIDAPAT</p>
        <p className={teks.numeralTile}>+{didapat}</p>
      </div>
      {rincian.map(([label, nilai]) => (
        <div key={label} className={s.barisPoin}>
          <span className={teks.bodyM}>{label}</span>
          <span className={teks.bodyM}>+{nilai}</span>
        </div>
      ))}
      <div className={s.barisPoin}>
        <span className={teks.title}>Poin tim sekarang</span>
        <span className={teks.title}>{sekarang}</span>
      </div>
    </section>
  );
}

/** Chip status di sheet hasil: Sah (success) atau Menunggu panitia (warning). */
export function ChipHasil({ nada, children, ikon }: { nada: "sukses" | "peringatan"; children: ReactNode; ikon: ReactNode }) {
  return (
    <span className={s.chip} data-nada={nada}>
      {ikon}
      {children}
    </span>
  );
}
