"use client";

import Link from "next/link";
import { useState } from "react";
import { LAYAR_NOTIFIKASI, NOTIFIKASI, type JenisNotifikasi, type Notifikasi as ItemNotifikasi } from "../../../data/saya";
import { teks } from "../../../theme/Tema";
import { Ikon, IkonTombol, KeadaanGalat, KeadaanKosong, Skeleton, Tombol, TombolTautan } from "../../../ui";
import type { PropsLayar } from "../../tipe";
import { RUTE, app } from "../../rute";
import { SheetKecil } from "./SheetKecil";
import { RUTE_UNDANGAN } from "../undangan/Undangan";
import s from "./profil.module.css";

/*
 * Notifikasi. Sumber: halaman 16. [40818] Daftar lengkap, [40930] Kosong, [40947] HP mati, [41006] Memuat,
 * [41042] Galat, [41057] Sheet pengumuman. Pengumuman panitia dibuka di sheet; notifikasi lain membawa ke layarnya.
 * Membuka notifikasi menandainya dibaca (hanya di sesi ini, data dummy).
 */

export type KeadaanNotifikasi = "normal" | "kosong" | "hp-mati" | "memuat" | "galat" | "pengumuman";

// Warna lingkaran ikon per jenis, dari spec [40818]: primary-container, warning-container, success-container, surface-2.
const NADA: Record<JenisNotifikasi, "primary" | "kuning" | "hijau" | "netral"> = {
  undangan: "primary", pengumuman: "primary", jadwal: "kuning", kumpul: "kuning", absen: "hijau",
  misi: "netral", tag: "netral", wrapped: "netral", kamar: "netral",
};

const TUJUAN: Record<Exclude<JenisNotifikasi, "pengumuman">, string> = {
  undangan: app(RUTE_UNDANGAN),
  jadwal: app(RUTE.agenda),
  kumpul: app(RUTE.perjalanan),
  misi: app(RUTE.misi),
  tag: app(RUTE.misi),
  absen: app(RUTE.agenda),
  wrapped: app(RUTE.wrapped),
  kamar: app(RUTE.kamar),
};

function Kepala() {
  return (
    <div className={s.kepalaNotif}>
      <IkonTombol ikon="caret-left" label="Kembali ke Saya" href={app(RUTE.saya)} />
      <h1 className={s.judulNotif}>{LAYAR_NOTIFIKASI.judul}</h1>
    </div>
  );
}

function IsiNotif({ n, baru }: { n: ItemNotifikasi; baru: boolean }) {
  return (
    <>
      <span className={s.notifIkon} data-nada={NADA[n.jenis]} aria-hidden><Ikon nama={n.ikon} /></span>
      <span className={s.notifTeks}>
        <span className={s.notifJudulBaris}>
          <span className={teks.title}>{n.judul}</span>
          <span className={`${teks.label} ${s.notifWaktu}`}>{n.waktu}</span>
          {baru ? <span className={s.titik} role="img" aria-label="Belum dibaca" /> : null}
        </span>
        <span className={`${teks.bodyS} ${s.redup}`}>{n.isi}</span>
      </span>
    </>
  );
}

function Daftar({ judul, item, dibaca, onBuka }: { judul: string; item: ItemNotifikasi[]; dibaca: Set<string>; onBuka: (n: ItemNotifikasi) => void }) {
  if (item.length === 0) return null;
  return (
    <section className={s.grup} aria-label={judul}>
      <h2 className={`${teks.kicker} ${s.redup}`}>{judul}</h2>
      <ul className={s.daftar} style={{ listStyle: "none", margin: 0, padding: 0 }}>
        {item.map((n) => {
          const baru = !n.dibaca && !dibaca.has(n.id);
          return (
            <li key={n.id}>
              {n.jenis === "pengumuman" ? (
                <button type="button" className={s.notif} onClick={() => onBuka(n)}><IsiNotif n={n} baru={baru} /></button>
              ) : (
                <Link href={TUJUAN[n.jenis]} className={s.notif} onClick={() => onBuka(n)}><IsiNotif n={n} baru={baru} /></Link>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Notifikasi({ keadaan = "normal" }: { keadaan?: KeadaanNotifikasi }) {
  const [dibaca, setDibaca] = useState<Set<string>>(() => new Set());
  const [sheet, setSheet] = useState<ItemNotifikasi | null>(() => (keadaan === "pengumuman" ? NOTIFIKASI.find((n) => n.jenis === "pengumuman") ?? null : null));

  if (keadaan === "memuat") {
    return (
      <div className={s.halaman}>
        <Kepala />
        <div className={s.skelDaftar} role="status" aria-label="Memuat notifikasi">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className={s.skelBaris}>
              <Skeleton lebar={40} tinggi={40} bulat />
              <div className={s.skelTeks}>
                <Skeleton lebar={160} batang />
                <Skeleton lebar={100} batang />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (keadaan === "galat") {
    return (
      <div className={s.halaman} style={{ minHeight: "100%" }}>
        <Kepala />
        <div className={s.galat}>
          <div className={s.galatKartu}>
            <KeadaanGalat
              judul={LAYAR_NOTIFIKASI.galatJudul}
              isi={LAYAR_NOTIFIKASI.galatIsi}
              aksi={<TombolTautan href={app(RUTE.notifikasi)}>{LAYAR_NOTIFIKASI.galatTombol}</TombolTautan>}
            />
          </div>
        </div>
      </div>
    );
  }

  if (keadaan === "kosong") {
    return (
      <div className={s.halaman}>
        <Kepala />
        <KeadaanKosong ikon="bell" judul={LAYAR_NOTIFIKASI.kosongJudul} isi={LAYAR_NOTIFIKASI.kosongIsi} />
      </div>
    );
  }

  const buka = (n: ItemNotifikasi) => {
    setDibaca((d) => new Set(d).add(n.id));
    if (n.jenis === "pengumuman") setSheet(n);
  };
  // [40947] HP mati hanya menampilkan bagian Belum dibaca.
  const belum = NOTIFIKASI.filter((n) => !n.dibaca);
  const sebelumnya = keadaan === "hp-mati" ? [] : NOTIFIKASI.filter((n) => n.dibaca);

  return (
    <div className={s.halaman}>
      <Kepala />
      {keadaan === "hp-mati" ? (
        <div className={s.hpMati} role="status">
          <span className={s.hpMatiIkon}><Ikon nama="bell-slash" /></span>
          <span className={s.hpMatiTeks}>
            <span className={teks.title}>{LAYAR_NOTIFIKASI.hpMatiJudul}</span>
            <span className={`${teks.bodyS} ${s.redup}`}>{LAYAR_NOTIFIKASI.hpMatiIsi}</span>
          </span>
          <TombolTautan href={app(RUTE.pengaturan)} varian="quiet" kecil className={s.hpMatiAksi}>{LAYAR_NOTIFIKASI.hpMatiTombol}</TombolTautan>
        </div>
      ) : null}
      <Daftar judul={LAYAR_NOTIFIKASI.labelBelumDibaca} item={belum} dibaca={dibaca} onBuka={buka} />
      <Daftar judul={LAYAR_NOTIFIKASI.labelSebelumnya} item={sebelumnya} dibaca={dibaca} onBuka={buka} />

      <SheetKecil
        terbuka={sheet !== null}
        onTutup={() => setSheet(null)}
        judul={LAYAR_NOTIFIKASI.judulSheetPengumuman}
        aksi={<Tombol penuh varian="secondary" onClick={() => setSheet(null)}>Tutup</Tombol>}
      >
        {sheet ? (
          <>
            <p className={`${teks.heading2} ${s.pengumumanJudul}`}>{sheet.judul}</p>
            {sheet.sumber ? <p className={`${teks.bodyS} ${s.redup}`}>{sheet.sumber}</p> : null}
            <p className={teks.bodyM}>{sheet.isi}</p>
          </>
        ) : null}
      </SheetKecil>
    </div>
  );
}

export const NotifikasiLayar = (_: PropsLayar) => <Notifikasi />;
export const NotifikasiKosong = (_: PropsLayar) => <Notifikasi keadaan="kosong" />;
export const NotifikasiHpMati = (_: PropsLayar) => <Notifikasi keadaan="hp-mati" />;
export const NotifikasiMemuat = (_: PropsLayar) => <Notifikasi keadaan="memuat" />;
export const NotifikasiGalat = (_: PropsLayar) => <Notifikasi keadaan="galat" />;
export const NotifikasiPengumuman = (_: PropsLayar) => <Notifikasi keadaan="pengumuman" />;
