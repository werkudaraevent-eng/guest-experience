"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { EVENT } from "../../data/agenda";
import { RANI_ANGKA } from "../../data/rani";
import { cariKelompok } from "../../data/orang";
import { labelHari, progresSesi, rentangJam, sapaan, sorotanBeranda } from "../../data/keadaan";
import type { Sesi } from "../../data/types";
import { useDemo } from "../../shell/Demo";
import { teks } from "../../theme/Tema";
import { HeaderLabel, Ikon, IkonTombol, Progres } from "../../ui";
import { RUTE, app } from "../rute";
import s from "./beranda.module.css";

/*
 * CONTOH PEMAKAIAN FONDASI untuk agen layar: Beranda peserta, keadaan Sedang berlangsung.
 * Sumber: frame 613 "Beranda / Sedang berlangsung" (halaman 06). Agen peserta-inti melanjutkan
 * keadaan lain (833 Kosong, 732 Hari ini selesai, H-minus di halaman 07) di berkas ini.
 *
 * Pola: data hanya dari ../../data, keadaan dari useDemo() + fungsi di data/keadaan.ts,
 * komponen dari ../../ui, gaya teks dari teks.*, tautan lewat app(RUTE.x).
 */

const FOTO_MOMEN = [1, 2, 3, 4].map((n) => `/dev/wam2026-ui/foto-beranda-${n}.jpg`);

function KartuSesi({ sesi, label, utama, progres }: { sesi: Sesi; label: string; utama?: boolean; progres?: number }) {
  if (utama) {
    return (
      <Link href={app(RUTE.sesi(sesi.id))} className={s.kartuSesi} data-utama="true" aria-label={`${label}: ${sesi.judul}`}>
        <img className={s.kv} src="/dev/wam2026-ui/kv-shaping-tomorrow.jpg" alt="" width={358} height={220} fetchPriority="high" />
        <span className={s.scrim} aria-hidden />
        <span className={s.lapis}>
          <span className={teks.kicker}>{label}</span>
          <span className={teks.displayM}>{sesi.judul}</span>
          <span className={teks.titleS}>{sesi.tempat} · {rentangJam(sesi)}</span>
          {progres !== undefined ? (
            <span className={s.jalur} role="progressbar" aria-label="Kemajuan sesi" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progres * 100)}>
              <span style={{ width: `${Math.round(progres * 100)}%` }} />
            </span>
          ) : null}
        </span>
      </Link>
    );
  }
  return (
    <Link href={app(RUTE.sesi(sesi.id))} className={s.kartuSesi}>
      <span className={`${teks.kicker} ${s.redup}`}>{label}  ·  {sesi.mulai}</span>
      <span className={teks.heading1}>{sesi.judul}</span>
      <span className={`${teks.bodyS} ${s.redup}`}>{sesi.tempat}</span>
    </Link>
  );
}

export function BerandaPeserta() {
  const { keadaan } = useDemo();
  const { sebelum, sekarang, nanti } = sorotanBeranda(keadaan);
  const kelompok = cariKelompok("paralayang");
  const karbon = RANI_ANGKA.jejakKarbon;
  const kartu = [sebelum && { sesi: sebelum, label: "SELESAI" }, sekarang && { sesi: sekarang, label: "SEDANG BERLANGSUNG", utama: true }, nanti && { sesi: nanti, label: "AKAN DATANG" }].filter(
    (k): k is { sesi: Sesi; label: string; utama?: boolean } => Boolean(k),
  );
  const awal = Math.max(0, kartu.findIndex((k) => k.utama));
  const [aktif, setAktif] = useState(awal);
  const ref = useRef<HTMLDivElement>(null);

  // Mulai dari kartu Sedang berlangsung; kartu Selesai di kiri, Akan datang di kanan (frame 613).
  useEffect(() => {
    const el = ref.current;
    const target = el?.children[awal] as HTMLElement | undefined;
    if (el && target) el.scrollLeft = target.offsetLeft - el.offsetLeft - 16;
    setAktif(awal);
  }, [awal, keadaan]);

  const geser = () => {
    const el = ref.current;
    if (!el) return;
    setAktif(Math.round(el.scrollLeft / (el.clientWidth - 16)));
  };

  return (
    <>
      <HeaderLabel>{EVENT.headerLabel}</HeaderLabel>
      <section className={s.sapaan}>
        <div className={s.sapaanTeks}>
          <p className={`${teks.kicker} ${s.redup}`}>{sapaan(keadaan)}</p>
          <h1 className={teks.displayXl}>Rani</h1>
          <p className={teks.titleS}>{labelHari(keadaan)}</p>
        </div>
        <div className={s.kanan}>
          <IkonTombol ikon="bell" label="Notifikasi" href={app(RUTE.notifikasi)} />
          <div className={s.titik} aria-hidden>
            {kartu.map((k, i) => <span key={k.sesi.id} data-aktif={i === aktif} />)}
          </div>
        </div>
      </section>
      <div className={s.garis} aria-hidden />

      <div ref={ref} className={s.carousel} aria-label="Sesi hari ini" onScroll={geser}>
        {kartu.map((k) => (
          <KartuSesi key={k.sesi.id} sesi={k.sesi} label={k.label} utama={k.utama} progres={k.utama ? progresSesi(k.sesi, keadaan) : undefined} />
        ))}
      </div>

      <div className={s.konten}>
        <section className={s.kartu} aria-label="Misi kelompok">
          <div className={s.barisJudul}>
            <p className={`${teks.kicker} ${s.redup}`}>MISI  ·  {kelompok?.nama.toUpperCase()}</p>
            <Link href={app(RUTE.misi)} className={`${teks.titleS} ${s.tautan}`}>Lihat misi</Link>
          </div>
          <div className={s.angka}>
            <span className={`${teks.numeralL} ${s.angkaPrimary}`}>{RANI_ANGKA.poinKelompok}</span>
            <span className={`${teks.mont12ls8} ${s.redup} ${s.satuan}`}>POIN KELOMPOK</span>
          </div>
          <Progres nilai={RANI_ANGKA.misiKelompokSelesai / RANI_ANGKA.misiKelompokTotal} label="Misi kelompok selesai" />
          <p className={`${teks.bodyS} ${s.redup}`}>
            {RANI_ANGKA.misiKelompokSelesai} dari {RANI_ANGKA.misiKelompokTotal} selesai  ·  misi mandirimu {RANI_ANGKA.poinMisiMandiri}
          </p>
        </section>

        <Link href={app(RUTE.jejakKarbon)} className={s.kartu}>
          <span className={`${teks.kicker} ${s.redup}`}>JEJAK KARBON</span>
          <span className={s.angkaKecil}>
            <span className={teks.numeralM}>{karbon.totalKg}</span>
            <span className={`${teks.titleS} ${s.redup}`}>{karbon.satuan}</span>
          </span>
          <span className={`${teks.bodyS} ${s.redup}`}>{karbon.rincian.map((r) => `${r.bagian} ${r.persen}%`).join(", ")}</span>
        </Link>

        <section className={s.kartu} aria-label="Momen">
          <p className={`${teks.kicker} ${s.redup}`}>MOMEN</p>
          <div className={s.foto}>
            {FOTO_MOMEN.map((src) => (
              <img key={src} src={src} alt="" width={75} height={76} loading="lazy" />
            ))}
          </div>
          <Link href={app(RUTE.momen)} className={`${teks.titleS} ${s.ajakan}`}>
            Lihat semua momen hari ini
            <Ikon nama="caret-right" ukuran={20} />
          </Link>
        </section>
      </div>
    </>
  );
}
