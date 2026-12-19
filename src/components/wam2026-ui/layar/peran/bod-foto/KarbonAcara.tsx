"use client";

import { cariKelompok } from "../../../data/orang";
import { teks } from "../../../theme/Tema";
import { LencanaKelompok } from "../../../ui";
import { app } from "../../rute";
import { RP } from "../bersama/rute-peran";
import { Bilah, ChipHanyaBod, ChipSementara, KepalaBod } from "./bersama";
import { KARBON_ACARA_BOD } from "./data-lokal";
import s from "./bod.module.css";

/* 85549 BOD · Jejak karbon acara, total. Angka persis desain (data-lokal.ts). */
export function KarbonAcara() {
  const d = KARBON_ACARA_BOD;
  return (
    <div className={s.halaman}>
      <KepalaBod judul="Jejak karbon acara" kembaliKe={app(RP.dataBod)} />
      <div className={s.chips}>
        <ChipHanyaBod />
        <ChipSementara />
      </div>
      <section className={s.kartu} aria-label="Total acara">
        <h2 className={`${s.kicker} ${s.kickerAtas}`}>{d.label}</h2>
        <p className={s.angkaBesar}>
          <span className={teks.numeralL}>{d.total}</span>
          <span className={`${teks.bodyS} ${s.redup}`}>{d.satuan}</span>
        </p>
        <p className={`${teks.bodyS} ${s.redup}`}>{d.teks}</p>
        {d.rincian.map((r) => (
          <div key={r.label} className={s.sebaran}>
            <div className={s.sebaranKepala}>
              <span className={teks.bodyS}>{r.label}</span>
              <span className={teks.titleS}>{r.nilai}</span>
            </div>
            <Bilah nilai={r.persen / 100} label={`${r.label} ${r.persen} persen`} />
          </div>
        ))}
      </section>
      <h2 className={s.kicker}>PER KELOMPOK</h2>
      <ul className={s.daftar}>
        {d.perKelompok.map((p) => {
          const k = cariKelompok(p.kelompok);
          return (
            <li key={p.kelompok} className={s.barisPeringkat}>
              <LencanaKelompok kelompok={k} ukuran={32} />
              <span className={`${teks.title} ${s.isiLebar}`}>Kelompok {k.nama}</span>
              <span className={teks.titleS}>{p.kg}</span>
            </li>
          );
        })}
      </ul>
      <p className={`${teks.bodyS} ${s.redup}`}>{d.catatan}</p>
    </div>
  );
}
