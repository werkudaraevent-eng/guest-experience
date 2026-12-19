"use client";

import { KUIS_INFO, KUIS_JUARA, KUIS_KAMU, KUIS_LAYAR, KUIS_SKOR_AKHIR } from "../../../data/game-kuis";
import { cariKelompok } from "../../../data/orang";
import { teks } from "../../../theme/Tema";
import { TombolTautan } from "../../../ui";
import { RUTE, app } from "../../rute";
import { BarisSyarat, HeaderGame } from "./KuisBersama";
import { angka } from "./logika";
import { TEKS_KUIS } from "./teks-lokal";
import s from "./akhir.module.css";

/*
 * Kuis / Akhir (16648). Podium 3 juara (2, 1, 3), sumbanganmu, juara dan hadiah.
 * Lihat papan skor lengkap membuka Papan skor Kuis (16644); desain belum punya papan skor akhir 18 soal.
 * Pita DRAF tersembunyi di desain.
 */

const ALAS = { 1: 88, 2: 56, 3: 40 } as const;

export function AkhirKuis() {
  const layar = KUIS_LAYAR.selesai;
  const akhir = KUIS_KAMU.akhir;
  const nama = cariKelompok(KUIS_INFO.kelompokContoh ?? "paralayang").nama;
  const juara = [2, 1, 3].map((p) => KUIS_SKOR_AKHIR.find((b) => b.peringkat === p)).filter((b) => b !== undefined);

  return (
    <>
      <HeaderGame
        chip={layar.chip}
        eyebrow={TEKS_KUIS.eyebrowAkhir}
        angkaBesar={String(akhir.peringkat)}
        ringkas={`${nama} di peringkat ${akhir.peringkat} dari ${TEKS_KUIS.jumlahKelompok} kelompok`}
      />
      <div className={s.isi}>
        <ul className={s.podium} aria-label="Tiga juara">
          {juara.map((b) => (
            <li key={b.kelompok} className={s.juara}>
              <span className={teks.titleS}>{cariKelompok(b.kelompok).nama}</span>
              <span className={`${teks.bodyS} ${s.redup}`}>{angka(b.skor)}</span>
              <span className={`${teks.numeralM} ${s.alas}`} data-satu={b.peringkat === 1 || undefined} style={{ height: ALAS[b.peringkat as 1 | 2 | 3] }}>
                <span className={s.hanyaPembaca}>Peringkat </span>
                {b.peringkat}
              </span>
            </li>
          ))}
        </ul>
        <ul className={s.daftar}>
          <BarisSyarat ikon="check-circle" judul={`Sumbanganmu ${angka(akhir.sumbangan)} poin`} isi={`Benar ${akhir.benar} dari ${akhir.dari} soal. Skor tim ${angka(akhir.skorTim)} adalah jumlah skor semua anggota.`} />
          <BarisSyarat ikon="trophy" judul={KUIS_JUARA.teks} isi={KUIS_JUARA.hadiah} />
        </ul>
        <TombolTautan penuh href={app(`${RUTE.kuis}/papan-skor`)}>{layar.tombol}</TombolTautan>
      </div>
    </>
  );
}
