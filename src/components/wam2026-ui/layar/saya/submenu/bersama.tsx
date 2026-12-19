"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { cariOrang } from "../../../data/orang";
import type { Kontak } from "../../../data/saya";
import { teks } from "../../../theme/Tema";
import { Avatar, Ikon, IkonTombol, Skeleton, type IconName, useToast } from "../../../ui";
import ui from "../../../ui/ui.module.css";
import s from "./submenu.module.css";

/*
 * Bagian bersama submenu Saya (desain 15). Versi lokal karena desain memakai bentuk yang belum ada di fondasi:
 * bilah judul 26 dengan tombol kembali bergaris, sheet berjudul 18 dengan tombol tutup, banner berikon bebas.
 */

/** Bilah atas submenu: tombol kembali 44 bergaris dan judul Montserrat 26. */
export function Bilah({ judul, kembaliKe }: { judul: string; kembaliKe: string }) {
  return (
    <header className={s.bilah}>
      <IkonTombol ikon="caret-left" label="Kembali" href={kembaliKe} />
      <h1 className={s.judulLayar}>{judul}</h1>
    </header>
  );
}

export type NadaBanner = "peringatan" | "galat" | "info";
const KELAS_BANNER: Record<NadaBanner, string> = { peringatan: ui.bannerOffline, galat: ui.bannerGalat, info: ui.bannerInfo };

/** Banner dengan ikon pilihan (Offline wifi-slash, Jam kumpul berubah calendar-blank). */
export function BannerIkon({ nada, ikon, children }: { nada: NadaBanner; ikon: IconName; children: ReactNode }) {
  return (
    <div className={`${ui.banner} ${KELAS_BANNER[nada]}`} role={nada === "galat" ? "alert" : "status"}>
      <Ikon nama={ikon} className={ui.bannerIkon} />
      <div style={{ flex: "1 1 auto", minWidth: 0 }}>{children}</div>
    </div>
  );
}

/** Sheet bawah dengan judul Montserrat 18 dan tombol tutup (frame 35194, 35582, 36301). */
export function SheetTutup({ terbuka, onTutup, judul, children }: { terbuka: boolean; onTutup: () => void; judul: string; children: ReactNode }) {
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
    <div className={ui.scrim} onClick={onTutup}>
      <div ref={ref} className={ui.sheet} role="dialog" aria-modal="true" aria-labelledby={idJudul} tabIndex={-1} onClick={(e) => e.stopPropagation()}>
        <div className={ui.pegangan} aria-hidden><span /></div>
        <div className={ui.sheetKepala} style={{ alignItems: "center" }}>
          <h2 id={idJudul} className={ui.sheetJudulKecil}>{judul}</h2>
          <IkonTombol ikon="x" label="Tutup" onClick={onTutup} />
        </div>
        <div className={s.sheetIsi}>{children}</div>
      </div>
    </div>
  );
}

/** Avatar inisial, nama, dan info satu baris (dipakai di sheet dan kartu kontak). */
export function OrangRingkas({ id, info, ukuran = 44 }: { id: string; info: string; ukuran?: number }) {
  const o = cariOrang(id);
  return (
    <div className={s.sheetOrang}>
      <Avatar inisial={o.inisial} nama={o.panggilan} ukuran={ukuran} />
      <span className={s.orangTeks}>
        <span className={teks.title}>{o.panggilan}</span>
        <span className={`${teks.bodyS} ${s.redup}`}>{info}</span>
      </span>
    </div>
  );
}

const NOMOR_BELUM_ADA_IKON: IconName = "info";

/**
 * Isi sheet kontak: orang, lalu Telepon dan WhatsApp. Bila nomor belum ada, banner info menggantikan tombol.
 * Versi demo tidak menelepon siapa pun; tombol memberi toast.
 */
export function IsiKontak({ kontak, nomorAda, pesanNomorBelumAda }: { kontak: Kontak; nomorAda: boolean; pesanNomorBelumAda: string }) {
  const toast = useToast();
  const nama = cariOrang(kontak.orang).panggilan;
  return (
    <>
      <OrangRingkas id={kontak.orang} info={kontak.peran} />
      {nomorAda ? (
        <>
          {kontak.telepon ? (
            <button type="button" className={s.tombolKontak} onClick={() => toast(`Versi demo tidak menelepon ${nama}.`, "info")}>
              <Ikon nama="phone" />
              <span className={teks.title}>Telepon</span>
              <Ikon nama="caret-right" className={s.panah} />
            </button>
          ) : null}
          {kontak.whatsapp ? (
            <button type="button" className={s.tombolKontak} onClick={() => toast(`Versi demo tidak membuka WhatsApp ${nama}.`, "info")}>
              <Ikon nama="whatsapp-logo" />
              <span className={teks.title}>WhatsApp</span>
              <Ikon nama="caret-right" className={s.panah} />
            </button>
          ) : null}
        </>
      ) : (
        <BannerIkon nada="info" ikon={NOMOR_BELUM_ADA_IKON}>{pesanNomorBelumAda}</BannerIkon>
      )}
    </>
  );
}

/** Keadaan kosong di dalam kartu: lingkaran 72, judul 16, satu kalimat. */
export function KosongKartu({ ikon, judul, isi }: { ikon: IconName; judul: string; isi: string }) {
  return (
    <section className={s.kosongKartu}>
      <span className={s.lingkar72} aria-hidden><Ikon nama={ikon} ukuran={32} /></span>
      <h2 className={s.kosongJudul}>{judul}</h2>
      <p className={`${teks.bodyS} ${s.redup}`}>{isi}</p>
    </section>
  );
}

/** Skeleton kartu besar (batang kecil, blok, batang). */
export function SkelKartu() {
  return (
    <div className={s.kartu} aria-hidden>
      <Skeleton lebar={80} batang />
      <Skeleton lebar={160} tinggi={32} />
      <Skeleton lebar={240} batang />
    </div>
  );
}

/** Skeleton baris: lingkaran 40 dan dua batang. */
export function SkelBaris() {
  return (
    <div className={s.skelBaris} aria-hidden>
      <Skeleton lebar={40} tinggi={40} bulat />
      <span className={s.skelBatang}>
        <Skeleton lebar={160} batang />
        <Skeleton lebar={100} batang />
      </span>
    </div>
  );
}

/** Pembungkus skeleton dengan label untuk pembaca layar. */
export function Memuat({ label, children }: { label: string; children: ReactNode }) {
  return <div className={s.skelDaftar} role="status" aria-label={label}>{children}</div>;
}
