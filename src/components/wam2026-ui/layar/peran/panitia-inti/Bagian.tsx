"use client";

import Link from "next/link";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { Ikon, IkonTombol, type IconName } from "../../../ui";
import u from "../../../ui/ui.module.css";
import { IKON_LOKAL, type NamaIkonLokal } from "./ikon-lokal";
import s from "./panitia-inti.module.css";

/*
 * Potongan bersama layar panitia-inti: bilah judul (Kembali 44 + judul Montserrat 26), baris daftar berikon
 * bulat 40, chip 32 berikon 24, kartu kosong, dan sheet berjudul 18 dengan subjudul serta tombol tutup.
 * Sheet fondasi belum punya subjudul dan judul formulirnya 28 px; usulan fondasi ada di laporan.
 */

export function IkonLokal({ nama, ukuran = 24 }: { nama: NamaIkonLokal; ukuran?: number }) {
  return (
    <svg width={ukuran} height={ukuran} viewBox="0 0 24 24" fill="currentColor" aria-hidden focusable="false">
      {IKON_LOKAL[nama].map((p, i) => (
        <path key={i} d={p.d} transform={`translate(${p.x} ${p.y})`} />
      ))}
    </svg>
  );
}

/** Bilah atas: tombol Kembali (opsional), judul halaman, aksi kanan. */
export function Bilah({ judul, kembaliKe, aksi }: { judul: string; kembaliKe?: string; aksi?: ReactNode }) {
  return (
    <header className={s.bilah}>
      {kembaliKe ? <IkonTombol ikon="caret-left" label="Kembali" href={kembaliKe} /> : null}
      <h1 className={s.judulHalaman}>{judul}</h1>
      {aksi ? <div className={s.bilahAksi}>{aksi}</div> : null}
    </header>
  );
}

export type NadaIkon = "netral" | "peringatan" | "primary" | "lembut";

/** Lingkaran ikon 40: netral (surface-2, text-2), peringatan, primary (primary-container), lembut (surface-2, brand-deep). */
export function IkonBulat({ ikon, lokal, nada = "netral" }: { ikon?: IconName; lokal?: NamaIkonLokal; nada?: NadaIkon }) {
  return (
    <span className={s.ikonBulat} data-nada={nada} aria-hidden>
      {lokal ? <IkonLokal nama={lokal} /> : ikon ? <Ikon nama={ikon} /> : null}
    </span>
  );
}

/** Baris daftar: ikon bulat, judul Title, keterangan Body S, panah kanan. */
export function BarisTautan({ href, ikon, lokal, nada, judul, keterangan }: { href: string; ikon?: IconName; lokal?: NamaIkonLokal; nada?: NadaIkon; judul: string; keterangan?: string }) {
  return (
    <Link href={href} className={s.baris}>
      <IkonBulat ikon={ikon} lokal={lokal} nada={nada} />
      <span className={s.barisTeks}>
        <span className={s.teksJudul}>{judul}</span>
        {keterangan ? <span className={s.teksInfo}>{keterangan}</span> : null}
      </span>
      <Ikon nama="caret-right" className={s.panah} />
    </Link>
  );
}

export type NadaChipLokal = "primary" | "sukses" | "bahaya" | "netral";

/** Chip status 32 dengan ikon 24 opsional (desain Status: Sedang berlangsung, Absen menyala, Dibatalkan, Selesai). */
export function ChipLokal({ nada, ikon, children }: { nada: NadaChipLokal; ikon?: IconName; children: ReactNode }) {
  return (
    <span className={s.chip} data-nada={nada}>
      {ikon ? <Ikon nama={ikon} className={s.chipIkon} /> : null}
      <span>{children}</span>
    </span>
  );
}

/** Kartu kosong: ikon di lingkaran 64, judul Heading 2, satu kalimat. */
export function KartuKosong({ ikon, judul, isi }: { ikon: IconName; judul: string; isi: string }) {
  return (
    <section className={s.kosong}>
      <span className={s.kosongIkon} aria-hidden><Ikon nama={ikon} ukuran={28} /></span>
      <h2 className={s.kosongJudul}>{judul}</h2>
      <p className={s.kosongIsi}>{isi}</p>
    </section>
  );
}

/**
 * Sheet bawah dengan judul 18, subjudul opsional, dan tombol tutup opsional (desain 29).
 * Memakai kelas sheet fondasi; tutup lewat scrim, Escape, atau tombol tutup, fokus kembali ke pemicu.
 */
export function SheetPanitia({ terbuka, onTutup, judul, subjudul, tutup = true, children, aksi }: {
  terbuka: boolean;
  onTutup: () => void;
  judul: string;
  subjudul?: string;
  tutup?: boolean;
  children?: ReactNode;
  aksi?: ReactNode;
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
    <div className={u.scrim} onClick={onTutup}>
      <div ref={ref} className={`${u.sheet} ${s.sheet}`} role="dialog" aria-modal="true" aria-labelledby={idJudul} tabIndex={-1} onClick={(e) => e.stopPropagation()}>
        <div className={u.pegangan} aria-hidden><span /></div>
        <div className={s.sheetKepala}>
          <div className={s.sheetJudulWadah}>
            <h2 id={idJudul} className={s.sheetJudul}>{judul}</h2>
            {subjudul ? <p className={s.teksInfo}>{subjudul}</p> : null}
          </div>
          {tutup ? <IkonTombol ikon="x" label="Tutup" onClick={onTutup} /> : null}
        </div>
        {children}
        {aksi ? <div className={u.sheetAksi}>{aksi}</div> : null}
      </div>
    </div>
  );
}
