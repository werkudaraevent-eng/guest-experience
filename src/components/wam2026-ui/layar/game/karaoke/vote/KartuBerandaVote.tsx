"use client";

import { VOTE_INFO, VOTE_KOSTUM, VOTE_LAYAR } from "../../../../data";
import { teks } from "../../../../theme/Tema";
import { TombolTautan } from "../../../../ui";
import { app } from "../../../rute";
import { BilahSuara, ChipGame, gabung, gayaBersama as b } from "../bersama";
import { POLA } from "../teks-lokal";

/*
 * Kartu Vote di Beranda saat vote dibuka (108755 P01, catatan 124234: kartu Beranda lain tetap seperti halaman 06).
 * Tidak didaftarkan; Beranda milik area peserta-inti. Sapaan desain (Yoga, "Ada vote yang sedang dibuka") tidak termasuk.
 */
export function KartuBerandaVote() {
  const kartu = VOTE_INFO.kartu!;
  return (
    <section className={b.kartu} aria-label={`${kartu.label} ${kartu.judul}`}>
      <div className={b.barisChip}>
        <ChipGame nada="primary" ikon="timer">{VOTE_LAYAR.berlangsung.chip}</ChipGame>
        <ChipGame nada="kremRedup" ikon="clock">{kartu.sisa}</ChipGame>
      </div>
      <p className={gabung(teks.kicker, b.eyebrow)}>{kartu.label}</p>
      <h2 className={teks.heading2}>{kartu.judul}</h2>
      <p className={gabung(teks.bodyS, b.redup)}>{kartu.baris[0]}</p>
      <div className={b.suaraMasuk}>
        <p className={teks.bodyS}>{kartu.baris[1]}</p>
        <BilahSuara masuk={VOTE_KOSTUM.sudahMemilih} dari={VOTE_KOSTUM.pemilih} label={kartu.baris[1]} />
      </div>
      <TombolTautan href={app(POLA.vote)} penuh>{kartu.tombol}</TombolTautan>
    </section>
  );
}
