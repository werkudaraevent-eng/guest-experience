"use client";

import { VOTE_KOSTUM, VOTE_SESI } from "../../../data/game-vote";
import { cariOrang } from "../../../data/orang";
import { Ikon } from "../../../ui";
import type { PropsLayar } from "../../tipe";
import { app } from "../../rute";
import { LayarLebar } from "../bersama/LayarLebar";
import { RP } from "../bersama/rute-peran";
import { Bilah } from "./Bersama";
import { VOTE_TEKS_TV } from "./data-lokal";
import { KepalaTv } from "./TvKaraoke";
import s from "./kendali-a.module.css";

/*
 * Vote TV 1920 x 1080: S01 Penghitung tanpa nilai (109038) dan S02 Hasil dibuka MC (109073), contoh Kostum terbaik.
 * Nama juara memakai panggilan dari data orang; kelompok di keterangan ikut orang.ts (data VOTE_KOSTUM.hasil).
 */

const JUDUL = VOTE_SESI[0].judul;

export function TvVote({ awal }: PropsLayar & { awal?: "hasil" }) {
  const kembali = app(RP.kendaliVote);
  if (awal === "hasil") {
    return (
      <LayarLebar jenis="tv" label="Vote, layar besar hasil" kembaliKe={kembali}>
        <div className={s.tv}>
          <KepalaTv merek={VOTE_TEKS_TV.merek}>
            <span className={s.tvPil}><Ikon nama="check-circle" className={s.tvIkonSukses} />Vote ditutup</span>
          </KepalaTv>
          <div className={s.tvTengah}>
            <p className={s.tvKicker}>HASIL VOTE</p>
            <h2 className={s.tvJudul}>{JUDUL}</h2>
            <div className={s.tvAngka}>
              <span className={s.tvAngkaSedang}>{VOTE_KOSTUM.akhir.suara}</span>
              <span className={s.tvTeksAngka}>
                <span className={s.tvDari}>suara masuk</span>
                <span className={s.tvLabel}>dari {VOTE_KOSTUM.akhir.dari} peserta</span>
              </span>
            </div>
          </div>
          <ol className={s.tvJuara} aria-label="Juara">
            {VOTE_KOSTUM.hasil.map((h) => (
              <li key={h.idOrang} className={s.tvJuaraKartu}>
                <span className={s.tvJuaraNama}>{cariOrang(h.idOrang).panggilan}</span>
                <span className={s.tvUbinNama}>{h.keterangan}</span>
              </li>
            ))}
          </ol>
          <p className={s.tvPengumuman}><Ikon nama="trophy" ukuran={32} />{VOTE_KOSTUM.catatanHasil}</p>
        </div>
      </LayarLebar>
    );
  }

  return (
    <LayarLebar jenis="tv" label="Vote, layar besar penghitung suara" kembaliKe={kembali}>
      <div className={s.tv}>
        <KepalaTv merek={VOTE_TEKS_TV.merek}>
          <span className={s.tvPil}>{VOTE_TEKS_TV.pemilih}</span>
          <span className={s.tvPil}><Ikon nama="timer" />{VOTE_KOSTUM.sisa}</span>
        </KepalaTv>
        <div className={s.tvTengah}>
          <p className={s.tvKicker}>VOTE DIBUKA</p>
          <h2 className={s.tvJudul}>{JUDUL}</h2>
        </div>
        <section className={s.tvKartu} aria-label="Suara masuk">
          <div className={s.tvAngka}>
            <span className={s.tvAngkaBesar}>{VOTE_KOSTUM.sudahMemilih}</span>
            <span className={s.tvTeksAngka}>
              <span className={s.tvDari}>dari {VOTE_KOSTUM.pemilih}</span>
              <span className={s.tvLabel}>peserta sudah memilih</span>
            </span>
          </div>
          <Bilah persen={VOTE_KOSTUM.persen} label="Peserta sudah memilih" tinggi={16} />
          <div className={s.tvBawah}>
            <span className={s.tvPilSukses}><Ikon nama="check-circle" />{VOTE_TEKS_TV.rahasia}</span>
            <span className={s.tvLabel}>{VOTE_KOSTUM.persen}%</span>
          </div>
        </section>
        <p className={s.tvGaris}>{VOTE_TEKS_TV.garisBawah}</p>
      </div>
    </LayarLebar>
  );
}

/** 109073 S02 Hasil dibuka MC. */
export const TvVoteHasil = (p: PropsLayar) => <TvVote {...p} awal="hasil" />;
