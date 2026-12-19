"use client";

import { useEffect, useState } from "react";
import { BINGO_TV } from "../../../data/game-bingo";
import { cariKelompok } from "../../../data/orang";
import { Ikon, LencanaKelompok } from "../../../ui";
import { app } from "../../rute";
import { LayarLebar } from "../bersama/LayarLebar";
import { RP } from "../bersama/rute-peran";
import { IkonGrid } from "./ikon-lokal";
import { cariMisiBingo, fotoMisi, namaKelompok } from "./data-lokal";
import s from "./tv.module.css";

/*
 * 22 Night Bingo, layar besar 16:9. 77591 S01 Momen terbaru yang sah dan progres umum. Tanpa peringkat.
 * Hitung mundur berjalan dari 00:42:40.
 */

const KOTAK_TOTAL = 6 * 16;

function keDetik(t: string): number {
  const [j, m, d] = t.split(":").map(Number);
  return j * 3600 + m * 60 + d;
}
function keTeks(n: number): string {
  const dua = (x: number) => String(x).padStart(2, "0");
  return `${dua(Math.floor(n / 3600))}:${dua(Math.floor((n % 3600) / 60))}:${dua(n % 60)}`;
}

export function TvBingo() {
  const [sisa, setSisa] = useState(() => keDetik(BINGO_TV.sisa));
  useEffect(() => {
    const id = window.setInterval(() => setSisa((n) => Math.max(0, n - 1)), 1000);
    return () => window.clearInterval(id);
  }, []);
  const persen = Math.round((BINGO_TV.kotakSah / KOTAK_TOTAL) * 100);

  return (
    <LayarLebar jenis="tv" label="Night Bingo layar besar" kembaliKe={app(RP.tinjauBingo)}>
      <div className={s.tv}>
        <header className={s.kepala}>
          <div className={s.merek}>
            <span className={s.tanda}><IkonGrid /></span>
            <h1 className={s.namaMerek}>Night Bingo</h1>
          </div>
          <span className={s.pil}><Ikon nama="clock" />{BINGO_TV.ditutup}</span>
          <span className={s.pil} role="timer" aria-label={`Sisa waktu ${keTeks(sisa)}`}><Ikon nama="timer" />{keTeks(sisa)}</span>
        </header>
        <p className={s.kicker}>MOMEN TERBARU YANG SAH</p>
        <div className={s.momen}>
          {BINGO_TV.momen.map((m) => (
            <article key={m.kelompok} className={s.kartuMomen}>
              <img src={cariMisiBingo(m.misi)?.foto ?? fotoMisi(m.misi)} alt={`Foto ${cariMisiBingo(m.misi)?.judul} ${namaKelompok(m.kelompok)}`} width={555} height={380} />
              <div className={s.momenTeks}>
                <LencanaKelompok kelompok={cariKelompok(m.kelompok)} ukuran={48} />
                <div>
                  <span className={s.momenNama}>{namaKelompok(m.kelompok)}</span>
                  <span className={s.momenInfo}>{m.teks}</span>
                </div>
              </div>
            </article>
          ))}
        </div>
        <section className={s.progres}>
          <div className={s.angkaBaris}>
            <span className={s.angka120}>{BINGO_TV.kotakSah}</span>
            <div>
              <p className={s.besar52}>kotak sah malam ini</p>
              <p className={s.sedang32}>{BINGO_TV.keterangan}</p>
            </div>
          </div>
          <div className={s.jalur} role="progressbar" aria-label="Kotak sah dari semua papan" aria-valuemin={0} aria-valuemax={100} aria-valuenow={persen}>
            <span style={{ width: `${persen}%` }} />
          </div>
          <div className={s.kaki}>
            <span className={s.kunci}><Ikon nama="lock-simple" />{BINGO_TV.catatan}</span>
            <span className={s.sumber}>Foto dari aplikasi WAM, kategori Bingo</span>
          </div>
        </section>
      </div>
    </LayarLebar>
  );
}
