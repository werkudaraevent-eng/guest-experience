"use client";

import { RAPOR_PARALAYANG } from "../../../data/klasemen";
import { cariKelompok, cariOrang } from "../../../data/orang";
import { teks } from "../../../theme/Tema";
import { LencanaKelompok, TombolTautan, TopBar } from "../../../ui";
import { RUTE, app } from "../../rute";
import { angka, rincianRapor } from "./data-lokal";
import s from "./klasemen.module.css";

/** Frame 79355 · Klasemen P02 Rapor Kelompokku (Paralayang), sesudah Grand Reveal. */
export function RaporKelompokku() {
  const r = RAPOR_PARALAYANG;
  const kelompok = cariKelompok(r.kelompok);
  return (
    <>
      <TopBar judul="Rapor Kelompokku" kembaliKe={app(`${RUTE.klasemen}/lengkap`)} />
      <div className={s.isi}>
        <section className={s.kartu} aria-label="Ringkasan rapor">
          <div className={s.kepalaRapor}>
            <span className={s.lencanaBesar}><LencanaKelompok kelompok={kelompok} ukuran={48} /></span>
            <span className={s.teksBlok} style={{ gap: 4 }}>
              <span className={`${teks.kicker} ${s.redup}`}>Kelompok {kelompok.nama}</span>
              <span className={teks.heading3}>{r.teksPeringkat}</span>
            </span>
          </div>
          <p className={s.skor}>
            <span className={teks.numeralXl}>{angka(r.total)}</span>
            <span className={`${teks.bodyS} ${s.redup} ${s.satuan}`}>poin total</span>
          </p>
          <p className={`${teks.bodyS} ${s.redup}`}>{r.selisih}</p>
        </section>

        <h2 className={teks.heading3}>Rincian poin</h2>
        <ul className={`${s.kartu} ${s.daftarRincian}`}>
          {rincianRapor().map((x) => (
            <li key={x.komponen} className={s.rincian}>
              <span className={s.rincianKepala}>
                <span className={teks.title}>{x.judul}</span>
                <span className={teks.title}>{angka(x.poin)}</span>
              </span>
              <span className={s.bilah} role="img" aria-label={`${x.judul}: ${angka(x.poin)} poin`}>
                <span style={{ width: `${Math.round(x.isi * 100)}%` }} />
              </span>
              <span className={`${teks.bodyS} ${s.redup}`}>{x.keterangan}</span>
            </li>
          ))}
        </ul>

        <h2 className={teks.heading3}>{r.judulAnggota}</h2>
        <div className={s.kartu}>
          <ul className={s.anggota}>
            {r.anggota.map((id) => {
              const o = cariOrang(id);
              return (
                <li key={id}>
                  <span className={s.avatar} aria-hidden>{o.inisial}</span>
                  <span className={teks.label}>{o.panggilan}</span>
                  {r.labelAnggota[id] ? <span className={`${teks.bodyS} ${s.redup}`}>{r.labelAnggota[id]}</span> : null}
                </li>
              );
            })}
          </ul>
        </div>

        <TombolTautan varian="secondary" penuh href={app(`${RUTE.klasemen}/lengkap`)}>{r.aksi}</TombolTautan>
        <p className={`${teks.bodyS} ${s.redup}`}>{r.catatan}</p>
      </div>
    </>
  );
}
