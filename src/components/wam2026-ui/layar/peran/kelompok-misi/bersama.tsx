"use client";

import Link from "next/link";
import { useEffect, type ReactNode } from "react";
import { KELOMPOK, isPimpinan } from "../../../data/orang";
import type { IdKelompok, Kelompok, Orang } from "../../../data/types";
import { EVENT } from "../../../data/agenda";
import { teks } from "../../../theme/Tema";
import { Chip, Ikon, IkonTombol, LencanaKelompok, Sheet } from "../../../ui";
import { UKURAN_MAKS, UKURAN_MIN, namaTampil } from "./data-lokal";
import { tutupToast, useToko } from "./toko";
import s from "./km.module.css";

/** Kelompok dengan nama terbaru dari toko (bisa diganti panitia). */
export function useKelompok(id: IdKelompok): Kelompok {
  const toko = useToko();
  const k = KELOMPOK.find((x) => x.id === id) ?? KELOMPOK[0];
  return { ...k, nama: toko.nama[k.id] };
}

export const dalamBatas = (n: number) => n >= UKURAN_MIN && n <= UKURAN_MAKS;

/** Chip ukuran kelompok: hijau bila 9 sampai 11, kuning bila di luar. */
export function ChipUkuran({ children, aman = true }: { children: ReactNode; aman?: boolean }) {
  return <Chip nada={aman ? "sukses" : "peringatan"}>{children}</Chip>;
}

/** Kepala menu panitia: SHAPING TOMORROW, PANITIA, garis (19780, 23854). */
export function KepalaPanitia() {
  return (
    <header className={s.kepala}>
      <div className={s.kepalaLabel}><span className={teks.kicker}>{EVENT.headerLabel}</span></div>
      <div className={s.kepalaBilah}><h1 className={s.kepalaJudul}>Panitia</h1></div>
      <div className={s.kepalaGaris} aria-hidden />
    </header>
  );
}

/** Baris anggota: avatar inisial, nama, chip jabatan pimpinan, departemen, aksi kanan. */
export function BarisOrang({ orang, kanan, bawah }: { orang: Orang; kanan?: ReactNode; bawah?: ReactNode }) {
  return (
    <div className={s.anggota}>
      <AvatarInisial orang={orang} />
      <span className={s.teks}>
        <span className={s.namaPeran}>
          <span className={teks.title}>{namaTampil(orang)}</span>
          {isPimpinan(orang) ? <Chip>{orang.jabatan}</Chip> : null}
        </span>
        <span className={`${teks.bodyS} ${s.redup}`}>{orang.departemen}</span>
        {bawah}
      </span>
      {kanan}
    </div>
  );
}

export function AvatarInisial({ orang, kecil }: { orang: Orang; kecil?: boolean }) {
  return <span aria-hidden className={kecil ? `${s.inisial} ${s.inisialKecil}` : s.inisial}>{orang.inisial}</span>;
}

/** Tanda radio: lingkaran kosong atau terisi dengan centang. */
export function TandaRadio() {
  return (
    <span className={s.radio} aria-hidden>
      <Ikon nama="check" ukuran={16} />
    </span>
  );
}

/** Baris kelompok tautan: lencana, nama, info, chip ukuran, panah (19827). */
export function TautanKelompok({ kelompok, info, chip, href }: { kelompok: Kelompok; info: string; chip: ReactNode; href: string }) {
  return (
    <Link href={href} className={s.barisKelompok}>
      <LencanaKelompok kelompok={kelompok} />
      <span className={s.teks}>
        <span className={teks.title}>{kelompok.nama}</span>
        <span className={`${teks.bodyS} ${s.redup}`}>{info}</span>
      </span>
      {chip}
      <Ikon nama="caret-right" className={s.panah} />
    </Link>
  );
}

/** Sheet berjudul 18 dengan tombol tutup di kanan atas (20106, 20705, 24073). */
export function SheetTutup({ terbuka, onTutup, judul, children, aksi }: { terbuka: boolean; onTutup: () => void; judul: string; children: ReactNode; aksi?: ReactNode }) {
  return (
    <Sheet terbuka={terbuka} onTutup={onTutup} judul={judul} varian="konfirmasi" aksi={aksi}>
      <IkonTombol ikon="x" label="Tutup" onClick={onTutup} className={s.tutupSheet} />
      {children}
    </Sheet>
  );
}

/** Toast dengan tombol Batalkan, dari toko (20592, 24159). Hilang sendiri sesudah 6 detik. */
export function ToastBatalkan() {
  const { toast } = useToko();
  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => tutupToast(toast.id), 6000);
    return () => window.clearTimeout(t);
  }, [toast]);
  if (!toast) return null;
  return (
    <div className={s.toast} role="status" aria-live="polite">
      <Ikon nama="check-circle" />
      <span>{toast.pesan}</span>
      {toast.batal ? (
        <button
          type="button"
          className={s.batalkan}
          onClick={() => {
            toast.batal?.();
            tutupToast(toast.id);
          }}
        >
          Batalkan
        </button>
      ) : null}
    </div>
  );
}
