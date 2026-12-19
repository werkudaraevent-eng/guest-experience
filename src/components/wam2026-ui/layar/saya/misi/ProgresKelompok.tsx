"use client";

import Link from "next/link";
import { ATURAN_MAIN, PERINGKAT_MISI, RANI_ANGKA, RINCIAN_POIN_PARALAYANG } from "../../../data";
import { teks } from "../../../theme/Tema";
import { Ikon } from "../../../ui";
import { RUTE, app } from "../../rute";
import type { PropsLayar } from "../../tipe";
import { IKON_ATURAN } from "./AturanMain";
import { BarisSyarat, HeaderMisi, gabung } from "./bersama";
import { PISAH } from "./data-lokal";
import s from "./misi.module.css";

/**
 * Progres kelompok, peringkat terkunci [23434]. Dibuka dari kartu kelompok di daftar misi.
 * Baris Tambahan dari panitia dan penanda DRAF tersembunyi di frame; tambahan Paralayang 0.
 */
export function ProgresKelompok(_: PropsLayar) {
  const r = RINCIAN_POIN_PARALAYANG;
  const soal = ATURAN_MAIN.bagian[2];
  return (
    <div>
      <HeaderMisi
        kembaliKe={app(RUTE.misi)}
        chip="Paralayang"
        eyebrow={`SHAPING TOMORROW${PISAH}KELOMPOKMU`}
        angka={String(r.total)}
        ringkas={`${RANI_ANGKA.misiKelompokSelesai} dari ${RANI_ANGKA.misiKelompokTotal} selesai${PISAH}misi mandirimu ${RANI_ANGKA.poinMisiMandiri}`}
      />
      <div className={s.isi}>
        <Link href={app(`${RUTE.misi}/peringkat`)} className={s.kartuKunci}>
          <span className={s.tileKunci} aria-hidden><Ikon nama="lock-simple" /></span>
          <span className={s.kolomSyarat}>
            <span className={teks.titleS}>{PERINGKAT_MISI.judul}</span>
            <span className={gabung(teks.bodyS, s.redup)}>{PERINGKAT_MISI.sub}</span>
          </span>
        </Link>
        <div className={s.rincian}>
          <p className={gabung(teks.label, s.redup)}>RINCIAN POIN PARALAYANG</p>
          <div className={s.barisRincian}><span className={teks.bodyM}>Misi kelompok</span><span className={teks.titleS}>{r.misiKelompok}</span></div>
          {r.tambahanPanitia > 0 ? (
            <div className={s.barisRincian}><span className={teks.bodyM}>Tambahan dari panitia</span><span className={teks.titleS}>+{r.tambahanPanitia}</span></div>
          ) : null}
          <div className={s.garis} aria-hidden />
          <div className={s.barisRincian}><span className={teks.title}>Total poin kelompok</span><span className={teks.title}>{r.total}</span></div>
        </div>
        <p className={gabung(teks.bodyS, s.redup)}>{r.penjelasan}</p>
        <section className={s.seksi} aria-label={soal.judul}>
          <h2 className={gabung(teks.label, s.redup)}>{`${soal.judul}${PISAH}${soal.butir.length}`}</h2>
          <ul className={s.daftarSyarat}>
            {soal.butir.map((b, j) => <BarisSyarat key={b.judul} ikon={IKON_ATURAN[2][j]} judul={b.judul} isi={b.isi} />)}
          </ul>
        </section>
      </div>
    </div>
  );
}
