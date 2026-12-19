"use client";

import { ATURAN_MAIN } from "../../../data";
import { teks } from "../../../theme/Tema";
import { TombolTautan } from "../../../ui";
import { RUTE, app } from "../../rute";
import type { PropsLayar } from "../../tipe";
import { BarisSyarat, TopBarMisi, gabung, type IkonMisi } from "./bersama";
import { PISAH } from "./data-lokal";
import s from "./misi.module.css";

/** Ikon per butir seperti desain [24576]. */
export const IKON_ATURAN: IkonMisi[][] = [
  ["users-three", "user", "camera", "hourglass-medium"],
  ["check-circle", "user-focus", "warning", "tag"],
  ["trophy", "arrow-clockwise", "list-checks"],
];

/** Aturan main misi kelompok [24576]. Penanda DRAF tersembunyi di frame aplikasi, jadi tidak ditampilkan. */
export function AturanMain(_: PropsLayar) {
  return (
    <div>
      <TopBarMisi judul="Aturan main" kembaliKe={app(RUTE.misi)} gear />
      <div className={s.kepala}>
        <p className={gabung(teks.kicker, s.kicker2)}>MISI KELOMPOK</p>
        <h2 className={teks.heading1}>{ATURAN_MAIN.judul}</h2>
        <p className={gabung(teks.bodyS, s.redup)}>{ATURAN_MAIN.intro}</p>
      </div>
      {ATURAN_MAIN.bagian.map((b, i) => (
        <section key={b.judul} aria-label={b.judul}>
          <h3 className={gabung(teks.label, s.labelSeksi)}>{`${b.judul}${PISAH}${b.butir.length}`}</h3>
          <ul className={s.daftarPeriksa}>
            {b.butir.map((t, j) => <BarisSyarat key={t.judul} ikon={IKON_ATURAN[i][j]} judul={t.judul} isi={t.isi} />)}
          </ul>
        </section>
      ))}
      <div className={s.bawah}>
        <TombolTautan penuh href={app(RUTE.misi)}>Oke, siap</TombolTautan>
      </div>
    </div>
  );
}
