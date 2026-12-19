"use client";

import Link from "next/link";
import { useId, type ComponentProps, type ReactNode } from "react";
import type { BentukLencana, Kelompok, StatusSesi } from "../data/types";
import { Ikon, type IconName } from "./Ikon";
import s from "./ui.module.css";
import { teks } from "../theme/Tema";

const gabung = (...k: (string | false | undefined | null)[]) => k.filter(Boolean).join(" ");

/* ---------- Tombol ---------- */

export type VarianTombol = "primary" | "secondary" | "quiet" | "danger";

type TombolDasar = {
  varian?: VarianTombol;
  penuh?: boolean;
  kecil?: boolean;
  memuat?: boolean;
  ikon?: IconName;
  children: ReactNode;
};

/** Tombol desain (Primary, Secondary, Quiet, Danger). `disabled` memberi gaya Nonaktif tiap varian. */
export function Tombol({ varian = "primary", penuh, kecil, memuat, ikon, children, className, disabled, ...rest }: TombolDasar & Omit<ComponentProps<"button">, "children">) {
  return (
    <button
      type="button"
      className={gabung(s.tombol, s[varian], penuh && s.penuh, kecil && s.kecil, className)}
      disabled={disabled || memuat}
      aria-busy={memuat || undefined}
      {...rest}
    >
      {memuat ? <span className={s.spinner} aria-hidden /> : ikon ? <Ikon nama={ikon} ukuran={20} /> : null}
      {children}
    </button>
  );
}

/** Tombol bergaya sama, tetapi berupa tautan navigasi (tanpa muat ulang). */
export function TombolTautan({ varian = "primary", penuh, kecil, ikon, children, className, ...rest }: Omit<TombolDasar, "memuat"> & Omit<ComponentProps<typeof Link>, "children">) {
  return (
    <Link className={gabung(s.tombol, s[varian], penuh && s.penuh, kecil && s.kecil, className)} {...rest}>
      {ikon ? <Ikon nama={ikon} ukuran={20} /> : null}
      {children}
    </Link>
  );
}

/** Tombol ikon 44 x 44 (lonceng, tutup, aksi top bar). `label` wajib untuk pembaca layar. */
export function IkonTombol({ ikon, label, titik, href, onClick, className }: { ikon: IconName; label: string; titik?: boolean; href?: string; onClick?: () => void; className?: string }) {
  const isi = (
    <>
      <Ikon nama={ikon} />
      {titik ? <span className={s.titikBaru} aria-hidden /> : null}
    </>
  );
  if (href) return <Link href={href} aria-label={label} className={gabung(s.ikonTombol, className)}>{isi}</Link>;
  return <button type="button" aria-label={label} onClick={onClick} className={gabung(s.ikonTombol, className)}>{isi}</button>;
}

/* ---------- Chip ---------- */

export type NadaChip = "netral" | "primary" | "sukses" | "peringatan" | "bahaya";
const KELAS_NADA: Record<NadaChip, string> = { netral: s.chipNetral, primary: s.chipPrimary, sukses: s.chipSukses, peringatan: s.chipPeringatan, bahaya: s.chipBahaya };

/**
 * Chip 32 px. Bila `onClick` ada, chip jadi tombol dengan area ketuk 44 px.
 * `terpilih` dipakai untuk chip filter yang aktif.
 */
export function Chip({ nada = "netral", ikon, terpilih, onClick, children }: { nada?: NadaChip; ikon?: IconName; terpilih?: boolean; onClick?: () => void; children: ReactNode }) {
  const ikonTampil = ikon ?? (nada === "bahaya" ? "warning" : undefined);
  const kelas = gabung(s.chip, terpilih ? s.chipTerpilih : KELAS_NADA[nada]);
  const isi = (
    <>
      {ikonTampil ? <Ikon nama={ikonTampil} ukuran={16} /> : null}
      {children}
    </>
  );
  if (onClick) return <button type="button" className={kelas} aria-pressed={terpilih} onClick={onClick}>{isi}</button>;
  return <span className={kelas}>{isi}</span>;
}

const LABEL_STATUS: Record<Exclude<StatusSesi, "mendatang">, string> = { berlangsung: "Sedang berlangsung", berikutnya: "Berikutnya", selesai: "Selesai" };
const KELAS_STATUS: Record<Exclude<StatusSesi, "mendatang">, string> = { berlangsung: s.statusBerlangsung, berikutnya: s.statusBerikutnya, selesai: s.statusSelesai };

/** Chip status sesi di Agenda (26 px). Status `mendatang` tidak memakai chip. */
export function ChipStatus({ status }: { status: StatusSesi }) {
  if (status === "mendatang") return null;
  return <span className={gabung(s.chipAgenda, KELAS_STATUS[status])}>{LABEL_STATUS[status]}</span>;
}

/** Chip jenis sesi di Agenda (Sesi, Makan, Perjalanan, Game, Jeda, Persiapan) atau info pendek. */
export function ChipJenis({ children }: { children: ReactNode }) {
  return <span className={gabung(s.chipAgenda, s.jenis)}>{children}</span>;
}

/** Lencana angka kecil (Badge), mis. jumlah notifikasi. */
export function Badge({ children, label }: { children: ReactNode; label?: string }) {
  return <span className={s.badge} aria-label={label}>{children}</span>;
}

/* ---------- Switch ---------- */

export function Switch({ nyala, onUbah, label, disabled }: { nyala: boolean; onUbah: (nyala: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={nyala} aria-label={label} disabled={disabled} className={s.switch} onClick={() => onUbah(!nyala)}>
      <span className={s.knop} aria-hidden />
    </button>
  );
}

/* ---------- Input ---------- */

type PropsInput = {
  label: string;
  galat?: string;
  bantuan?: string;
  multibaris?: boolean;
} & Omit<ComponentProps<"input">, "id">;

/** Input berlabel. Fokus: garis primary 2 px. Galat: garis danger 2 px, ikon, dan pesan. */
export function Input({ label, galat, bantuan, multibaris, ...rest }: PropsInput) {
  const id = useId();
  const idPesan = `${id}-pesan`;
  const pesan = galat || bantuan ? idPesan : undefined;
  return (
    <div className={s.medan}>
      <label htmlFor={id} className={s.medanLabel}>{label}</label>
      {multibaris ? (
        <textarea id={id} className={s.medanIsi} aria-invalid={galat ? true : undefined} aria-describedby={pesan} {...(rest as ComponentProps<"textarea">)} />
      ) : (
        <input id={id} className={s.medanIsi} aria-invalid={galat ? true : undefined} aria-describedby={pesan} {...rest} />
      )}
      {galat ? (
        <p id={idPesan} className={s.medanGalat}><Ikon nama="warning" ukuran={16} />{galat}</p>
      ) : bantuan ? (
        <p id={idPesan} className={s.medanBantu}>{bantuan}</p>
      ) : null}
    </div>
  );
}

/* ---------- Tab segmen ---------- */

export function TabSegmen<T extends string>({ pilihan, nilai, onPilih, label }: { pilihan: { nilai: T; label: string }[]; nilai: T; onPilih: (nilai: T) => void; label: string }) {
  return (
    <div role="tablist" aria-label={label} className={gabung(s.segmen, pilihan.length >= 3 && s.segmenTiga)}>
      {pilihan.map((p) => (
        <button key={p.nilai} type="button" role="tab" aria-selected={p.nilai === nilai} className={s.segmenItem} onClick={() => onPilih(p.nilai)}>
          {p.label}
        </button>
      ))}
    </div>
  );
}

/* ---------- Lencana kelompok dan avatar ---------- */

const KELAS_BENTUK: Record<BentukLencana, string> = { bulat: s.bulat, kotak: s.kotak, lengkung: s.lengkung };

/** Lencana kelompok 40 px: nomor putih di atas warna kelompok, bentuk per kelompok seperti desain. */
export function LencanaKelompok({ kelompok, ukuran = 40 }: { kelompok: Pick<Kelompok, "nomor" | "nama" | "warnaHex" | "bentuk">; ukuran?: number }) {
  return (
    <span
      className={gabung(s.lencana, KELAS_BENTUK[kelompok.bentuk])}
      style={{ background: kelompok.warnaHex, width: ukuran, height: ukuran }}
      role="img"
      aria-label={`Kelompok ${kelompok.nomor} ${kelompok.nama}`}
    >
      {kelompok.nomor}
    </span>
  );
}

/** Avatar inisial 44 px. `foto` opsional (URL di /dev/wam2026-ui). */
export function Avatar({ inisial, nama, foto, ukuran = 44, className }: { inisial: string; nama: string; foto?: string; ukuran?: number; className?: string }) {
  return (
    <span className={gabung(s.avatar, className)} style={{ width: ukuran, height: ukuran, fontSize: Math.round(ukuran * 0.41) }} role="img" aria-label={nama}>
      {foto ? <img src={foto} alt="" width={ukuran} height={ukuran} /> : inisial}
    </span>
  );
}

/* ---------- Progress ---------- */

export function Progres({ nilai, label, tinggi = 8 }: { nilai: number; label: string; tinggi?: number }) {
  const persen = Math.round(Math.max(0, Math.min(1, nilai)) * 100);
  return (
    <div className={s.progres} style={{ height: tinggi }} role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={persen}>
      <div className={s.progresIsi} style={{ width: `${persen}%` }} />
    </div>
  );
}

/* ---------- Kartu dan baris daftar ---------- */

type PropsKartu = { eyebrow?: string; judul?: string; isi?: ReactNode; polos?: boolean; href?: string; children?: ReactNode; className?: string };

/** Kartu: eyebrow Kicker, judul Heading 1, isi Body S. `polos` = surface putih (kartu Beranda). */
export function Kartu({ eyebrow, judul, isi, polos, href, children, className }: PropsKartu) {
  const kelas = gabung(s.kartu, polos && s.kartuPolos, className);
  const konten = (
    <>
      {eyebrow ? <p className={gabung(teks.kicker, s.eyebrow)}>{eyebrow}</p> : null}
      {judul ? <h2 className={teks.heading1}>{judul}</h2> : null}
      {isi ? <div className={gabung(teks.bodyS, s.barisInfo)}>{isi}</div> : null}
      {children}
    </>
  );
  if (href) return <Link href={href} className={kelas}>{konten}</Link>;
  return <section className={kelas}>{konten}</section>;
}

/** Baris daftar: ikon 24, judul Title, info Body S, panah kanan. */
export function BarisDaftar({ ikon, judul, info, href, onClick, kanan, tanpaPanah }: { ikon?: IconName; judul: ReactNode; info?: ReactNode; href?: string; onClick?: () => void; kanan?: ReactNode; tanpaPanah?: boolean }) {
  const isi = (
    <>
      {ikon ? <Ikon nama={ikon} /> : null}
      <span className={s.barisTeks}>
        <span className={teks.title}>{judul}</span>
        {info ? <span className={gabung(teks.bodyS, s.barisInfo)}>{info}</span> : null}
      </span>
      {kanan}
      {(href || onClick) && !tanpaPanah ? <Ikon nama="caret-right" ukuran={20} className={s.barisPanah} /> : null}
    </>
  );
  if (href) return <Link href={href} className={s.baris}>{isi}</Link>;
  if (onClick) return <button type="button" onClick={onClick} className={s.baris}>{isi}</button>;
  return <div className={s.baris}>{isi}</div>;
}

/* ---------- Banner ---------- */

export type JenisBanner = "offline" | "galat" | "info" | "kunci";
const BANNER: Record<JenisBanner, { kelas: string; ikon: IconName }> = {
  offline: { kelas: s.bannerOffline, ikon: "wifi-slash" },
  galat: { kelas: s.bannerGalat, ikon: "warning-circle" },
  info: { kelas: s.bannerInfo, ikon: "info" },
  kunci: { kelas: s.bannerKunci, ikon: "lock-simple" },
};

export function Banner({ jenis, children }: { jenis: JenisBanner; children: ReactNode }) {
  const b = BANNER[jenis];
  return (
    <div className={gabung(s.banner, b.kelas)} role={jenis === "galat" ? "alert" : "status"}>
      <Ikon nama={b.ikon} className={s.bannerIkon} />
      <div>{children}</div>
    </div>
  );
}

/* ---------- Empty state dan galat ---------- */

/**
 * Empty state berikon: ikon garis di lingkaran krem 140, judul, satu kalimat, tombol opsional.
 * `ukuranIkon` bawaan 56; beberapa frame memakai 64.
 */
export function KeadaanKosong({ ikon, judul, isi, aksi, ukuranIkon = 56 }: { ikon: IconName; judul: string; isi: string; aksi?: ReactNode; ukuranIkon?: number }) {
  return (
    <div className={s.kosong}>
      <div className={s.kosongLingkar} aria-hidden><Ikon nama={ikon} ukuran={ukuranIkon} /></div>
      <h2 className={s.kosongJudul}>{judul}</h2>
      <p className={s.kosongIsi}>{isi}</p>
      {aksi ? <div className={s.kosongAksi}>{aksi}</div> : null}
    </div>
  );
}

/** Keadaan galat: lingkaran 72 danger-container, judul Heading 1, kalimat Body S, tombol. */
export function KeadaanGalat({ judul, isi, aksi }: { judul: string; isi: string; aksi?: ReactNode }) {
  return (
    <div className={s.kosong} role="alert">
      <div className={s.galatLingkar} aria-hidden><Ikon nama="warning-circle" ukuran={32} /></div>
      <h2 className={teks.heading1}>{judul}</h2>
      <p className={gabung(teks.bodyS, s.barisInfo)}>{isi}</p>
      {aksi}
    </div>
  );
}

/* ---------- Skeleton ---------- */

/** Blok skeleton. `batang` = garis teks (pill), `lembut` = surface-2 (hero, foto). */
export function Skeleton({ lebar = "100%", tinggi = 12, batang, lembut, bulat }: { lebar?: number | string; tinggi?: number; batang?: boolean; lembut?: boolean; bulat?: boolean }) {
  return <div aria-hidden className={gabung(s.skeleton, batang && s.skeletonBatang, lembut && s.skeletonLembut)} style={{ width: lebar, height: tinggi, borderRadius: bulat ? "50%" : undefined }} />;
}

/** Skeleton satu kartu (eyebrow, judul, dua baris). Dipakai per bagian, bukan satu layar penuh. */
export function SkeletonKartu({ label = "Memuat" }: { label?: string }) {
  return (
    <div className={s.skeletonKartu} role="status" aria-label={label}>
      <Skeleton lebar="40%" batang />
      <Skeleton lebar="70%" tinggi={20} batang />
      <Skeleton lebar="100%" batang />
      <Skeleton lebar="60%" batang />
    </div>
  );
}
