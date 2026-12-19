"use client";

import { VOTE_INFO, VOTE_LAYAR } from "../../../../data";
import { teks } from "../../../../theme/Tema";
import { TombolTautan } from "../../../../ui";
import { app, RUTE } from "../../../rute";
import { gabung, gayaBersama as b, IkonLingkar, TopBarGame } from "../bersama";
import { TEKS_VOTE } from "../teks-lokal";
import s from "./vote.module.css";

/* 109316 Vote P07 Ditutup. */
export function VoteDitutup() {
  const l = VOTE_LAYAR.selesai;
  return (
    <div className={b.layar}>
      <TopBarGame judul={l.judul ?? VOTE_INFO.judul} />
      <div className={gabung(b.isi, b.isiRapat)}>
        <section className={b.kartu} aria-label={l.chip}>
          <div className={s.keadaan}>
            <IkonLingkar nama="lock-simple" warna="var(--w-brand-deep)" />
            <div>
              <h2 className={teks.title}>{l.chip}</h2>
              <p className={gabung(teks.bodyS, s.redup)}>{l.teks}</p>
            </div>
          </div>
        </section>
        <p className={gabung(teks.bodyS, s.redup)}>{TEKS_VOTE.ditutupCatatan}</p>
        <TombolTautan href={app(RUTE.agenda)} varian="secondary" penuh>{l.tombol ?? TEKS_VOTE.kembaliAgenda}</TombolTautan>
      </div>
    </div>
  );
}
