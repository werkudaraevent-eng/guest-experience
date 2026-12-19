"use client";

import { cariOrang } from "../../../data/orang";
import { BERANDA_PANITIA } from "../../../data/peran";
import { rentangJam, sapaan, selesaiEfektif, sesiBerikutnya, sesiSekarang } from "../../../data/keadaan";
import type { Sesi } from "../../../data/types";
import { useDemo } from "../../../shell/Demo";
import { Ikon, TombolTautan } from "../../../ui";
import { app } from "../../rute";
import { RP } from "../bersama/rute-peran";
import { ChipLokal } from "./Bagian";
import s from "./panitia-inti.module.css";

/*
 * Frame 85978 "Beranda · Panitia" (halaman 29). Desain memakai Rani; panitia demo = Reza (data/peran.ts).
 * Kartu Sedang berjalan dan Berikutnya mengikuti jam demo (data/keadaan.ts).
 */

const jam = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, "0")}.${String(m % 60).padStart(2, "0")}`;

function keterangan(sesi: Sesi, simpan: { sesi: string; keterangan: string }): string {
  if (sesi.id === simpan.sesi) return simpan.keterangan;
  const rentang = sesi.selesai ? rentangJam(sesi) : `${sesi.mulai} sampai ${jam(selesaiEfektif(sesi))}`;
  return `${rentang} · ${sesi.tempat}`;
}

export function BerandaPanitia() {
  const { keadaan, hari } = useDemo();
  const b = BERANDA_PANITIA;
  const orang = cariOrang(b.orang);
  const sekarang = sesiSekarang(keadaan);
  const berikut = sesiBerikutnya(keadaan);

  return (
    <div className={s.layar} data-atas="rapat">
      <section className={s.sapaan}>
        <p className={s.kicker}>{sapaan(keadaan)}</p>
        <div className={s.namaPeran}>
          <h1 className={s.nama}>{orang.panggilan}</h1>
          <ChipLokal nada="primary" ikon="graduation-cap">Panitia</ChipLokal>
        </div>
        <p className={s.teksInfo}>{hari.tanggal} · Kota Batu</p>
      </section>

      <section className={s.kartu} data-isi="padat" aria-label="Kamu panitia">
        <div className={s.kepalaPanitia}>
          <span className={s.ikonKotak} aria-hidden><Ikon nama="users-three" /></span>
          <div className={s.barisTeks}>
            <p className={s.judulKartuKecil}>{b.kartu.judul}</p>
            <p className={s.teksInfo}>{b.kartu.keterangan}</p>
          </div>
        </div>
        <TombolTautan href={app(RP.hub)} penuh>{b.kartu.aksi}</TombolTautan>
      </section>

      {sekarang ? (
        <section className={s.kartu} data-isi="sesi" aria-label="Sedang berjalan">
          <p className={s.kicker}>SEDANG BERJALAN</p>
          <h2 className={s.judulKartuKecil}>{sekarang.judul}</h2>
          <p className={s.teksInfo}>{keterangan(sekarang, b.sedangBerjalan)}</p>
          <div className={s.deretChip}>
            <ChipLokal nada="primary" ikon="timer">Sedang berlangsung</ChipLokal>
            {sekarang.absen ? <ChipLokal nada="sukses" ikon="check-circle">Absen menyala</ChipLokal> : null}
          </div>
        </section>
      ) : null}

      {berikut ? (
        <section className={s.kartu} data-isi="ringkas" aria-label="Berikutnya">
          <p className={s.kicker}>BERIKUTNYA</p>
          <h2 className={s.judulKartuKecil}>{berikut.judul}</h2>
          <p className={s.teksInfo}>{keterangan(berikut, b.berikutnya)}</p>
        </section>
      ) : null}
    </div>
  );
}
