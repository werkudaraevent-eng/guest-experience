"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState, type ReactNode } from "react";
import { Ikon, type IconName } from "../../../ui";
import { teks } from "../../../theme/Tema";
import type { IdBagianKarbon } from "../../../data/karbon";
import { app, RUTE } from "../../rute";
import s from "./karbon.module.css";

/*
 * Potongan bersama Jejak karbon (desain halaman 14). Bilah lokal karena TopBar fondasi belum punya
 * tombol kembali bergaris 44 dan judul Montserrat 26 seperti desain (usulan fondasi).
 */

export const gabung = (...k: (string | false | undefined | null)[]) => k.filter(Boolean).join(" ");

export const RUTE_KARBON = {
  utama: app(RUTE.jejakKarbon),
  isi: app(`${RUTE.jejakKarbon}/isi`),
  panduan: (bagian: number) => app(`${RUTE.jejakKarbon}/panduan/${bagian}`),
  tur: (langkah: number) => app(`${RUTE.jejakKarbon}/tur/${langkah}`),
  bantuan: app(RUTE.bantuan),
};

export const WARNA_BAGIAN: Record<IdBagianKarbon, string> = {
  kamar: s["w-kamar"],
  perjalanan: s["w-perjalanan"],
  makan: s["w-makan"],
  perangkat: s["w-perangkat"],
};

/** Bilah: tombol kembali 44 bergaris dan judul halaman. */
export function Bilah({ judul }: { judul: string }) {
  const router = useRouter();
  return (
    <header className={s.bilah}>
      <button type="button" className={s.kembali} aria-label="Kembali" onClick={() => router.back()}>
        <Ikon nama="caret-left" />
      </button>
      <h1 className={s.judulBilah}>{judul}</h1>
    </header>
  );
}

const WARNA_CINCIN: { id: IdBagianKarbon; warna: string }[] = [
  { id: "kamar", warna: "var(--w-brand-deep)" },
  { id: "perjalanan", warna: "var(--w-primary)" },
  { id: "makan", warna: "var(--w-warning)" },
];

/**
 * Cincin bagian: jalur surface-2, potongan searah jarum jam dari atas (Kamar, Perjalanan, Makan),
 * daun di tengah. Tanpa `persen` cincin kosong (menunggu data).
 */
export function Cincin({ ukuran, tebal, persen, label }: { ukuran: number; tebal: number; persen?: Partial<Record<IdBagianKarbon, number>>; label?: string }) {
  const r = (ukuran - tebal) / 2;
  const keliling = 2 * Math.PI * r;
  let mulai = 0;
  return (
    <span className={s.cincin} style={{ width: ukuran, height: ukuran }} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <svg width={ukuran} height={ukuran} viewBox={`0 0 ${ukuran} ${ukuran}`} aria-hidden>
        <circle cx={ukuran / 2} cy={ukuran / 2} r={r} fill="none" stroke="var(--w-surface-2)" strokeWidth={tebal} />
        {persen
          ? WARNA_CINCIN.map(({ id, warna }) => {
              const p = persen[id] ?? 0;
              const panjang = (p / 100) * keliling;
              const el = (
                <circle
                  key={id}
                  cx={ukuran / 2}
                  cy={ukuran / 2}
                  r={r}
                  fill="none"
                  stroke={warna}
                  strokeWidth={tebal}
                  strokeDasharray={`${panjang} ${keliling}`}
                  strokeDashoffset={-mulai}
                  transform={`rotate(-90 ${ukuran / 2} ${ukuran / 2})`}
                />
              );
              mulai += panjang;
              return el;
            })
          : null}
      </svg>
      <Ikon nama="leaf" ukuran={32} className={persen ? s.cincinDaun : s.cincinDaunMati} />
    </span>
  );
}

/** Baris tautan Panduan Jejak karbon (topi wisuda, judul, panah). */
export function TautanPanduan({ teksJudul }: { teksJudul: string }) {
  return (
    <div className={s.kartuBaris}>
      <Link href={RUTE_KARBON.panduan(1)} className={s.barisTautan}>
        <Ikon nama="graduation-cap" />
        <span className={teks.title}>{teksJudul}</span>
        <Ikon nama="caret-right" className={s.panah} />
      </Link>
    </div>
  );
}

/** Kartu putih yang bisa dibuka (Detail keseluruhan, Katalog emisi). */
export function Lipat({ judul, sub, buka, onUbah, children, id }: { judul: string; sub: string; buka: boolean; onUbah: (b: boolean) => void; children: ReactNode; id?: string }) {
  const idIsi = useId();
  return (
    <section className={gabung(s.lipat, s.sasaran)} id={id}>
      <button type="button" className={s.kepalaLipat} aria-expanded={buka} aria-controls={idIsi} onClick={() => onUbah(!buka)}>
        <span>
          <span className={teks.title}>{judul}</span>
          <span className={gabung(teks.bodyS, s.redup)}>{sub}</span>
        </span>
        <Ikon nama={buka ? "caret-up" : "caret-down"} className={s.panah} />
      </button>
      {buka ? <div id={idIsi} className={s.kontenBagian}>{children}</div> : null}
    </section>
  );
}

/** Daftar tanya jawab yang bisa dibuka; butir pertama terbuka seperti desain. */
export function DaftarTanya({ daftar }: { daftar: { tanya: string; jawab: string }[] }) {
  const [buka, setBuka] = useState<number | null>(0);
  const dasar = useId();
  return (
    <div className={s.tanya}>
      {daftar.map((d, i) => {
        const terbuka = buka === i;
        return (
          <div key={d.tanya} className={s.tanyaItem}>
            <button type="button" className={s.tanyaTombol} aria-expanded={terbuka} aria-controls={`${dasar}-${i}`} onClick={() => setBuka(terbuka ? null : i)}>
              <span className={teks.title}>{d.tanya}</span>
              <Ikon nama={terbuka ? "caret-up" : "caret-down"} className={s.panah} />
            </button>
            {terbuka ? <p id={`${dasar}-${i}`} className={gabung(teks.bodyM, s.jawab)}>{d.jawab}</p> : null}
          </div>
        );
      })}
    </div>
  );
}

/** Baris hitungan (ikon, rumus, sumber, kg) di Panduan. */
export function BarisHitung({ ikon, hitungan, sub, kg }: { ikon: IconName; hitungan: string; sub: string; kg: string }) {
  return (
    <div className={s.barisDaftar}>
      <Ikon nama={ikon} className={s.ikonRedup} />
      <span>
        <span className={teks.title}>{hitungan}</span>
        <span className={gabung(teks.bodyS, s.redup)}>{sub}</span>
      </span>
      <span className={gabung(teks.title, s.kanan)}>{kg}</span>
    </div>
  );
}
