"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { KUIS_SOAL_CONTOH, type OpsiKuis } from "../../../data/game-kuis";
import { teks } from "../../../theme/Tema";
import { Ikon, IkonTombol, TopBar } from "../../../ui";
import { RUTE, app } from "../../rute";
import { IKON_LOKAL, type NamaIkonLokal } from "./ikon-lokal";
import { angka } from "./logika";
import { TEKS_KUIS, type IkonKuis } from "./teks-lokal";
import s from "./kuis-bersama.module.css";

/*
 * Komponen bersama layar Kuis live (halaman 25): Top bar dengan gear, Game/Header, Syarat/Baris,
 * blok soal (nilai, bilah waktu, Skormu dan Skor timmu), dan Kuis/Opsi dengan empat keadaan.
 * Usul: Game/Header dan Syarat/Baris dipakai juga oleh game lain, layak dipindah ke ui/.
 */

const lokal = (n: IkonKuis): n is NamaIkonLokal => n in IKON_LOKAL;

/** Ikon dari ui/icons.ts atau ikon-lokal.ts (list-checks, shield-check). */
export function IkonKuisan({ nama, ukuran = 24 }: { nama: IkonKuis; ukuran?: number }) {
  if (!lokal(nama)) return <Ikon nama={nama} ukuran={ukuran} />;
  return (
    <svg className={s.ikon} width={ukuran} height={ukuran} viewBox="0 0 24 24" fill="currentColor" aria-hidden focusable="false">
      {IKON_LOKAL[nama].map((p, i) => (
        <path key={i} d={p.d} transform={`translate(${p.x} ${p.y})`} />
      ))}
    </svg>
  );
}

/** Top bar 56 dengan tombol Kembali, judul, dan gear (Pengaturan) di kanan. */
export function TopBarKuis({ judul = TEKS_KUIS.judulBilah }: { judul?: string }) {
  return (
    <TopBar
      judul={judul}
      aksi={
        <Link href={app(RUTE.pengaturan)} aria-label="Pengaturan" className={s.aksiGear}>
          <Ikon nama="gear" />
        </Link>
      }
    />
  );
}

/** Game/Header: kepala hero-bg berujung bawah membulat, chip putih kanan atas, angka besar. */
export function HeaderGame({ chip, eyebrow, angkaBesar, ringkas }: { chip: string; eyebrow: string; angkaBesar: string; ringkas: string }) {
  const router = useRouter();
  return (
    <header className={s.header}>
      <div className={s.barisAtas}>
        <IkonTombol ikon="caret-left" label="Kembali" onClick={() => router.back()} />
        <span className={s.chipHero}>{chip}</span>
      </div>
      <p className={`${teks.kicker} ${s.eyebrow}`}>{eyebrow}</p>
      <h1 className={`${teks.numeralXl} ${s.angkaHero}`}>{angkaBesar}</h1>
      <p className={`${teks.titleS} ${s.ringkas}`}>{ringkas}</p>
    </header>
  );
}

/** Syarat/Baris: ikon di lingkaran surface-2 36, judul tebal, isi. */
export function BarisSyarat({ ikon, judul, isi }: { ikon: IkonKuis; judul: string; isi: string }) {
  return (
    <li className={s.syarat}>
      <span className={s.ikonKotak} aria-hidden>
        <IkonKuisan nama={ikon} />
      </span>
      <span className={s.kolom}>
        <span className={teks.titleS}>{judul}</span>
        <span className={`${teks.bodyS} ${s.redup}`}>{isi}</span>
      </span>
    </li>
  );
}

/** Baris "SOAL 7 DARI 18" dan pil tingkat (Sedang, atau Hasil). */
export function KepalaSoal({ pil }: { pil: string }) {
  return (
    <div className={s.atas}>
      <p className={`${teks.kicker} ${s.redup}`}>SOAL {KUIS_SOAL_CONTOH.nomor} DARI {KUIS_SOAL_CONTOH.dari}</p>
      <span className={`${teks.label} ${s.pil}`}>{pil}</span>
    </div>
  );
}

type PropsBlokSoal = {
  judul: string;
  nilai: string;
  satuan: string;
  /** Isi bilah waktu 0 sampai 1. `null` = tanpa bilah (Hasil soal). */
  bilah: number | null;
  keterangan: string;
  skormu: number;
  skorTim: number;
};

/** Blok soal: judul, nilai besar merah, bilah waktu, keterangan, dua kartu skor. */
export function BlokSoal({ judul, nilai, satuan, bilah, keterangan, skormu, skorTim }: PropsBlokSoal) {
  return (
    <section className={s.soal} aria-label="Soal">
      <h2 className={teks.heading2}>{judul}</h2>
      <p className={s.nilai}>
        <span className={`${teks.numeralL} ${s.nilaiAngka}`}>{nilai}</span>
        <span className={`${teks.bodyS} ${s.redup}`}>{satuan}</span>
      </p>
      {bilah !== null ? (
        <span className={s.bilah} role="progressbar" aria-label="Sisa waktu" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(bilah * 100)}>
          <span style={{ width: `${bilah * 100}%` }} />
        </span>
      ) : null}
      <p className={`${teks.bodyS} ${s.redup}`} aria-live="polite">{keterangan}</p>
      <div className={s.skor}>
        <KartuSkor label={TEKS_KUIS.skormu} nilai={skormu} />
        <KartuSkor label={TEKS_KUIS.skorTimmu} nilai={skorTim} />
      </div>
    </section>
  );
}

function KartuSkor({ label, nilai }: { label: string; nilai: number }) {
  return (
    <div className={s.kartuSkor}>
      <span className={`${teks.bodyS} ${s.redup}`}>{label}</span>
      <span className={teks.numeralS}>{angka(nilai)}</span>
    </div>
  );
}

/** Keadaan Kuis/Opsi di desain: Biasa, Terpilih (terkunci), Redup, Benar. */
export type KeadaanOpsi = "biasa" | "terpilih" | "redup" | "benar";

type PropsOpsi = {
  opsi: OpsiKuis;
  keadaan: KeadaanOpsi;
  /** Tampilkan persen sebaran (Hasil soal). */
  persen?: boolean;
  /** Isi bila opsi bisa diketuk (layar Pertanyaan). */
  onPilih?: () => void;
};

/** Kuis/Opsi: huruf di lingkaran 36, teks pilihan, persen dan ikon kanan sesuai keadaan. */
export function Opsi({ opsi, keadaan, persen, onPilih }: PropsOpsi) {
  const isi: ReactNode = (
    <>
      <span className={s.huruf} aria-hidden>{opsi.huruf}</span>
      <span className={`${teks.title} ${s.teksOpsi}`}>
        <span className={s.hanyaPembaca}>{opsi.huruf}. </span>
        {opsi.teks}
      </span>
      {persen ? <span className={`${teks.titleS} ${s.persen}`}>{opsi.persen}%</span> : null}
      {keadaan === "terpilih" ? <Ikon nama="lock-simple" label="Terkunci" /> : null}
      {keadaan === "benar" ? <Ikon nama="check-circle" label="Jawaban benar" /> : null}
    </>
  );
  if (onPilih) {
    return (
      <li>
        <button type="button" className={s.opsi} data-keadaan={keadaan} onClick={onPilih}>{isi}</button>
      </li>
    );
  }
  return (
    <li className={s.opsi} data-keadaan={keadaan}>{isi}</li>
  );
}

/** Daftar empat opsi dengan jarak 12 dan tepi 16. */
export function DaftarOpsi({ children, label }: { children: ReactNode; label: string }) {
  return <ul className={s.daftarOpsi} aria-label={label}>{children}</ul>;
}
