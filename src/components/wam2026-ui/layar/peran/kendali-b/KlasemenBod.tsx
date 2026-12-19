"use client";

import { KLASEMEN_BOD } from "../../../data/klasemen";
import { cariKelompok } from "../../../data/orang";
import { teks } from "../../../theme/Tema";
import { Chip, Ikon, LencanaKelompok, TopBar } from "../../../ui";
import { app } from "../../rute";
import { RP } from "../bersama/rute-peran";
import { angka, namaKelompok, namaKomponen } from "./data-lokal";
import s from "./kendali-b.module.css";

/*
 * 24 Klasemen, BOD. 79596 B01 Klasemen langsung sebelum Award Night (Hari 3 15.10), ditandai Sementara.
 * Rincian tiap kelompok tiga baris: Spot dan Bingo, Karaoke dan Wahana, Misi.
 */

export function KlasemenBod() {
  return (
    <div className={s.layar}>
      <TopBar judul="Klasemen WAM" kembaliKe={app(RP.beranda)} />
      <div className={s.isi}>
        <div className={s.chipKepala}>
          <Chip nada="bahaya" ikon="eye">{KLASEMEN_BOD.label}</Chip>
          <Chip nada="peringatan" ikon="hourglass-medium">{KLASEMEN_BOD.chip}</Chip>
        </div>
        <p className={`${teks.bodyS} ${s.redup}`}>{KLASEMEN_BOD.teks}</p>
        <div className={s.peringatan} role="status">
          <Ikon nama="warning-circle" />
          <p className={teks.bodyS}>{KLASEMEN_BOD.peringatan}</p>
        </div>
        <p className={`${teks.kicker} ${s.eyebrow}`}>{KLASEMEN_BOD.waktu}</p>

        <ol className={`${s.daftar} ${s.olPolos}`} aria-label="Klasemen 6 kelompok">
          {KLASEMEN_BOD.baris.map((b) => (
            <li key={b.kelompok} className={s.barisKlasemen}>
              <span className={s.peringkat} aria-label={`Peringkat ${b.peringkat}`}>{b.peringkat}</span>
              <LencanaKelompok kelompok={cariKelompok(b.kelompok)} />
              <div>
                <p className={teks.title}>{namaKelompok(b.kelompok)}</p>
                <p className={`${teks.bodyS} ${s.redup}`}>
                  Spot {angka(b.skor.spot)} · Bingo {angka(b.skor.bingo)}<br />
                  Karaoke {angka(b.skor.karaoke)} · Wahana {angka(b.skor.wahana)}<br />
                  Misi {angka(b.skor.misi)}
                </p>
              </div>
              <span className={s.total}>{angka(b.total)}</span>
            </li>
          ))}
        </ol>

        <h2 className={`${teks.heading3} ${s.judulBagian}`}>Juara per game</h2>
        <div className={s.daftar}>
          {KLASEMEN_BOD.juaraPerGame.map((j) => (
            <div key={j.komponen} className={s.barisJuara}>
              <div>
                <span className={teks.title}>{namaKomponen(j.komponen)}</span>
                <span className={`${teks.bodyS} ${s.redup}`}>{namaKelompok(j.kelompok)}</span>
              </div>
              <span className={s.total}>{angka(j.poin)}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
