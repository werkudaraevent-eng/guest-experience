"use client";

import { KLASEMEN_FINAL } from "../../../data/klasemen";
import { cariKelompok } from "../../../data/orang";
import type { IdKelompok } from "../../../data/types";
import { Ikon, LencanaKelompok } from "../../../ui";
import { app } from "../../rute";
import { LayarLebar } from "../bersama/LayarLebar";
import { RP } from "../bersama/rute-peran";
import { TV_GRAND, TV_REVEAL, angka, labelKomponen } from "./data-lokal";
import s from "./tv.module.css";

/*
 * 24 Award Night, layar besar 16:9. 80124 S01 Reveal juara per game (Game 2 Night Bingo, sesuai keputusan 17 Des)
 * dan 80180 S02 Grand Reveal juara umum dan klasemen 6 kelompok.
 */

type Naik = { kelompok: IdKelompok; poin: number };

function Kepala({ tahap }: { tahap: string }) {
  return (
    <header className={s.kepala}>
      <div className={s.merek}>
        <span className={s.tanda}><Ikon nama="trophy" ukuran={32} /></span>
        <h1 className={s.namaMerek}>{TV_REVEAL.judul}</h1>
      </div>
      <span className={s.pil}>{tahap}</span>
      <span className={s.pil}><Ikon nama="lock-simple" />{TV_REVEAL.skorFinal}</span>
    </header>
  );
}

/** Podium urut 2, 1, 3; tinggi balok sesuai desain. */
function Podium({ juara, tinggi, kecil }: { juara: Naik[]; tinggi: [number, number, number]; kecil?: boolean }) {
  const urut = [1, 0, 2];
  return (
    <ol className={`${s.podium} ${s.olPolos} ${kecil ? s.podiumKecil : ""}`} aria-label="Podium">
      {urut.map((i) => {
        const j = juara[i];
        const kel = cariKelompok(j.kelompok);
        return (
          <li key={j.kelompok} className={s.tiang} aria-label={`Peringkat ${i + 1}, ${kel.nama}, ${angka(j.poin)} poin`}>
            <LencanaKelompok kelompok={kel} ukuran={64} />
            <span className={s.tiangNama}>{kel.nama}</span>
            <span className={s.tiangPoin}>{angka(j.poin)}<small>poin</small></span>
            <span className={s.balok} style={{ height: tinggi[i] }} data-juara={i === 0 ? "true" : undefined} aria-hidden>{i + 1}</span>
          </li>
        );
      })}
    </ol>
  );
}

export function TvRevealGame() {
  return (
    <LayarLebar jenis="tv" label="Award Night layar besar, reveal juara" kembaliKe={app(RP.kendaliAward)}>
      <div className={s.tv}>
        <Kepala tahap={TV_REVEAL.tahap} />
        <div className={s.reveal}>
          <div className={s.kiri}>
            <p className={s.kicker}>{TV_REVEAL.label}</p>
            <h2 className={s.gameBesar}>{TV_REVEAL.game}</h2>
            <Podium juara={TV_REVEAL.podium} tinggi={[320, 240, 180]} />
          </div>
          <div className={s.kanan}>
            <section className={s.panel}>
              <p className={s.kicker}>{TV_REVEAL.caraLabel}</p>
              <p className={s.panelJudul}>{TV_REVEAL.caraJudul}</p>
              <p className={s.panelTeks}>{TV_REVEAL.caraTeks}</p>
            </section>
            <section className={s.panel}>
              <p className={s.kicker}>{TV_REVEAL.sorotanLabel}</p>
              <img src={TV_REVEAL.foto} alt="Momen Night Bingo malam itu" width={734} height={286} />
              <p className={s.panelAngka}>{TV_REVEAL.sorotan}</p>
            </section>
          </div>
        </div>
        <p className={s.catatanKaki}>{TV_REVEAL.berikutnya}</p>
      </div>
    </LayarLebar>
  );
}

export function TvGrandReveal() {
  const juara = KLASEMEN_FINAL.slice(0, 3).map((b) => ({ kelompok: b.kelompok, poin: b.total }));
  return (
    <LayarLebar jenis="tv" label="Award Night layar besar, Grand Reveal" kembaliKe={app(RP.kendaliAward)}>
      <div className={s.tv}>
        <Kepala tahap={TV_GRAND.tahap} />
        <div className={s.grand}>
          <div className={s.kiri}>
            <p className={s.kicker}>{TV_GRAND.label}</p>
            <h2 className={s.judulGrand}>{TV_GRAND.judulBesar}</h2>
            <Podium juara={juara} tinggi={[340, 260, 190]} kecil />
          </div>
          <section className={s.tabel} aria-label="Klasemen 6 kelompok">
            <table>
              <thead>
                <tr>
                  <th className={s.kiriSel} scope="col">#</th>
                  <th className={s.kiriSel} scope="col">Kelompok</th>
                  {TV_GRAND.kolom.map((k) => <th key={k} scope="col">{labelKomponen(k)}</th>)}
                  <th scope="col">Total</th>
                </tr>
              </thead>
              <tbody>
                {KLASEMEN_FINAL.map((b) => {
                  const kel = cariKelompok(b.kelompok);
                  return (
                    <tr key={b.kelompok}>
                      <td className={s.kiriSel}>{b.peringkat}</td>
                      <td className={s.kiriSel}><span className={s.namaSel}><LencanaKelompok kelompok={kel} ukuran={48} />{kel.nama}</span></td>
                      {TV_GRAND.kolom.map((k) => <td key={k}>{angka(b.skor[k])}</td>)}
                      <td className={s.total}>{angka(b.total)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <p className={s.catatanTabel}>{TV_GRAND.catatan}</p>
          </section>
        </div>
        <p className={s.hadiah}><Ikon nama="trophy" ukuran={32} />{TV_GRAND.hadiah}</p>
      </div>
    </LayarLebar>
  );
}
