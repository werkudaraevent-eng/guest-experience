"use client";

import { useId, useState } from "react";
import { WAHANA_ATURAN, WAHANA_INFO, WAHANA_LAYAR, WAHANA_TINGKAT } from "../../../data/game-wahana";
import { teks } from "../../../theme/Tema";
import { Ikon, IkonTombol, TombolTautan } from "../../../ui";
import { RUTE, app } from "../../rute";
import type { PropsLayar } from "../../tipe";
import { RUTE_WAHANA } from "./rute-wahana";
import { LabelTingkat } from "./SheetWahana";
import { TEKS } from "./teks-lokal";
import s from "./pembuka-wahana.module.css";

/**
 * P02a Pembuka, cara main dan poin (78637) dan P02b rincian aturan (116488).
 * Tombol rincian membuka dan menutup daftar aturan di tempat.
 */
export function PembukaWahana({ rincianAwal = false }: { rincianAwal?: boolean }) {
  const [rincian, setRincian] = useState(rincianAwal);
  const idRincian = useId();
  const layar = WAHANA_LAYAR["belum-dibuka"];
  const aturan = [
    { label: WAHANA_ATURAN.bonusKompakTeks, nilai: `+${WAHANA_ATURAN.bonusKompak}` },
    { label: WAHANA_ATURAN.bonusJelajahTeks, nilai: `+${WAHANA_ATURAN.bonusJelajah}` },
    { label: TEKS.aturanSlotTim, nilai: String(WAHANA_ATURAN.slotPerWahana) },
    { label: TEKS.aturanSekaligus, nilai: String(WAHANA_ATURAN.slotSekaligus) },
    { label: TEKS.aturanBatas, nilai: WAHANA_ATURAN.batasPegang },
  ];
  return (
    <>
      <div className={s.kepala}>
        <IkonTombol ikon="caret-left" label="Kembali" href={app(RUTE.beranda)} />
      </div>
      <div className={s.isi}>
        <p className={`${teks.kicker} ${s.redup}`}>{layar.chip}</p>
        <h1 className={teks.heading1}>{WAHANA_INFO.judul}</h1>
        <p className={`${teks.bodyS} ${s.redup}`}>{WAHANA_INFO.ringkas}</p>

        <ol className={s.kartu} aria-label="Cara main">
          {WAHANA_INFO.aturan.map((a, i) => (
            <li key={a} className={s.langkah}>
              <span className={`${teks.titleS} ${s.nomor}`} aria-hidden>{i + 1}</span>
              <span className={teks.bodyM}>{a}</span>
            </li>
          ))}
        </ol>

        <section className={`${s.kartu} ${s.kartuPoin}`} aria-labelledby={`${idRincian}-poin`}>
          <h2 id={`${idRincian}-poin`} className={teks.heading3}>{TEKS.poin}</h2>
          <dl className={s.poin}>
            {WAHANA_TINGKAT.map((t) => (
              <div key={t.tingkat} className={s.barisPoin}>
                <dt><LabelTingkat tingkat={t.tingkat} /></dt>
                <dd className={teks.title}>{t.poin}</dd>
              </div>
            ))}
          </dl>
          <p className={`${teks.bodyS} ${s.redup}`}>{WAHANA_ATURAN.skorTim}</p>
          <div className={s.garis} aria-hidden />
          <button type="button" className={`${teks.titleS} ${s.pemicu}`} aria-expanded={rincian} aria-controls={idRincian} onClick={() => setRincian((r) => !r)}>
            <span>{rincian ? TEKS.tutupRincian : TEKS.lihatRincian}</span>
            <Ikon nama={rincian ? "caret-up" : "caret-down"} />
          </button>
          <div id={idRincian} hidden={!rincian} className={s.rincian}>
            <dl className={s.daftar}>
              {aturan.map((a) => (
                <div key={a.label} className={s.barisAturan}>
                  <dt className={teks.bodyS}>{a.label}</dt>
                  <dd className={teks.titleS}>{a.nilai}</dd>
                </div>
              ))}
            </dl>
            <p className={`${teks.bodyS} ${s.redup}`}>{WAHANA_ATURAN.tidakDihitung}</p>
          </div>
        </section>

        <TombolTautan href={app(RUTE_WAHANA.daftar)} penuh>{layar.tombol}</TombolTautan>
      </div>
    </>
  );
}

export function PembukaWahanaLayar(_: PropsLayar) {
  return <PembukaWahana />;
}

export function AturanWahanaLayar(_: PropsLayar) {
  return <PembukaWahana rincianAwal />;
}
