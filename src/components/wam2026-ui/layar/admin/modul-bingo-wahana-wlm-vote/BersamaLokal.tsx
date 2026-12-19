"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { teks } from "../../../theme/Tema";
import { Ikon, type IconName } from "../../../ui/Ikon";
import { Tombol } from "../../../ui/dasar";
import { admin } from "../../rute";
import { IkonAksi, TAB_MODUL_ACARA, gayaAdmin } from "../bersama/Kerangka";
import b from "./bersama-lokal.module.css";

/*
 * Komponen lokal layar Modul acara (34b): status berikon, chip pilihan tunggal, kartu kosong, banner,
 * centang bulat, daftar yang bisa disunting, dan tab Modul acara dengan tab aktif tetap (untuk sub-halaman).
 */

const gabung = (...x: (string | false | undefined | null)[]) => x.filter(Boolean).join(" ");

export type NadaStatus = "sukses" | "bahaya" | "netral" | "peringatan" | "primary";
const KELAS_STATUS: Record<NadaStatus, string> = { sukses: b.stSukses, bahaya: b.stBahaya, netral: b.stNetral, peringatan: b.stPeringatan, primary: b.stPrimary };

/** Status pill 32 berikon 24 (Papan seimbang, Dibuka, Terkirim ke WLM). Label 12/600 text-1. */
export function StatusIkon({ nada, ikon, children }: { nada: NadaStatus; ikon: IconName; children: ReactNode }) {
  return (
    <span className={gabung(b.status, KELAS_STATUS[nada])}>
      <Ikon nama={ikon} ukuran={24} className={b.statusIkon} />
      <span className={b.statusLabel}>{children}</span>
    </span>
  );
}

/** Kelompok chip pilihan (Kategori, Tier, Cara menilai). Satu terpilih atau banyak. */
export function ChipPilihan<T extends string>({ label, pilihan, nilai, onPilih }: { label: string; pilihan: { nilai: T; label: string }[]; nilai: T | T[]; onPilih: (n: T) => void }) {
  const id = useId();
  const terpilih = (n: T) => (Array.isArray(nilai) ? nilai.includes(n) : nilai === n);
  return (
    <div className={b.chipGrup} role="group" aria-labelledby={id}>
      <p id={id} className={b.chipLabel}>{label}</p>
      <div className={b.chipBaris}>
        {pilihan.map((p) => (
          <button key={p.nilai} type="button" className={gabung(b.chip, terpilih(p.nilai) && b.chipAktif)} aria-pressed={terpilih(p.nilai)} onClick={() => onPilih(p.nilai)}>
            {p.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Kartu kosong (97085, 98361, 111620): ikon di lingkaran 64 krem, judul Heading 2, satu kalimat. */
export function KartuKosong({ ikon, judul, isi }: { ikon: IconName; judul: string; isi: string }) {
  return (
    <section className={b.kosong}>
      <span className={b.kosongLingkar} aria-hidden><Ikon nama={ikon} ukuran={32} /></span>
      <h2 className={gabung(teks.heading2, b.kosongJudul)}>{judul}</h2>
      <p className={b.kosongIsi}>{isi}</p>
    </section>
  );
}

export type JenisBannerLokal = "info" | "galat" | "sukses" | "peringatan";
const BANNER: Record<JenisBannerLokal, { kelas: string; ikon: IconName }> = {
  info: { kelas: b.bnInfo, ikon: "info" },
  galat: { kelas: b.bnGalat, ikon: "warning-circle" },
  sukses: { kelas: b.bnSukses, ikon: "check-circle" },
  peringatan: { kelas: b.bnPeringatan, ikon: "warning-circle" },
};

/** Banner radius-card pad 12 (Info vote, gagal simpan di laci, peringatan papan). Aksi teks di kanan opsional. */
export function BannerLokal({ jenis, children, aksi, onAksi }: { jenis: JenisBannerLokal; children: ReactNode; aksi?: string; onAksi?: () => void }) {
  const x = BANNER[jenis];
  return (
    <div className={gabung(b.banner, x.kelas)} role={jenis === "galat" ? "alert" : "status"}>
      <Ikon nama={x.ikon} ukuran={24} className={b.bannerIkon} />
      <p className={b.bannerTeks}>{children}</p>
      {aksi ? <button type="button" className={b.bannerAksi} onClick={onAksi}>{aksi}</button> : null}
    </div>
  );
}

/** Centang bulat 24 (110825 Siapa memilih): primary terisi bila dipilih, lingkaran garis bila tidak. */
export function CentangBulat({ label, dipilih, onUbah }: { label: string; dipilih: boolean; onUbah: (v: boolean) => void }) {
  return (
    <label className={b.centang}>
      <input type="checkbox" className={b.centangAsli} checked={dipilih} onChange={(e) => onUbah(e.target.checked)} />
      <span className={gabung(b.centangBulat, dipilih && b.centangAktif)} aria-hidden>{dipilih ? <Ikon nama="check" ukuran={16} /> : null}</span>
      <span className={b.centangTeks}>{label}</span>
    </label>
  );
}

/** Baris saklar (judul 16/600, keterangan 14 text-2, Switch kanan). */
export function BarisSaklar({ judul, keterangan, children }: { judul: string; keterangan: string; children: ReactNode }) {
  return (
    <div className={gayaAdmin.barisSaklar}>
      <div className={gayaAdmin.barisSaklarTeks}>
        <p className={b.saklarJudul}>{judul}</p>
        <p className={b.saklarKet}>{keterangan}</p>
      </div>
      {children}
    </div>
  );
}

/** Tab Modul acara dengan satu tab aktif tetap, untuk sub-halaman (Pengaturan AI di bawah Night Bingo). */
export function TabModulAktif({ aktif }: { aktif: string }) {
  return (
    <nav className={gayaAdmin.tabIsi} aria-label="Bagian">
      {TAB_MODUL_ACARA.map((t) => (
        <Link key={t.pola} href={admin(t.pola)} className={gayaAdmin.tabItem} aria-current={t.pola === aktif ? "page" : undefined}>
          {t.label}
        </Link>
      ))}
    </nav>
  );
}

/**
 * Daftar teks yang bisa disunting di tempat (Alasan tolak cepat 114749, Kriteria 110458): ubah, hapus, tambah.
 * `kanan` = teks kecil sebelum tombol (mis. "0 sampai 100"). `bingkai` = daftar berbingkai.
 */
export function DaftarSunting({ item, onUbah, labelTambah, labelItem, kanan, bingkai, tebal }: {
  item: string[]; onUbah: (item: string[]) => void; labelTambah: string; labelItem: string; kanan?: string; bingkai?: boolean; tebal?: boolean;
}) {
  const [sunting, setSunting] = useState<number | null>(null);
  const [draf, setDraf] = useState("");
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { if (sunting !== null) ref.current?.focus(); }, [sunting]);

  const mulai = (i: number, awal: string) => { setSunting(i); setDraf(awal); };
  const selesai = () => {
    if (sunting === null) return;
    const isi = draf.trim();
    const baru = [...item];
    if (sunting >= item.length) { if (isi) baru.push(isi); }
    else if (isi) baru[sunting] = isi;
    else baru.splice(sunting, 1);
    onUbah(baru);
    setSunting(null);
  };
  const baris = [...item, ...(sunting !== null && sunting >= item.length ? [""] : [])];

  return (
    <div className={b.sunting}>
      <div className={gabung(b.suntingDaftar, bingkai && b.suntingBingkai)}>
        {baris.map((t, i) => (
          <div key={i} className={b.suntingBaris}>
            {sunting === i ? (
              <input
                ref={ref}
                className={b.suntingInput}
                aria-label={labelItem}
                value={draf}
                onChange={(e) => setDraf(e.target.value)}
                onBlur={selesai}
                onKeyDown={(e) => { if (e.key === "Enter") selesai(); if (e.key === "Escape") setSunting(null); }}
              />
            ) : (
              <span className={gabung(b.suntingTeks, tebal && b.suntingTebal)}>{t}</span>
            )}
            {kanan ? <span className={b.suntingKanan}>{kanan}</span> : null}
            <IkonAksi ikon="pencil-simple" label={`Ubah ${t || labelItem}`} onClick={() => mulai(i, t)} />
            <IkonAksi ikon="trash" label={`Hapus ${t || labelItem}`} onClick={() => { setSunting(null); onUbah(item.filter((_, j) => j !== i)); }} />
          </div>
        ))}
      </div>
      <div>
        <Tombol varian="quiet" onClick={() => mulai(item.length, "")}>{labelTambah}</Tombol>
      </div>
    </div>
  );
}

/** Isian teks banyak baris bergaya Input desain (Deskripsi 95803): label 14/600, kotak radius-field pad 12 16. */
export function AreaTeks({ label, nilai, onUbah, placeholder, baris = 2 }: { label: string; nilai: string; onUbah: (v: string) => void; placeholder?: string; baris?: number }) {
  const id = useId();
  return (
    <div className={b.area}>
      <label htmlFor={id} className={b.areaLabel}>{label}</label>
      <textarea id={id} className={b.areaIsi} rows={baris} value={nilai} placeholder={placeholder} onChange={(e) => onUbah(e.target.value)} />
    </div>
  );
}
