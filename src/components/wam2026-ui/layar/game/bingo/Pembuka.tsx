"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { BINGO_INFO, BINGO_KATEGORI, BINGO_POIN } from "../../../data";
import { teks } from "../../../theme/Tema";
import { Ikon, IkonTombol, Tombol } from "../../../ui";
import { app } from "../../rute";
import { RUTE_BINGO } from "./logika";
import { WARNA_KATEGORI } from "./PapanLatar";
import s from "./pembuka.module.css";

/*
 * 77181 P02 Pembuka dan 112455 P02b (rincian aturan dibuka): cara main tiga langkah, poin per jenis kotak,
 * rincian aturan yang bisa dibuka tutup, Buka papan ke P03.
 */
function LayarPembuka({ rincianAwal }: { rincianAwal: boolean }) {
  const router = useRouter();
  const [buka, setBuka] = useState(rincianAwal);
  const idRincian = useId();
  const i = BINGO_INFO;
  return (
    <div className={s.layar}>
      <header className={s.kepala}>
        <IkonTombol ikon="caret-left" label="Kembali" href={app("")} />
        <p className={`${teks.kicker} ${s.kicker}`}>{i.kartu?.label}  ·  {i.tempat.toUpperCase()}</p>
        <h1 className={teks.heading1}>{i.judul}</h1>
        <p className={`${teks.bodyM} ${s.redup}`}>{i.ringkas}</p>
      </header>
      <div className={s.isi}>
        <section className={s.kartu} aria-labelledby="bingo-cara">
          <h2 id="bingo-cara" className={teks.heading3}>Cara main</h2>
          <ol className={s.langkah}>
            {i.aturan.map((a, n) => (
              <li key={a}>
                <span className={`${teks.label} ${s.nomor}`} aria-hidden>{n + 1}</span>
                <span className={teks.bodyM}>{a}</span>
              </li>
            ))}
          </ol>
        </section>
        <section className={s.kartu} aria-labelledby="bingo-poin">
          <h2 id="bingo-poin" className={teks.heading3}>Poin</h2>
          <p className={teks.bodyM}>{BINGO_POIN.teks}</p>
          <ul className={s.legenda} aria-label="Poin per jenis kotak">
            {BINGO_KATEGORI.map((k) => (
              <li key={k.kategori}>
                <span className={s.titik} style={{ background: WARNA_KATEGORI[k.kategori] }} aria-hidden />
                <span className={teks.label}>{k.kategori} {k.poin}</span>
              </li>
            ))}
          </ul>
          <button type="button" className={s.saklar} aria-expanded={buka} aria-controls={idRincian} onClick={() => setBuka((b) => !b)}>
            <span className={teks.bodyS}>{buka ? "Sembunyikan rincian" : "Lihat rincian aturan"}</span>
            <Ikon nama={buka ? "caret-up" : "caret-down"} ukuran={20} />
          </button>
          <div id={idRincian} hidden={!buka} className={s.rincianWadah}>
            <dl className={s.rincian}>
              {BINGO_POIN.rincian.map(([label, nilai]) => (
                <div key={label}>
                  <dt className={teks.bodyS}>{label}</dt>
                  <dd className={teks.bodyS}>{nilai}</dd>
                </div>
              ))}
            </dl>
            <p className={`${teks.bodyS} ${s.redup}`}>{BINGO_POIN.catatan}</p>
          </div>
        </section>
        <Tombol penuh onClick={() => router.push(app(RUTE_BINGO.papan))}>{i.kartu?.tombol}</Tombol>
      </div>
    </div>
  );
}

/** 77181 P02 Pembuka. */
export function PembukaBingo() {
  return <LayarPembuka rincianAwal={false} />;
}

/** 112455 P02b Pembuka, rincian aturan dibuka. */
export function PembukaBingoRincian() {
  return <LayarPembuka rincianAwal />;
}
