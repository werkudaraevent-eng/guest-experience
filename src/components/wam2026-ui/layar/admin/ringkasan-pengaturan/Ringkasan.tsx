"use client";

import Link from "next/link";
import { RINGKASAN_ADMIN } from "../../../data/peran";
import { teks } from "../../../theme/Tema";
import { Ikon } from "../../../ui/Ikon";
import type { PropsLayar } from "../../tipe";
import { admin } from "../../rute";
import { HalamanKelola, KartuAdmin, useKeadaanDemo } from "../bersama/Kerangka";
import { BAGIAN_RINGKASAN, RINGKASAN_BELUM_ADA, type BagianRingkasan } from "./data-lokal";
import { KartuAngka, Pemberitahuan, gayaLokal as l } from "./Lokal";
import r from "./ringkasan.module.css";

/**
 * Admin · Ringkasan (57349). `?keadaan=belum-ada-acara` membuka 57548: peringatan migrasi, angka nol.
 * Kartu Semua bagian menaut ke layar tiap bagian.
 */
export function Ringkasan(_: PropsLayar) {
  const keadaan = useKeadaanDemo();
  const belum = keadaan === "belum-ada-acara";
  const angka = belum ? RINGKASAN_BELUM_ADA.angka : RINGKASAN_ADMIN.angka;
  return (
    <HalamanKelola remah={["WAM", "Ikhtisar", "Ringkasan"]} judul="Ringkasan" keterangan={belum ? RINGKASAN_BELUM_ADA.keterangan : RINGKASAN_ADMIN.acara}>
      {belum ? (
        <Pemberitahuan jenis="peringatan">{RINGKASAN_BELUM_ADA.peringatan}</Pemberitahuan>
      ) : (
        <Pemberitahuan jenis="info">{RINGKASAN_ADMIN.peringatan}</Pemberitahuan>
      )}
      <div className={l.barisAngka}>
        {angka.map((a) => <KartuAngka key={a.label} label={a.label} nilai={a.nilai} keterangan={a.keterangan} />)}
      </div>
      <KartuAdmin className={r.semua} aria-labelledby="judul-semua-bagian">
        <h2 id="judul-semua-bagian" className={teks.heading2}>Semua bagian</h2>
        <div className={r.duaKolom}>
          <ul className={r.kolom}>{BAGIAN_RINGKASAN.kiri.map((b) => <BarisBagian key={b.judul} b={b} />)}</ul>
          <ul className={r.kolom}>{BAGIAN_RINGKASAN.kanan.map((b) => <BarisBagian key={b.judul} b={b} />)}</ul>
        </div>
      </KartuAdmin>
    </HalamanKelola>
  );
}

function BarisBagian({ b }: { b: BagianRingkasan }) {
  const isi = (
    <>
      <span className={r.ikon} aria-hidden><Ikon nama={b.ikon} ukuran={24} /></span>
      <span className={r.teks}>
        <span className={teks.title}>{b.judul}</span>
        <span className={`${teks.bodyS} ${l.redup}`}>{b.keterangan}</span>
      </span>
    </>
  );
  // Layar yang belum dibuat tampil sebagai info tanpa tautan, supaya tidak ada tautan mati.
  if (b.pola === null) return <li className={r.butir}><div className={`${r.baris} ${r.barisInfo}`}>{isi}</div></li>;
  return (
    <li className={r.butir}>
      <Link href={admin(b.pola)} className={r.baris}>
        {isi}
        <Ikon nama="caret-right" ukuran={24} className={r.panah} />
      </Link>
    </li>
  );
}
