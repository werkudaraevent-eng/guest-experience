"use client";

import { useRouter } from "next/navigation";
import { KUIS_INFO } from "../../../data/game-kuis";
import { teks } from "../../../theme/Tema";
import { Tombol } from "../../../ui";
import { RUTE, app } from "../../rute";
import { BarisSyarat, TopBarKuis } from "./KuisBersama";
import { IKON_ATURAN, TEKS_KUIS } from "./teks-lokal";
import s from "./aturan-main.module.css";

/*
 * Kuis / Aturan main (16653). Enam butir aturan dari KUIS_INFO.aturan ("Judul. Isi").
 * Pita DRAF di tiap butir tersembunyi di desain (catatan 124231), jadi tidak ditampilkan.
 */

function pisah(butir: string): { judul: string; isi: string } {
  const i = butir.indexOf(". ");
  return i < 0 ? { judul: butir, isi: "" } : { judul: butir.slice(0, i), isi: butir.slice(i + 2) };
}

export function AturanMainKuis() {
  const router = useRouter();
  return (
    <div className={s.layar}>
      <TopBarKuis judul={KUIS_INFO.judul} />
      <div className={s.kepala}>
        <p className={`${teks.kicker} ${s.redup}`}>{TEKS_KUIS.kickerAturan}</p>
        <h2 className={teks.heading1}>{KUIS_INFO.judul}</h2>
        <p className={`${teks.bodyS} ${s.redup}`}>{KUIS_INFO.ringkas}</p>
      </div>
      <ul className={s.daftar}>
        {KUIS_INFO.aturan.map((butir, i) => {
          const { judul, isi } = pisah(butir);
          return <BarisSyarat key={judul} ikon={IKON_ATURAN[i] ?? "info"} judul={judul} isi={isi} />;
        })}
      </ul>
      <div className={s.aksi}>
        <Tombol penuh onClick={() => router.push(app(RUTE.kuis))}>{TEKS_KUIS.okeSiap}</Tombol>
      </div>
    </div>
  );
}
