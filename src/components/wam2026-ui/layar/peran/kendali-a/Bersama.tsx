"use client";

import type { CSSProperties, ReactNode } from "react";
import { cariKelompok } from "../../../data/orang";
import type { IdKelompok } from "../../../data/types";
import { Ikon, Sheet, type IconName } from "../../../ui";
import { IKON_LOKAL, type NamaIkonLokal } from "./ikon-lokal";
import s from "./kendali-a.module.css";

/* Potongan bersama layar kendali-a: lencana berukuran bebas, pil status, bilah, banner, slider kriteria. */

const gabung = (...k: (string | false | undefined | null)[]) => k.filter(Boolean).join(" ");

/** Ikon dari ikon-lokal.ts, bentuk sama dengan `Ikon`. */
export function IkonLokal({ nama, ukuran = 24 }: { nama: NamaIkonLokal; ukuran?: number }) {
  return (
    <svg className={s.ikon} width={ukuran} height={ukuran} viewBox="0 0 24 24" fill="currentColor" aria-hidden focusable="false">
      {IKON_LOKAL[nama].map((p, i) => <path key={i} d={p.d} transform={`translate(${p.x} ${p.y})`} />)}
    </svg>
  );
}

/**
 * Lencana kelompok dengan ukuran dan huruf sesuai frame (40 di daftar, 48 di BOD, 64 dan 96 di TV).
 * Bentuk dan warna dari data kelompok, sama dengan `LencanaKelompok` fondasi.
 */
export function Lencana({ id, ukuran = 40, huruf = 16, tampilan }: { id: IdKelompok; ukuran?: number; huruf?: number; tampilan?: boolean }) {
  const k = cariKelompok(id);
  return (
    <span
      className={gabung(s.lencana, s[`bentuk-${k.bentuk}`], tampilan && s.lencanaTampilan)}
      style={{ background: k.warnaHex, width: ukuran, height: ukuran, fontSize: huruf }}
      role="img"
      aria-label={`Kelompok ${k.nomor} ${k.nama}`}
    >
      {k.nomor}
    </span>
  );
}

export type NadaPil = "primary" | "netral" | "sukses";

/** Pil status 32 px dengan ikon 24 (Dibuka, Belum dibuka, Ditutup, Per penampilan). */
export function Pil({ nada, ikon, ikonLokal, children }: { nada: NadaPil; ikon?: IconName; ikonLokal?: NamaIkonLokal; children: ReactNode }) {
  return (
    <span className={gabung(s.pil, s[`pil-${nada}`])}>
      {ikonLokal ? <IkonLokal nama={ikonLokal} /> : ikon ? <Ikon nama={ikon} className={s.pilIkon} /> : null}
      {children}
    </span>
  );
}

/** Bilah kemajuan 8 px (rel surface-2, isi primary), atau 16 px di TV. */
export function Bilah({ persen, label, tinggi = 8 }: { persen: number; label: string; tinggi?: number }) {
  const n = Math.round(Math.max(0, Math.min(100, persen)));
  return (
    <div className={s.bilah} style={{ height: tinggi }} role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={n}>
      <div className={s.bilahIsi} style={{ width: `${n}%` }} />
    </div>
  );
}

export type JenisBannerLokal = "sukses" | "peringatan" | "galat";
const IKON_BANNER: Record<JenisBannerLokal, IconName> = { sukses: "check-circle", peringatan: "warning-circle", galat: "warning-circle" };

/** Banner dalam layar: sukses (A01c, A04), peringatan (A01b), galat dengan aksi (A05). */
export function BannerLokal({ jenis, children, aksi }: { jenis: JenisBannerLokal; children: ReactNode; aksi?: ReactNode }) {
  return (
    <div className={gabung(s.banner, s[`banner-${jenis}`])} role={jenis === "galat" ? "alert" : "status"}>
      <Ikon nama={IKON_BANNER[jenis]} className={s.bannerIkon} />
      <p className={s.bannerTeks}>{children}</p>
      {aksi}
    </div>
  );
}

/**
 * Sheet konfirmasi seperti desain (104988, 109587, 109658): judul 18, tombol tutup X, isi, tombol.
 * Memakai `Sheet` fondasi varian formulir (punya X); judul dikecilkan lewat pembungkus.
 */
export function SheetKonfirmasi({ terbuka, onTutup, judul, children, aksi }: { terbuka: boolean; onTutup: () => void; judul: string; children: ReactNode; aksi: ReactNode }) {
  return (
    <div className={s.sheetKecil}>
      <Sheet terbuka={terbuka} onTutup={onTutup} judul={judul} varian="formulir" aksi={aksi}>
        {children}
      </Sheet>
    </div>
  );
}

/** "mm:ss" dari detik. */
export function formatSisa(detik: number): string {
  const d = Math.max(0, detik);
  return `${String(Math.floor(d / 60)).padStart(2, "0")}:${String(d % 60).padStart(2, "0")}`;
}

/** Detik dari "mm:ss". */
export function keDetik(teks: string): number {
  const [m, d] = teks.split(":").map(Number);
  return m * 60 + d;
}

/**
 * Kartu kriteria dengan slider 0 sampai 100 (75660, 108811): judul, keterangan, angka 40, rel, skala, ketuk cepat.
 * Slider = input range asli, jadi panah kiri/kanan, Home, End, PageUp/PageDown berfungsi.
 */
export function KartuKriteria({ id, judul, keterangan, nilai, penanda, onUbah }: {
  id: string; judul: string; keterangan: string; nilai: number; penanda: number[]; onUbah: (n: number) => void;
}) {
  const idJudul = `kriteria-${id}`;
  return (
    <section className={s.kartu} aria-labelledby={idJudul}>
      <div className={s.kriteriaKepala}>
        <div className={s.kriteriaTeks}>
          <h2 id={idJudul} className={s.kriteriaJudul}>{judul}</h2>
          <p className={s.teksRedup}>{keterangan}</p>
        </div>
        <span className={s.angka40} aria-hidden>{nilai}</span>
      </div>
      <input
        type="range"
        min={0}
        max={100}
        step={1}
        value={nilai}
        onChange={(e) => onUbah(Number(e.target.value))}
        className={s.slider}
        style={{ "--isi": `${nilai}%` } as CSSProperties}
        aria-labelledby={idJudul}
        aria-valuetext={`${nilai} dari 100`}
      />
      <div className={s.skala} aria-hidden><span>0</span><span>100</span></div>
      <div className={s.ketukCepat} role="group" aria-label={`Nilai cepat ${judul}`}>
        {penanda.map((n) => (
          <button key={n} type="button" className={s.ketuk} aria-pressed={nilai === n} onClick={() => onUbah(n)}>{n}</button>
        ))}
      </div>
    </section>
  );
}
