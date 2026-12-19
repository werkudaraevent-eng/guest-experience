"use client";

import Link from "next/link";
import { anggotaKelompok, cariKelompok, cariOrang, isPimpinan } from "../../../data/orang";
import { KELOMPOKKU_RANI, RANI_ID } from "../../../data/rani";
import { teks } from "../../../theme/Tema";
import { Avatar, Chip, Ikon, KeadaanKosong, LencanaKelompok, TombolTautan, TopBar } from "../../../ui";
import type { PropsLayar } from "../../tipe";
import { RUTE, app } from "../../rute";
import { IkonLokal } from "./ikon-lokal";
import s from "./profil.module.css";

/*
 * Kelompokku versi peserta. Sumber: halaman 18. [23000] Peserta · Kelompokku, [23091] Belum ditentukan.
 * Anggota dan urutannya dari anggotaKelompok("paralayang"); label Leader, HOD, GM untuk pimpinan.
 */

const BELUM = {
  judul: "Belum ada kelompok",
  isi: "Kelompokmu belum ditentukan. Hubungi panitia supaya kamu dimasukkan ke kelompok.",
  tombol: "Hubungi panitia",
};

function Kelompokku({ belumDitentukan }: { belumDitentukan?: boolean }) {
  if (belumDitentukan) {
    return (
      <>
        <TopBar judul="Kelompokku" kembaliKe={app(RUTE.saya)} />
        <KeadaanKosong
          ikon="users-three"
          judul={BELUM.judul}
          isi={BELUM.isi}
          aksi={<TombolTautan href={app(RUTE.bantuan)}>{BELUM.tombol}</TombolTautan>}
        />
      </>
    );
  }

  const kelompok = cariKelompok(KELOMPOKKU_RANI.kelompok);
  const anggota = anggotaKelompok(KELOMPOKKU_RANI.kelompok);
  const koordinator = KELOMPOKKU_RANI.koordinator ? cariOrang(KELOMPOKKU_RANI.koordinator).nama : KELOMPOKKU_RANI.teksTanpaKoordinator;
  const [misi, bingo] = KELOMPOKKU_RANI.pintasan;

  return (
    <>
      <TopBar judul="Kelompokku" kembaliKe={app(RUTE.saya)} />
      <div className={s.kelompokIsi}>
        <section className={s.kartuKelompok} aria-label="Kelompokmu">
          <LencanaKelompok kelompok={kelompok} ukuran={64} />
          <span className={s.barisTeks}>
            <span className={teks.heading1}>{kelompok.nama}</span>
            <span className={`${teks.bodyS} ${s.redup}`}>{KELOMPOKKU_RANI.sub}</span>
          </span>
        </section>

        <div className={s.koordinator}>
          <span className={teks.label}>KOORDINATOR</span>
          <span className={teks.bodyM}>{koordinator}</span>
        </div>

        <h2 className={teks.heading3}>Anggota</h2>
        <ul className={s.daftar} style={{ listStyle: "none", margin: 0, padding: 0 }}>
          {anggota.map((o) => {
            const kamu = o.id === RANI_ID;
            return (
              <li key={o.id} className={s.anggota}>
                <Avatar inisial={o.inisial} nama={o.nama} />
                <span className={s.anggotaTeks}>
                  <span className={s.namaPeran}>
                    <span className={teks.title}>{kamu ? o.nama : o.panggilan}</span>
                    {!kamu && o.jabatan && isPimpinan(o) ? <Chip>{o.jabatan}</Chip> : null}
                  </span>
                  <span className={`${teks.bodyS} ${s.redup}`}>{o.departemen}</span>
                  {o.catatan ? (
                    <span className={`${teks.bodyS} ${s.status}`}>
                      <Ikon nama="calendar-check" ukuran={16} />
                      {o.catatan}
                    </span>
                  ) : null}
                </span>
                {kamu ? <Chip nada="primary">Kamu</Chip> : null}
              </li>
            );
          })}
        </ul>

        <Link href={app(RUTE.misi)} className={s.pintasan}>
          <Ikon nama="trophy" />
          <span className={s.barisTeks}>
            <span className={teks.title}>{misi.judul}</span>
            <span className={`${teks.bodyS} ${s.redup}`}>{misi.sub}</span>
          </span>
          <Ikon nama="caret-right" className={s.panah} />
        </Link>
        <Link href={app(RUTE.nightBingo)} className={s.pintasan}>
          <IkonLokal nama="grid-nine" />
          <span className={s.barisTeks}>
            <span className={teks.title}>{bingo.judul}</span>
            <span className={`${teks.bodyS} ${s.redup}`}>{bingo.sub}</span>
          </span>
          <Ikon nama="caret-right" className={s.panah} />
        </Link>
      </div>
    </>
  );
}

export const KelompokkuLayar = (_: PropsLayar) => <Kelompokku />;
export const KelompokkuBelumDitentukan = (_: PropsLayar) => <Kelompokku belumDitentukan />;
