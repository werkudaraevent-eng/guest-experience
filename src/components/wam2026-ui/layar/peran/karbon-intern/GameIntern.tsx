"use client";

import { GAME_INTERN } from "../../../data/peran";
import { cariKelompok } from "../../../data/orang";
import { teks } from "../../../theme/Tema";
import { Chip, Ikon } from "../../../ui";
import { BarisIkon, Kicker, LencanaIntern, Lingkar, angkaId, gabung } from "./Bersama";
import { JADWAL_GAME_INTERN } from "./data-lokal";
import s from "./karbon-intern.module.css";

/* [83440] Intern · Game, skor terkunci sampai Award Night; [83525] DRAF bila panitia membuka skor. */

export function GameIntern({ dibuka }: { dibuka?: boolean }) {
  const kunci = GAME_INTERN.terkunci;
  const draf = GAME_INTERN.draf;
  return (
    <div className={s.layar}>
      <div className={s.bilahJudul}>
        <h1 className={s.judulBesar}>Game</h1>
        <LencanaIntern />
      </div>
      <p className={gabung(teks.bodyS, s.redup)}>{GAME_INTERN.teks}</p>
      <Kicker>Jadwal tugas game</Kicker>
      <ul className={s.daftar} style={{ margin: 0, padding: 0, listStyle: "none" }} aria-label="Jadwal tugas game">
        {JADWAL_GAME_INTERN.map((g) => (
          <li key={g.judul}>
            <BarisIkon
              judul={g.judul}
              sub={g.keterangan}
              kanan={g.status === "Selesai" ? <Chip nada="sukses" ikon="check-circle">Selesai</Chip> : <Chip nada="primary" ikon="user-focus">Tugasmu</Chip>}
            />
          </li>
        ))}
      </ul>
      {dibuka ? (
        <section className={s.kartu} aria-label={draf.judul} style={{ gap: 16 }}>
          <div className={s.kepalaKartu}>
            <h2 className={teks.heading2}>{draf.judul}</h2>
            <Chip nada="sukses" ikon="check-circle">{draf.chip}</Chip>
          </div>
          <ol className={s.daftar} style={{ margin: 0, padding: 0, listStyle: "none" }}>
            {draf.baris.map((b) => (
              <li key={b.peringkat} className={s.peringkat}>
                <span className={gabung(teks.numeralS, s.nomor)}>{b.peringkat}</span>
                <span className={teks.title}>Kelompok {cariKelompok(b.kelompok).nama}</span>
                <span className={s.nilai}>{angkaId(b.total)}</span>
              </li>
            ))}
          </ol>
          <p className={gabung(teks.bodyS, s.redup)}>{draf.teks}</p>
        </section>
      ) : (
        <section className={s.kartu} aria-label={kunci.judul} style={{ gap: 12 }}>
          <div className={s.orang}>
            <Lingkar ikon={{ ui: "lock-simple" }} />
            <span className={s.barisTeks}>
              <span className={teks.title}>{kunci.judul}</span>
              <span className={gabung(teks.bodyS, s.redup)}>{kunci.keterangan}</span>
            </span>
          </div>
          <span className={s.chipAbu}><Ikon nama="lock-simple" />{kunci.chip}</span>
          <p className={gabung(teks.bodyS, s.redup)}>{kunci.teks}</p>
        </section>
      )}
    </div>
  );
}

export const InternGame = () => <GameIntern />;
export const InternGameDibuka = () => <GameIntern dibuka />;
