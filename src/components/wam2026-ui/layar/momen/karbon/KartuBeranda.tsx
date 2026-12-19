"use client";

import Link from "next/link";
import { Banner, Ikon, SkeletonKartu } from "../../../ui";
import { teks } from "../../../theme/Tema";
import { KARBON_RANI, KARTU_BERANDA, TEKS_KEADAAN_KARBON } from "../../../data/karbon";
import type { PropsLayar } from "../../tipe";
import { Cincin, RUTE_KARBON, gabung } from "./bagian";
import { TEKS_KARTU_BERANDA } from "./teks-karbon";
import s from "./karbon.module.css";

/*
 * Kartu Jejak karbon di Beranda (desain halaman 14): [45778] menunggu panitia, [45892] sudah terisi,
 * [45964] memuat, [45995] offline. Dibangun di sini sebagai usulan untuk area peserta-inti;
 * pratinjau memuat sapaan Beranda supaya kartu terlihat di tempatnya.
 */

export type KeadaanKartuKarbon = "terisi" | "menunggu" | "memuat" | "offline";

const PENANDA = ["w-perjalanan", "w-kamar", "w-makan", "w-perangkat"] as const;

function Kepala() {
  return (
    <div className={s.kepalaKartu}>
      <span className={s.lencana} aria-hidden><Ikon nama="leaf" /></span>
      <h2 className={teks.title}>{TEKS_KARTU_BERANDA.judul}</h2>
      <Link href={RUTE_KARBON.utama} className={gabung(teks.titleS, s.tautanRincian)} aria-label="Rincian Jejak karbon">
        {TEKS_KARTU_BERANDA.rincian}
        <Ikon nama="caret-right" className={s.panah} />
      </Link>
    </div>
  );
}

function KartuTerisi() {
  return (
    <section className={s.kartuBeranda} aria-label={TEKS_KARTU_BERANDA.judul}>
      <Kepala />
      <div className={s.angkaBeranda}>
        <div>
          <div className={s.nilai}>
            <span className={teks.numeralL}>{KARBON_RANI.totalKg}</span>
            <span className={gabung(teks.bodyS, s.satuan)}>{KARBON_RANI.satuan}</span>
          </div>
          <span className={gabung(teks.bodyS, s.redup)}>{KARBON_RANI.kartuKeterangan}</span>
        </div>
        <Cincin ukuran={96} tebal={12} persen={{ kamar: 73, perjalanan: 9, makan: 18 }} label={KARBON_RANI.ringkasBeranda} />
      </div>
      <div className={s.bagianBeranda}>
        {KARTU_BERANDA.map((b, i) => (
          <div key={b.label}>
            <span className={gabung(teks.bodyS, s.namaBagian)}>
              <span className={gabung(s.penanda, s[PENANDA[i]])} aria-hidden />
              {b.label}
            </span>
            <span className={teks.title}>{b.teksKg}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

export function KartuJejakKarbonBeranda({ keadaan }: { keadaan: KeadaanKartuKarbon }) {
  if (keadaan === "memuat") return <SkeletonKartu label="Memuat Jejak karbon" />;
  if (keadaan === "menunggu") {
    return (
      <section className={s.kartuBeranda} aria-label={TEKS_KARTU_BERANDA.judul}>
        <Kepala />
        <div className={s.menunggu}>
          <Cincin ukuran={72} tebal={9} />
          <p className={teks.bodyM}>{TEKS_KEADAAN_KARBON.menungguKartu}</p>
        </div>
      </section>
    );
  }
  if (keadaan === "offline") {
    return (
      <>
        <Banner jenis="offline">{TEKS_KEADAAN_KARBON.offline}</Banner>
        <KartuTerisi />
      </>
    );
  }
  return <KartuTerisi />;
}

const SAH: KeadaanKartuKarbon[] = ["terisi", "menunggu", "memuat", "offline"];

/** Pratinjau `momen/jejak-karbon/kartu-beranda/:keadaan` dengan sapaan Beranda. */
export function PratinjauKartuBeranda({ param }: PropsLayar) {
  const keadaan = SAH.includes(param.keadaan as KeadaanKartuKarbon) ? (param.keadaan as KeadaanKartuKarbon) : "terisi";
  return (
    <div className={s.halaman}>
      <div className={s.sapaan}>
        <span className={s.salam}>Selamat pagi</span>
        <span className={s.nama}>Rani</span>
        <span className={gabung(teks.bodyS, s.redup)}>Hari 2/4 · Kota Batu</span>
      </div>
      <KartuJejakKarbonBeranda keadaan={keadaan} />
    </div>
  );
}
