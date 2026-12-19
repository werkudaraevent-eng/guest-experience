"use client";

import { useId, type ComponentProps, type ReactNode } from "react";
import { Ikon, type IconName } from "../../../ui/Ikon";
import u from "../../../ui/ui.module.css";
import l from "./lokal.module.css";

/*
 * Komponen kecil untuk layar Misi dan Kelompok yang belum ada di kit: centang bulat (desain 64316, 21189),
 * isian dengan penghitung huruf ("25 dari 100"), kosong kecil dalam kartu (99701, 65183), banner peringatan
 * kuning (65584), foto bukti KV.
 */

const gabung = (...x: (string | false | undefined | null)[]) => x.filter(Boolean).join(" ");

/** Centang bulat 24: lingkaran garis saat mati, lingkaran primary + centang putih saat nyala. Area ketuk 44. */
export function Centang({ nyala, onUbah, label, keterangan, labelTersembunyi, jenis = "checkbox", nama }: { nyala: boolean; onUbah: (nyala: boolean) => void; label: string; keterangan?: ReactNode; labelTersembunyi?: boolean; jenis?: "checkbox" | "radio"; nama?: string }) {
  const id = useId();
  return (
    <label htmlFor={id} className={gabung(l.centang, labelTersembunyi && l.centangSaja)}>
      <input id={id} type={jenis} name={nama} className={l.centangAsli} checked={nyala} onChange={(e) => onUbah(e.target.checked)} aria-label={labelTersembunyi ? label : undefined} />
      <span className={l.centangBulat} aria-hidden>{nyala ? <Ikon nama="check" ukuran={16} /> : null}</span>
      {labelTersembunyi ? null : (
        <span className={l.centangTeks}>
          <span className={l.centangLabel}>{label}</span>
          {keterangan ? <span className={l.centangKet}>{keterangan}</span> : null}
        </span>
      )}
    </label>
  );
}

type PropsIsian = { label: string; galat?: string; bantuan?: string; maks?: number; multibaris?: boolean; ikon?: IconName; value: string; onUbah: (v: string) => void } & Omit<ComponentProps<"input">, "id" | "value" | "onChange">;

/** Isian berlabel bergaya Input kit, dengan penghitung "n dari maks" di pojok kanan bawah dan ikon kiri opsional. */
export function Isian({ label, galat, bantuan, maks, multibaris, ikon, value, onUbah, className, ...rest }: PropsIsian) {
  const id = useId();
  const pesan = galat || bantuan ? `${id}-p` : undefined;
  const umum = { id, value, "aria-invalid": galat ? true : undefined, "aria-describedby": pesan, maxLength: maks } as const;
  return (
    <div className={gabung(u.medan, className)}>
      <label htmlFor={id} className={u.medanLabel}>{label}</label>
      <div className={gabung(l.isianWadah, !!maks && l.isianBerhitung, !!ikon && l.isianBerikon)}>
        {ikon ? <Ikon nama={ikon} ukuran={24} className={l.isianIkon} /> : null}
        {multibaris ? (
          <textarea {...umum} className={gabung(u.medanIsi, l.isianTeks)} rows={2} onChange={(e) => onUbah(e.target.value)} placeholder={rest.placeholder} />
        ) : (
          <input {...umum} {...rest} className={gabung(u.medanIsi, l.isianSatu)} onChange={(e) => onUbah(e.target.value)} />
        )}
        {maks ? <span className={l.hitung} aria-hidden>{value.length} dari {maks}</span> : null}
      </div>
      {galat ? (
        <p id={pesan} className={u.medanGalat}><Ikon nama="warning" ukuran={16} />{galat}</p>
      ) : bantuan ? (
        <p id={pesan} className={u.medanBantu}>{bantuan}</p>
      ) : null}
    </div>
  );
}

/** Kosong kecil dalam kartu: lingkaran krem 64 berikon 32, judul Heading 2, satu kalimat. */
export function KosongKartu({ ikon, judul, isi }: { ikon: IconName; judul: string; isi: string }) {
  return (
    <div className={l.kosong}>
      <span className={l.kosongLingkar} aria-hidden><Ikon nama={ikon} ukuran={32} /></span>
      <h2 className={l.kosongJudul}>{judul}</h2>
      <p className={l.kosongIsi}>{isi}</p>
    </div>
  );
}

/** Banner peringatan kuning (65584): ikon warning-circle, teks 14. */
export function BannerPeringatan({ children, aksi }: { children: ReactNode; aksi?: ReactNode }) {
  return (
    <div className={l.bannerKuning} role="status">
      <Ikon nama="warning-circle" ukuran={24} className={l.bannerKuningIkon} />
      <p className={l.bannerTeks}>{children}</p>
      {aksi}
    </div>
  );
}

/** Banner galat merah muda (22348). */
export function BannerGalat({ children, aksi }: { children: ReactNode; aksi?: ReactNode }) {
  return (
    <div className={l.bannerGalat} role="alert">
      <Ikon nama="warning-circle" ukuran={24} className={l.bannerGalatIkon} />
      <p className={l.bannerTeks}>{children}</p>
      {aksi}
    </div>
  );
}

/** Foto bukti: potongan KV Shaping Tomorrow seperti di desain (64948, 65236). */
export function FotoBukti({ lebar, tinggi, posisi, alt }: { lebar: number; tinggi: number; posisi: string; alt: string }) {
  return <img src="/dev/wam2026-ui/kv-shaping-tomorrow.jpg" width={lebar} height={tinggi} alt={alt} className={l.foto} style={{ objectPosition: posisi }} />;
}
