"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { DAFTAR_LAYAR } from "../../rute";
import s from "./layar-lebar.module.css";

/*
 * Layar tablet (1180 x 820) dan TV (1920 x 1080) di dalam aplikasi HP dev-preview.
 * Shell fondasi hanya punya bingkai ponsel 390, jadi layar lebar tampil sebagai lapisan penuh di atasnya:
 * isi disusun pada ukuran desain, lalu diskalakan agar muat di jendela (tanpa gulir samping).
 * Usulan fondasi: entri registri dengan `bingkai: "tablet" | "tv"` supaya ini tidak perlu lapisan sendiri.
 */

export type JenisLayarLebar = "tablet" | "tv";
const UKURAN: Record<JenisLayarLebar, { w: number; h: number }> = {
  tablet: { w: 1180, h: 820 },
  tv: { w: 1920, h: 1080 },
};

export function LayarLebar({ jenis, label, kembaliKe, gelap, children }: {
  jenis: JenisLayarLebar;
  /** Nama layar untuk pembaca layar, mis. "Absen tablet". */
  label: string;
  /** Tujuan tombol tutup lapisan. Bawaan: daftar layar. */
  kembaliKe?: string;
  /** Latar halaman gelap (TV). */
  gelap?: boolean;
  children: ReactNode;
}) {
  const { w, h } = UKURAN[jenis];
  const ref = useRef<HTMLDivElement>(null);
  const [skala, setSkala] = useState(1);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ukur = () => {
      const r = el.getBoundingClientRect();
      const lebar = r.width || window.innerWidth;
      const tinggi = (r.height || window.innerHeight) - 56;
      setSkala(Math.min(1, lebar / w, tinggi / h));
    };
    ukur();
    window.addEventListener("resize", ukur);
    return () => window.removeEventListener("resize", ukur);
  }, [w, h]);

  return (
    <div ref={ref} className={s.lapis} data-gelap={gelap ? "true" : undefined} role="region" aria-label={label}>
      <div className={s.bilah}>
        <span className={s.bilahLabel}>{label} · {jenis === "tablet" ? "tablet 1180 × 820" : "layar TV 1920 × 1080"}</span>
        <Link className={s.tutup} href={kembaliKe ?? DAFTAR_LAYAR}>Tutup layar</Link>
      </div>
      <div className={s.wadah} style={{ width: w * skala, height: h * skala }}>
        <div className={s.kanvas} style={{ width: w, height: h, transform: `scale(${skala})` }} data-jenis={jenis}>
          {children}
        </div>
      </div>
    </div>
  );
}
