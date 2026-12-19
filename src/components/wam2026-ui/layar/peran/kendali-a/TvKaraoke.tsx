"use client";

import type { ReactNode } from "react";

import { KARAOKE_LIVE, KARAOKE_TOTAL_SUARA, KARAOKE_URUTAN } from "../../../data/game-karaoke";
import { cariKelompok } from "../../../data/orang";
import { Ikon } from "../../../ui";
import type { PropsLayar } from "../../tipe";
import { app } from "../../rute";
import { LayarLebar } from "../bersama/LayarLebar";
import { RP } from "../bersama/rute-peran";
import { Bilah, Lencana } from "./Bersama";
import { KARAOKE_TEKS_TV } from "./data-lokal";
import s from "./kendali-a.module.css";

/*
 * Karaoke TV 1920 x 1080: S01 Penghitung tanpa nilai (76166) dan S02 Penutup sesi (76201).
 * Layar besar hanya menampilkan jumlah suara masuk, tanpa nilai.
 */

export function KepalaTv({ merek, children }: { merek: string; children: ReactNode }) {
  return (
    <header className={s.tvKepala}>
      <span className={s.tvTanda} aria-hidden><Ikon nama="sliders-horizontal" ukuran={32} /></span>
      <h1 className={s.tvMerek}>{merek}</h1>
      <span className={s.tvSpasi} />
      {children}
    </header>
  );
}

export function TvKaraoke({ awal }: PropsLayar & { awal?: "penutup" }) {
  const kembali = app(RP.kendaliKaraoke);
  if (awal === "penutup") {
    return (
      <LayarLebar jenis="tv" label="Karaoke Battle, layar besar penutup sesi" kembaliKe={kembali}>
        <div className={s.tv}>
          <KepalaTv merek={KARAOKE_TEKS_TV.merek}>
            <span className={s.tvPil}><Ikon nama="check-circle" className={s.tvIkonSukses} />Sesi selesai</span>
          </KepalaTv>
          <div className={s.tvTengah}>
            <p className={s.tvKicker}>{KARAOKE_TEKS_TV.kickerPenutup}</p>
            <h2 className={s.tvJudul}>Semua {KARAOKE_URUTAN.length} penampilan selesai dinilai</h2>
            <div className={s.tvAngka}>
              <span className={s.tvAngkaSedang}>{KARAOKE_TOTAL_SUARA.total}</span>
              <span className={s.tvTeksAngka}>
                <span className={s.tvDari}>suara masuk</span>
                <span className={s.tvLabel}>{KARAOKE_TOTAL_SUARA.penonton} dari penonton · {KARAOKE_TOTAL_SUARA.bod} dari BOD</span>
              </span>
            </div>
          </div>
          <ol className={s.tvUbinan} aria-label="Urutan tampil">
            {KARAOKE_URUTAN.map((u) => (
              <li key={u.kelompok} className={s.tvUbin}>
                <Lencana id={u.kelompok} ukuran={64} huruf={32} tampilan />
                <span className={s.tvUbinNama}>{cariKelompok(u.kelompok).nama}</span>
                <span className={s.tvUbinStatus}><Ikon nama="check-circle" />Selesai</span>
              </li>
            ))}
          </ol>
          <p className={s.tvPengumuman}><Ikon nama="trophy" ukuran={32} />{KARAOKE_TEKS_TV.pengumuman}</p>
        </div>
      </LayarLebar>
    );
  }

  const kelompok = cariKelompok(KARAOKE_LIVE.kelompok);
  return (
    <LayarLebar jenis="tv" label="Karaoke Battle, layar besar penghitung suara" kembaliKe={kembali}>
      <div className={s.tv}>
        <KepalaTv merek={KARAOKE_TEKS_TV.merek}>
          <span className={s.tvPil}>Penampilan {KARAOKE_LIVE.urutan} dari {KARAOKE_URUTAN.length}</span>
          <span className={s.tvPil}><Ikon nama="timer" />{KARAOKE_LIVE.sisa}</span>
        </KepalaTv>
        <div className={s.tvTengah}>
          <p className={s.tvKicker}>SEDANG DINILAI</p>
          <div className={s.tvNama}>
            <Lencana id={KARAOKE_LIVE.kelompok} ukuran={96} huruf={52} tampilan />
            <h2 className={s.tvJudul}>Kelompok {kelompok.nama}</h2>
          </div>
        </div>
        <section className={s.tvKartu} aria-label="Suara masuk">
          <div className={s.tvAngka}>
            <span className={s.tvAngkaBesar}>{KARAOKE_LIVE.suara}</span>
            <span className={s.tvTeksAngka}>
              <span className={s.tvDari}>dari {KARAOKE_LIVE.penonton}</span>
              <span className={s.tvLabel}>penonton sudah menilai</span>
            </span>
          </div>
          <Bilah persen={KARAOKE_LIVE.persen} label="Penonton sudah menilai" tinggi={16} />
          <div className={s.tvBawah}>
            <span className={s.tvPilSukses}><Ikon nama="check-circle" />BOD {KARAOKE_LIVE.bodMenilai} sudah menilai</span>
            <span className={s.tvLabel}>{KARAOKE_LIVE.persen}%</span>
          </div>
        </section>
        <p className={s.tvGaris}>{KARAOKE_TEKS_TV.garisBawah}</p>
      </div>
    </LayarLebar>
  );
}

/** 76201 S02 Penutup sesi. */
export const TvKaraokePenutup = (p: PropsLayar) => <TvKaraoke {...p} awal="penutup" />;
