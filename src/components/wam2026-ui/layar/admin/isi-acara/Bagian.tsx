"use client";

import { useEffect, useId, useRef, type ComponentProps, type ReactNode } from "react";
import { teks } from "../../../theme/Tema";
import { Ikon, IkonTombol, Switch, type IconName } from "../../../ui";
import { gayaAdmin as k } from "../bersama/Kerangka";
import s from "./isi-acara.module.css";

/*
 * Komponen kecil yang dipakai layar isi-acara saja (desain 34). Kit admin bersama tidak punya: banner berhasil
 * dengan Tutup, isian dengan penghitung atau satuan di dalam kotak, laci selebar desain (640, 760), kartu kosong 64.
 */

export const gabung = (...x: (string | false | undefined | null)[]) => x.filter(Boolean).join(" ");

/* ---------- Pemberitahuan (banner atas halaman) ---------- */

type JenisPemberitahuan = "sukses" | "galat" | "peringatan";
const IKON_PEMBERITAHUAN: Record<JenisPemberitahuan, IconName> = { sukses: "check-circle", galat: "warning-circle", peringatan: "warning-circle" };

/** Banner 48 radius-card (59805 berhasil, 59951 BOD ditolak, 60071 acara belum ada). `onTutup` menampilkan tombol Tutup. */
export function Pemberitahuan({ jenis, children, onTutup }: { jenis: JenisPemberitahuan; children: ReactNode; onTutup?: () => void }) {
  return (
    <div className={gabung(s.pemberitahuan, s[`pb_${jenis}`])} role={jenis === "galat" ? "alert" : "status"}>
      <Ikon nama={IKON_PEMBERITAHUAN[jenis]} ukuran={24} className={s.pbIkon} />
      <p className={gabung(teks.bodyS, s.pbTeks)}>{children}</p>
      {onTutup ? <button type="button" className={s.pbTutup} onClick={onTutup}>Tutup</button> : null}
    </div>
  );
}

/* ---------- Isian dengan penghitung, satuan, atau ikon di dalam kotak ---------- */

type PropsIsian = {
  label: string;
  nilai: string;
  onUbah: (v: string) => void;
  /** Batas huruf: penghitung "n dari batas" tampil di pojok kanan bawah kotak. */
  batas?: number;
  /** Satuan di kanan kotak (km, kWh, menit). */
  akhiran?: string;
  /** Ikon di kiri kotak (calendar-blank, clock, map-pin). */
  ikonAwal?: IconName;
  galat?: string;
  bantuan?: string;
  multibaris?: boolean;
  labelTersembunyi?: boolean;
} & Omit<ComponentProps<"input">, "id" | "value" | "onChange">;

const ribuan = (n: number) => n.toLocaleString("id-ID");

export function Isian({ label, nilai, onUbah, batas, akhiran, ikonAwal, galat, bantuan, multibaris, labelTersembunyi, className, ...rest }: PropsIsian) {
  const id = useId();
  const idPesan = `${id}-pesan`;
  const pesan = galat || bantuan ? idPesan : undefined;
  const umum = {
    id,
    value: nilai,
    "aria-invalid": galat ? true : undefined,
    "aria-describedby": pesan,
    maxLength: batas,
    className: s.isianKendali,
  } as const;
  return (
    <div className={gabung(k.medan, className)}>
      <label htmlFor={id} className={gabung(k.medanLabel, labelTersembunyi && s.tersembunyi)}>{label}</label>
      <div className={gabung(s.isianKotak, galat && s.isianGalat, batas !== undefined && s.isianHitung, multibaris && s.isianMulti)}>
        {ikonAwal ? <Ikon nama={ikonAwal} ukuran={20} className={s.isianIkon} /> : null}
        {multibaris ? (
          <textarea {...umum} rows={3} onChange={(e) => onUbah(e.target.value)} placeholder={rest.placeholder} />
        ) : (
          <input {...umum} {...rest} onChange={(e) => onUbah(e.target.value)} />
        )}
        {akhiran ? <span className={s.isianAkhiran}>{akhiran}</span> : null}
        {batas ? <span className={s.isianPenghitung} aria-hidden>{ribuan(nilai.length)} dari {ribuan(batas)}</span> : null}
      </div>
      {galat ? (
        <p id={idPesan} className={s.isianPesanGalat}><Ikon nama="warning" ukuran={16} />{galat}</p>
      ) : bantuan ? (
        <p id={idPesan} className={k.medanBantu}>{bantuan}</p>
      ) : null}
    </div>
  );
}

/* ---------- Baris saklar ---------- */

export function BarisSaklar({ judul, keterangan, nyala, onUbah, disabled }: { judul: string; keterangan?: ReactNode; nyala: boolean; onUbah: (v: boolean) => void; disabled?: boolean }) {
  return (
    <div className={k.barisSaklar}>
      <div className={k.barisSaklarTeks}>
        <span className={teks.title}>{judul}</span>
        {keterangan ? <span className={gabung(teks.bodyS, k.redup)}>{keterangan}</span> : null}
      </div>
      <Switch nyala={nyala} onUbah={onUbah} label={judul} disabled={disabled} />
    </div>
  );
}

/* ---------- Laci dengan lebar desain ---------- */

/**
 * Laci kanan seperti Laci kit, dengan lebar sendiri: 520 (Ubah panduan 63339), 560 (bawaan), 640 (Kursi 62956),
 * 760 (Impor 61090), 480 (Geser jam 61414). Escape dan tirai menutup; fokus kembali ke pemicu.
 */
export function LaciLebar({ terbuka, onTutup, judul, keterangan, children, kaki, lebar = 560 }: { terbuka: boolean; onTutup: () => void; judul: string; keterangan?: ReactNode; children?: ReactNode; kaki?: ReactNode; lebar?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const idJudul = useId();
  const tutupRef = useRef(onTutup);
  useEffect(() => { tutupRef.current = onTutup; });
  useEffect(() => {
    if (!terbuka) return;
    const pemicu = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const tekan = (e: KeyboardEvent) => { if (e.key === "Escape") tutupRef.current(); };
    document.addEventListener("keydown", tekan);
    return () => { document.removeEventListener("keydown", tekan); pemicu?.focus?.(); };
  }, [terbuka]);
  if (!terbuka) return null;
  return (
    <>
      <div className={k.tirai} onClick={onTutup} aria-hidden />
      <div ref={ref} className={k.laci} style={{ width: `min(${lebar}px, 100vw)` }} role="dialog" aria-modal="true" aria-labelledby={idJudul} tabIndex={-1}>
        <div className={k.laciKepala}>
          <div className={k.kepalaTeks}>
            <h2 id={idJudul} className={teks.heading2}>{judul}</h2>
            {keterangan ? <p className={gabung(teks.bodyS, k.redup)}>{keterangan}</p> : null}
          </div>
          <IkonTombol ikon="x" label="Tutup" onClick={onTutup} />
        </div>
        <div className={k.laciIsi}>{children}</div>
        {kaki ? <div className={k.laciKaki}>{kaki}</div> : null}
      </div>
    </>
  );
}

/* ---------- Kartu kosong ---------- */

/** Isi kartu kosong: lingkaran krem 64 dengan ikon konteks, judul Heading 2, isi Body M text-2, aksi (60071, 62406, 63515). */
export function KosongKartu({ ikon, judul, isi, aksi }: { ikon: IconName; judul: string; isi: string; aksi?: ReactNode }) {
  return (
    <div className={s.kosong}>
      <span className={s.kosongLingkar}><Ikon nama={ikon} ukuran={28} /></span>
      <h2 className={teks.heading2}>{judul}</h2>
      <p className={gabung(teks.bodyM, k.redup)}>{isi}</p>
      {aksi ? <div className={s.kosongAksi}>{aksi}</div> : null}
    </div>
  );
}

/** Label bagian formulir (SESI, TEMPAT) memakai kelas kit. */
export function LabelBagian({ children }: { children: ReactNode }) {
  return <p className={k.labelBagian}>{children}</p>;
}
