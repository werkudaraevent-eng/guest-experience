"use client";

import { VOTE_INFO, VOTE_LAYAR } from "../../../../data";
import { teks } from "../../../../theme/Tema";
import { TombolTautan } from "../../../../ui";
import { app, RUTE } from "../../../rute";
import { gabung, gayaBersama as b, IkonLingkar, TopBarGame } from "../bersama";
import type { NamaIkonGame } from "../ikon-lokal";
import { TEKS_VOTE } from "../teks-lokal";
import s from "./vote.module.css";

/* 109363 Vote P08 Belum dibuka (contoh Foto terbaik): keadaan, aturan vote, Kembali ke Agenda. */
export function VoteBelumDibuka() {
  const l = VOTE_LAYAR["belum-dibuka"];
  return (
    <div className={b.layar}>
      <TopBarGame judul={l.judul ?? VOTE_INFO.judul} />
      <div className={gabung(b.isi, b.isiRapat)}>
        <section className={b.kartu} aria-label={l.chip}>
          <div className={s.keadaan}>
            <IkonLingkar nama="hourglass-medium" warna="var(--w-brand-deep)" />
            <div>
              <h2 className={teks.title}>{l.chip}</h2>
              <p className={gabung(teks.bodyS, s.redup)}>{l.teks}</p>
            </div>
          </div>
        </section>
        <ul className={s.aturan} aria-label="Aturan vote">
          {TEKS_VOTE.aturanBelum.map((a) => (
            <li key={a.judul}>
              <IkonLingkar nama={a.ikon as NamaIkonGame} warna="var(--w-brand-deep)" />
              <div>
                <span className={teks.title}>{a.judul}</span>
                <span className={gabung(teks.bodyS, s.redup)}>{a.isi}</span>
              </div>
            </li>
          ))}
        </ul>
        <TombolTautan href={app(RUTE.agenda)} varian="secondary" penuh>{l.tombol ?? TEKS_VOTE.kembaliAgenda}</TombolTautan>
      </div>
    </div>
  );
}
