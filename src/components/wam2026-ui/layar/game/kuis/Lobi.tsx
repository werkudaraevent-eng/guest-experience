"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { KUIS_INFO, KUIS_KAMU, KUIS_LAYAR } from "../../../data/game-kuis";
import { cariKelompok } from "../../../data/orang";
import { teks } from "../../../theme/Tema";
import { TombolTautan } from "../../../ui";
import { RUTE, app } from "../../rute";
import { BarisSyarat, HeaderGame } from "./KuisBersama";
import { CARA_MENILAI, TEKS_KUIS } from "./teks-lokal";
import s from "./lobi.module.css";

/** Jeda tiruan sampai MC memulai kuis di layar besar, lalu soal tampil sendiri. */
export const JEDA_MULAI_MS = 6000;

/*
 * Kuis / Lobi (16449). Peserta menunggu MC; tidak ada tombol mulai di desain, jadi soal 7 terbuka
 * sendiri sesudah jeda tiruan. Pita DRAF di Cara menilai tersembunyi di desain.
 */
export function LobiKuis() {
  const router = useRouter();
  const layar = KUIS_LAYAR["belum-dibuka"];
  const kelompok = cariKelompok(KUIS_INFO.kelompokContoh ?? "paralayang");

  useEffect(() => {
    const t = setTimeout(() => router.push(app(`${RUTE.kuis}/soal`)), JEDA_MULAI_MS);
    return () => clearTimeout(t);
  }, [router]);

  return (
    <>
      <HeaderGame chip={layar.chip} eyebrow={TEKS_KUIS.eyebrowLobi} angkaBesar={layar.judul ?? "Lobi"} ringkas={layar.teks} />
      <div className={s.isi}>
        <section className={s.kamu} aria-label={TEKS_KUIS.kelompokmu}>
          <p className={`${teks.label} ${s.redup}`}>{TEKS_KUIS.kelompokmu}</p>
          <p className={teks.heading2}>{kelompok.nama}</p>
          <p className={`${teks.bodyS} ${s.redup}`}>{KUIS_KAMU.lobi.timMasuk}</p>
        </section>
        <section className={s.nilai} aria-labelledby="kuis-cara-menilai">
          <h2 id="kuis-cara-menilai" className={teks.heading3}>{TEKS_KUIS.caraMenilai}</h2>
          <ul className={s.daftar}>
            {CARA_MENILAI.map((c) => <BarisSyarat key={c.judul} ikon={c.ikon} judul={c.judul} isi={c.isi} />)}
          </ul>
        </section>
        <TombolTautan varian="quiet" penuh href={app(`${RUTE.kuis}/aturan-main`)}>{layar.tombol}</TombolTautan>
      </div>
    </>
  );
}
