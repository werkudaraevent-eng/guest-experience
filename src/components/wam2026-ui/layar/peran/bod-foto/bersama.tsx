"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { cariKelompok } from "../../../data/orang";
import type { IdKelompok } from "../../../data/types";
import { teks } from "../../../theme/Tema";
import { Ikon, IkonTombol, LencanaKelompok, type IconName } from "../../../ui";
import { IKON_LOKAL, type NamaIkonLokal } from "./ikon-lokal";
import s from "./bod.module.css";

/* Komponen kecil yang dipakai layar BOD dan portal fotografer (halaman 32 dan 33). */

export type NamaIkon = IconName | NamaIkonLokal;

/** Ikon dari ui/icons.ts, atau dari ikon-lokal.ts bila belum ada di fondasi. */
export function IkonBod({ nama, ukuran = 24, className }: { nama: NamaIkon; ukuran?: number; className?: string }) {
  if (nama in IKON_LOKAL) {
    const p = IKON_LOKAL[nama as NamaIkonLokal];
    return (
      <svg className={className} width={ukuran} height={ukuran} viewBox="0 0 24 24" fill="currentColor" aria-hidden focusable="false" style={{ flex: "none" }}>
        <path d={p.d} transform={`translate(${p.x} ${p.y})`} />
      </svg>
    );
  }
  return <Ikon nama={nama as IconName} ukuran={ukuran} className={className} />;
}

/** Bilah judul layar BOD: tombol kembali 44 (surface, garis, radius 20) dan judul Montserrat 26. */
export function KepalaBod({ judul, kembaliKe }: { judul: string; kembaliKe: string }) {
  return (
    <header className={s.kepala}>
      <IkonTombol ikon="caret-left" label="Kembali" href={kembaliKe} />
      <h1 className={s.judulLayar}>{judul}</h1>
    </header>
  );
}

export type NadaChipBod = "primary" | "peringatan" | "sukses" | "krem";

/** Chip status 32 px dengan ikon 24 (Hanya untuk BOD, Sementara, Selesai, Ditutup). Label text-1. */
export function ChipBod({ ikon, nada, children }: { ikon: NamaIkon; nada: NadaChipBod; children: ReactNode }) {
  return (
    <span className={s.chip} data-nada={nada}>
      <IkonBod nama={ikon} />
      <span>{children}</span>
    </span>
  );
}

export const ChipHanyaBod = () => <ChipBod ikon="eye" nada="primary">Hanya untuk BOD</ChipBod>;
export const ChipSementara = () => <ChipBod ikon="hourglass-medium" nada="peringatan">Sementara</ChipBod>;

/** Baris daftar dengan ikon di lingkaran 40 (surface-2), judul, sub, dan panah bila bisa diketuk. */
export function BarisIkon({ ikon, judul, sub, href }: { ikon: NamaIkon; judul: string; sub: string; href?: string }) {
  const isi = (
    <>
      <span className={s.lingkarIkon}><IkonBod nama={ikon} /></span>
      <span className={s.barisTeks}>
        <span className={teks.title}>{judul}</span>
        <span className={`${teks.bodyS} ${s.redup}`}>{sub}</span>
      </span>
      {href ? <Ikon nama="caret-right" className={s.redup} /> : null}
    </>
  );
  return href ? <Link href={href} className={s.baris}>{isi}</Link> : <div className={s.baris}>{isi}</div>;
}

/** Bilah kemajuan 8 px: jalur surface-2, isi primary. */
export function Bilah({ nilai, label, lebar }: { nilai: number; label: string; lebar?: number }) {
  const persen = Math.round(Math.max(0, Math.min(1, nilai)) * 100);
  return (
    <span className={s.bilah} style={lebar ? { width: lebar } : undefined} role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={persen}>
      <span style={{ width: `${persen}%` }} />
    </span>
  );
}

/** Baris peringkat: nomor Montserrat 28, lencana 32, nama kelompok, poin. */
export function BarisPeringkat({ nomor, kelompok, poin }: { nomor: number; kelompok: IdKelompok; poin: string }) {
  const k = cariKelompok(kelompok);
  return (
    <li className={s.barisPeringkat}>
      <span className={`${teks.numeralS} ${s.nomor}`}>{nomor}</span>
      <LencanaKelompok kelompok={k} ukuran={32} />
      <span className={`${teks.title} ${s.isiLebar}`}>Kelompok {k.nama}</span>
      <span className={teks.titleS}>{poin}</span>
    </li>
  );
}

/** Angka Indonesia: 4170 jadi 4.170. */
export const angka = (n: number) => n.toLocaleString("id-ID");
