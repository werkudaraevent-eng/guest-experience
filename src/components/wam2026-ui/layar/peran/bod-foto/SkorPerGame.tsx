"use client";

import { useState } from "react";
import { KLASEMEN_FINAL } from "../../../data/klasemen";
import { teks } from "../../../theme/Tema";
import { app } from "../../rute";
import { RP } from "../bersama/rute-peran";
import { BarisPeringkat, ChipBod, ChipHanyaBod, ChipSementara, KepalaBod, angka } from "./bersama";
import { STATUS_GAME_BOD, TAB_SKOR_BOD, type IdGameSkor } from "./data-lokal";
import s from "./bod.module.css";

/* 84837 BOD · Skor per game, langsung. Desain menampilkan tab Karaoke; tab lain memakai skor per game dari klasemen. */

function ChipStatusGame({ game }: { game: IdGameSkor }) {
  const st = STATUS_GAME_BOD.find((g) => g.game === game)!;
  return <ChipBod ikon={st.nada === "sukses" ? "check-circle" : "hourglass-medium"} nada={st.nada}>{st.chip}</ChipBod>;
}

export function SkorPerGame() {
  const [tab, setTab] = useState<IdGameSkor>("karaoke");
  const aktif = TAB_SKOR_BOD.find((t) => t.id === tab)!;
  const status = STATUS_GAME_BOD.find((g) => g.game === tab)!;
  const urut = [...KLASEMEN_FINAL].sort((a, b) => b.skor[tab] - a.skor[tab]);
  return (
    <div className={s.halaman}>
      <KepalaBod judul="Skor per game" kembaliKe={app(RP.dataBod)} />
      <div className={s.chips}>
        <ChipHanyaBod />
        <ChipSementara />
      </div>
      <div className={s.pilihanGame} role="tablist" aria-label="Pilih game">
        {TAB_SKOR_BOD.map((t) => (
          <button key={t.id} type="button" role="tab" id={`tab-skor-${t.id}`} aria-controls="panel-skor" aria-selected={t.id === tab} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </div>
      <section className={s.kartu} id="panel-skor" role="tabpanel" aria-labelledby={`tab-skor-${tab}`}>
        <div className={s.kartuKepala}>
          <h2 className={s.judulKartu}>{status.judul}</h2>
          <ChipStatusGame game={tab} />
        </div>
        <p className={`${teks.bodyS} ${s.redup}`}>{aktif.catatan}</p>
        <ol className={s.daftar} aria-label={`Peringkat ${status.judul}`}>
          {urut.map((k, i) => (
            <BarisPeringkat key={k.kelompok} nomor={i + 1} kelompok={k.kelompok} poin={angka(k.skor[tab])} />
          ))}
        </ol>
      </section>
      <h2 className={s.kicker}>STATUS GAME</h2>
      <ul className={s.daftar} aria-label="Status game">
        {STATUS_GAME_BOD.map((g) => (
          <li key={g.game} className={s.barisStatus}>
            <span className={s.barisTeks}>
              <span className={teks.title}>{g.judul}</span>
              <span className={`${teks.bodyS} ${s.redup}`}>{g.keterangan}</span>
            </span>
            <ChipStatusGame game={g.game} />
          </li>
        ))}
      </ul>
    </div>
  );
}
