"use client";

import { KARAOKE_INFO, KARAOKE_LAYAR, KARAOKE_LIVE } from "../../../data";
import { teks } from "../../../theme/Tema";
import { TombolTautan } from "../../../ui";
import { app } from "../../rute";
import { BilahSuara, ChipGame, gabung, gayaBersama as s } from "./bersama";
import { POLA } from "./teks-lokal";

/*
 * Kartu Karaoke Battle di Beranda saat vote dibuka (75024 P01, catatan 124233: kartu Beranda lain tetap seperti halaman 06).
 * Tidak didaftarkan; Beranda milik area peserta-inti. Diekspor supaya koordinator bisa memasangnya di Beranda Hari 2.
 */
export function KartuBerandaKaraoke() {
  const kartu = KARAOKE_INFO.kartu!;
  return (
    <section className={s.kartu} aria-label={KARAOKE_INFO.nama}>
      <div className={s.barisChip}>
        <ChipGame nada="primary" ikon="timer">{KARAOKE_LAYAR.berlangsung.chip}</ChipGame>
        <ChipGame nada="kremRedup" ikon="clock">{kartu.sisa}</ChipGame>
      </div>
      <p className={gabung(teks.kicker, s.eyebrow)}>{kartu.label}</p>
      <h2 className={teks.heading2}>{kartu.judul}</h2>
      <p className={gabung(teks.bodyS, s.redup)}>{kartu.baris[0]}</p>
      <div className={s.suaraMasuk}>
        <p className={teks.bodyS}>{kartu.baris[1]}</p>
        <BilahSuara masuk={KARAOKE_LIVE.suara} dari={KARAOKE_LIVE.penonton} label={kartu.baris[1]} />
      </div>
      <TombolTautan href={app(POLA.karaoke)} penuh>{kartu.tombol}</TombolTautan>
    </section>
  );
}
