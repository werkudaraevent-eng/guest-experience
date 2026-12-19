"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { Ikon, type IconName } from "./Ikon";
import { IkonTombol } from "./dasar";
import { teks } from "../theme/Tema";
import s from "./ui.module.css";

export type IdTab = "beranda" | "agenda" | "momen" | "saya";

export const TAB: { id: IdTab; label: string; ikon: IconName; href: string }[] = [
  { id: "beranda", label: "Beranda", ikon: "tab-beranda", href: "" },
  { id: "agenda", label: "Agenda", ikon: "tab-agenda", href: "agenda" },
  { id: "momen", label: "Momen", ikon: "tab-momen", href: "momen" },
  { id: "saya", label: "Saya", ikon: "tab-saya", href: "saya" },
];

/**
 * Tab bar bawah: Beranda, Agenda, Momen, Saya. `dasar` = awalan rute app.
 * `tujuan` mengganti rute tab tertentu (mis. tab Agenda intern ke `intern/agenda`).
 */
export function TabBar({ aktif, dasar, tujuan }: { aktif: IdTab | null; dasar: string; tujuan?: Partial<Record<IdTab, string>> }) {
  return (
    <nav className={s.tabBar} aria-label="Navigasi utama">
      {TAB.map((t) => {
        const href = tujuan?.[t.id] ?? t.href;
        return (
        <Link key={t.id} href={href ? `${dasar}/${href}` : dasar} className={s.tab} aria-current={aktif === t.id ? "page" : undefined}>
          <span className={s.tabIndikator} aria-hidden />
          <Ikon nama={t.ikon} />
          <span>{t.label}</span>
        </Link>
        );
      })}
    </nav>
  );
}

/** Top bar 56: tombol Kembali, judul, aksi kanan. Tanpa `kembaliKe`, Kembali memakai riwayat. */
export function TopBar({ judul, kembaliKe, aksi }: { judul: string; kembaliKe?: string; aksi?: ReactNode }) {
  const router = useRouter();
  return (
    <header className={s.topBar}>
      {kembaliKe ? <IkonTombol ikon="caret-left" label="Kembali" href={kembaliKe} /> : <IkonTombol ikon="caret-left" label="Kembali" onClick={() => router.back()} />}
      <h1 className={s.topJudul}>{judul}</h1>
      {aksi ? <div className={s.topAksi}>{aksi}</div> : null}
    </header>
  );
}

/** Label kepala layar, mis. SHAPING TOMORROW atau SHAPING TOMORROW · AGENDA. */
export function HeaderLabel({ children }: { children: ReactNode }) {
  return <div className={s.headerLabel}><span className={teks.kicker}>{children}</span></div>;
}

/** Bilah status tiruan (jam dan sinyal) untuk bingkai ponsel di layar lebar. */
export function BilahStatus({ jam, className }: { jam: string; className?: string }) {
  return (
    <div className={className ? `${s.bilahStatus} ${className}` : s.bilahStatus} aria-hidden>
      <span>{jam}</span>
      <span>5G</span>
    </div>
  );
}
