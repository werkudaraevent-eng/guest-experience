"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { teks } from "../../../theme/Tema";
import { Chip, Ikon, Progres, Skeleton, type IconName } from "../../../ui";
import { IKON_LOKAL, type NamaIkonLokal } from "./ikon-lokal";
import s from "./karbon-intern.module.css";

/* Potongan bersama layar karbon-intern. */

export const gabung = (...k: (string | false | undefined | null)[]) => k.filter(Boolean).join(" ");

/** Ikon dari ikon-lokal.ts (belum ada di ui/icons.ts). */
export function IkonLokal({ nama, ukuran = 24 }: { nama: NamaIkonLokal; ukuran?: number }) {
  const p = IKON_LOKAL[nama];
  return (
    <svg width={ukuran} height={ukuran} viewBox="0 0 24 24" fill="currentColor" aria-hidden focusable="false">
      <path d={p.d} transform={`translate(${p.x} ${p.y})`} />
    </svg>
  );
}

export type IkonBaris = { ui: IconName } | { lokal: NamaIkonLokal };

function GambarIkon({ ikon }: { ikon: IkonBaris }) {
  return "ui" in ikon ? <Ikon nama={ikon.ui} /> : <IkonLokal nama={ikon.lokal} />;
}

/** Lingkaran 40 berikon (surface-2, ikon brand-deep). */
export function Lingkar({ ikon }: { ikon: IkonBaris }) {
  return <span className={s.lingkar} aria-hidden><GambarIkon ikon={ikon} /></span>;
}

/** Baris berikon di dalam `.daftar`: ikon 40, judul, sub, isi kanan, panah bila bisa diketuk. */
export function BarisIkon({ ikon, judul, sub, kanan, href, onClick, label, tanpaPanah }: { ikon?: IkonBaris; judul: ReactNode; sub?: ReactNode; kanan?: ReactNode; href?: string; onClick?: () => void; label?: string; tanpaPanah?: boolean }) {
  const isi = (
    <>
      {ikon ? <Lingkar ikon={ikon} /> : null}
      <span className={s.barisTeks}>
        <span className={teks.title}>{judul}</span>
        {sub ? <span className={gabung(teks.bodyS, s.redup)}>{sub}</span> : null}
      </span>
      {kanan}
      {(href || onClick) && !tanpaPanah ? <Ikon nama="caret-right" className={s.panah} /> : null}
    </>
  );
  if (href) return <Link href={href} className={s.baris} aria-label={label}>{isi}</Link>;
  if (onClick) return <button type="button" className={s.baris} onClick={onClick} aria-label={label}>{isi}</button>;
  return <div className={s.baris}>{isi}</div>;
}

/** Lencana Intern (Chip primary, ikon topi wisuda). */
export function LencanaIntern() {
  return <Chip nada="primary" ikon="graduation-cap">Intern</Chip>;
}

/** Hitungan Montserrat 18, bilah kemajuan, dan keterangan. */
export function Ringkasan({ hitungan, nilai, label, keterangan }: { hitungan: string; nilai: number; label: string; keterangan: string }) {
  return (
    <section className={s.ringkasan} aria-label={label}>
      <p className={teks.heading2}>{hitungan}</p>
      <Progres nilai={nilai} label={label} />
      <p className={gabung(teks.bodyS, s.redup)}>{keterangan}</p>
    </section>
  );
}

export function Kicker({ children, merah }: { children: ReactNode; merah?: boolean }) {
  return <p className={gabung(teks.kicker, merah ? s.kickerMerah : s.kicker)}>{children}</p>;
}

/** Skeleton satu baris: lingkaran 40 dan dua garis. */
export function SkeletonBaris() {
  return (
    <div className={s.skelBaris} aria-hidden>
      <Skeleton lebar={40} tinggi={40} bulat />
      <div className={s.skelTeks}>
        <Skeleton lebar="60%" tinggi={12} batang />
        <Skeleton lebar="40%" tinggi={12} batang />
      </div>
    </div>
  );
}

/** Skeleton kartu ringkasan: kicker, angka, satu garis. */
export function SkeletonRingkas() {
  return (
    <div className={s.skelKartu} aria-hidden>
      <Skeleton lebar={80} tinggi={12} batang />
      <Skeleton lebar={160} tinggi={32} batang />
      <Skeleton lebar="70%" tinggi={12} batang />
    </div>
  );
}

/** Format angka gaya Indonesia: 3150 jadi "3.150", 0.5 jadi "0,5". */
export const angkaId = (n: number, desimal = 0) => n.toLocaleString("id-ID", { minimumFractionDigits: desimal, maximumFractionDigits: desimal });
