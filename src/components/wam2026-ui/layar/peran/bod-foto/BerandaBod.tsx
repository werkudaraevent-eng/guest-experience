"use client";

import { KLASEMEN_FINAL } from "../../../data/klasemen";
import { cariOrang } from "../../../data/orang";
import { BERANDA_BOD } from "../../../data/peran";
import { teks } from "../../../theme/Tema";
import { TombolTautan } from "../../../ui";
import { app } from "../../rute";
import { RP } from "../bersama/rute-peran";
import { BarisPeringkat, ChipBod, ChipHanyaBod, ChipSementara, IkonBod, angka } from "./bersama";
import s from "./bod.module.css";

/* 84616 BOD · Beranda (Hari 3). Desain menyapa Pak Hendra dan menulis 3.920 dst.; ikut data: Pak Surya, klasemen 4.170 dst. */
export function BerandaBod() {
  const b = BERANDA_BOD;
  const orang = cariOrang(b.orang);
  return (
    <div className={s.halaman}>
      <section className={s.sapaan} aria-label="Sapaan">
        <p className={`${teks.kicker} ${s.redup}`}>{b.sapaan}</p>
        <div className={s.namaPeran}>
          <h1 className={teks.displayM}>{orang.panggilan}</h1>
          <ChipBod ikon="shield-check" nada="primary">BOD</ChipBod>
        </div>
        <p className={`${teks.bodyS} ${s.redup}`}>{b.tanggal}</p>
      </section>

      <section className={s.kartu} aria-labelledby="judul-data-bod">
        <div className={s.kartuDataKepala}>
          <span className={s.lingkarIkon} data-nada="primary"><IkonBod nama="shield-check" /></span>
          <div className={s.barisTeks}>
            <h2 id="judul-data-bod" className={teks.heading3}>{b.kartuData.judul}</h2>
            <p className={`${teks.bodyS} ${s.redup}`}>{b.kartuData.keterangan}</p>
          </div>
        </div>
        <TombolTautan href={app(RP.dataBod)} penuh>{b.kartuData.aksi}</TombolTautan>
      </section>

      <section className={s.kartu} aria-labelledby="judul-klasemen-bod">
        <div className={s.kartuKepala}>
          <h2 id="judul-klasemen-bod" className={s.judulKartu}>{b.klasemen.judul}</h2>
          <span className={`${teks.titleS} ${s.redup}`}>{b.klasemen.jam}</span>
        </div>
        <div className={s.chips}>
          <ChipHanyaBod />
          <ChipSementara />
        </div>
        <p className={`${teks.bodyS} ${s.redup}`}>{b.klasemen.teks}</p>
        <ol className={s.daftar} aria-label="Tiga teratas">
          {KLASEMEN_FINAL.slice(0, 3).map((k) => (
            <BarisPeringkat key={k.kelompok} nomor={k.peringkat} kelompok={k.kelompok} poin={angka(k.total)} />
          ))}
        </ol>
        <TombolTautan href={app(RP.bodKlasemen)} varian="secondary" penuh>{b.klasemen.aksi}</TombolTautan>
      </section>
    </div>
  );
}
