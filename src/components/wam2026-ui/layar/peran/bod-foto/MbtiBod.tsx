"use client";

import { cariKelompok } from "../../../data/orang";
import { MBTI_BOD } from "../../../data/peran";
import { teks } from "../../../theme/Tema";
import { LencanaKelompok } from "../../../ui";
import { app } from "../../rute";
import { RP } from "../bersama/rute-peran";
import { Bilah, ChipHanyaBod, KepalaBod } from "./bersama";
import s from "./bod.module.css";

/* 85158 BOD · MBTI, sebaran. Ubin tipe terbanyak memakai primary-container; bilah kelompok = E dibagi E + I. */
export function MbtiBod() {
  const m = MBTI_BOD;
  const tipe = Object.entries(m.sebaran);
  const terbanyak = Math.max(...tipe.map(([, n]) => n));
  return (
    <div className={s.halaman}>
      <KepalaBod judul="MBTI" kembaliKe={app(RP.dataBod)} />
      <div className={s.chips}><ChipHanyaBod /></div>
      <p className={`${teks.bodyS} ${s.redup}`}>{m.teks}</p>
      <section className={s.kartu} aria-label="Sebaran 16 tipe">
        <h2 className={`${s.kicker} ${s.kickerAtas}`}>{m.label}</h2>
        <ul className={s.kisi} style={{ margin: 0, padding: 0, listStyle: "none" }}>
          {tipe.map(([nama, n]) => (
            <li key={nama} className={s.tipe} data-terbanyak={n === terbanyak}>
              <span className={`${teks.titleS} ${s.redup}`}>{nama}</span>
              <span className={teks.numeralS} aria-label={`${n} orang`}>{n}</span>
            </li>
          ))}
        </ul>
      </section>
      <h2 className={s.kicker}>PER KELOMPOK  ·  EKSTROVER DAN INTROVER</h2>
      <ul className={s.daftar}>
        {m.perKelompok.map((p) => {
          const k = cariKelompok(p.kelompok);
          return (
            <li key={p.kelompok} className={s.barisKelompok}>
              <LencanaKelompok kelompok={k} ukuran={32} />
              <div className={s.barisKelompokTeks}>
                <div className={s.barisKelompokKepala}>
                  <span className={teks.title}>{k.nama}</span>
                  <span className={teks.titleS}>E {p.e} · I {p.i}</span>
                </div>
                <span className={s.bilahPendek}><Bilah nilai={p.e / (p.e + p.i)} label={`${k.nama}: ekstrover ${p.e}, introver ${p.i}`} /></span>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
