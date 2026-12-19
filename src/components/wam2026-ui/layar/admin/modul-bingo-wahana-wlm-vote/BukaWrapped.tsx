"use client";

import { useState } from "react";
import { WRAPPED_ADMIN, WRAPPED_RANI } from "../../../data/wrapped";
import { teks } from "../../../theme/Tema";
import { Chip, Switch } from "../../../ui/dasar";
import type { PropsLayar } from "../../tipe";
import { HalamanKelola, KartuAdmin, TAB_MODUL_ACARA, useKeadaanDemo } from "../bersama/Kerangka";
import s from "./buka-wrapped.module.css";

/*
 * Admin Buka Wrapped (12441, desain 27). Saklar membuka WAM Wrapped untuk peserta, angka peserta yang ikut,
 * dan pratinjau kartu pembuka Rani (11642). Saklar hanya mengubah state lokal; tidak ada yang dikirim.
 * Pratinjau memakai gambar kartu pembuka yang sudah ada (public/dev/wam2026-ui/wrapped/), diperkecil setengah.
 * Keadaan demo: ?keadaan=dibuka menyalakan saklar.
 */

const gabung = (...x: (string | false | undefined | null)[]) => x.filter(Boolean).join(" ");
const ASET = "/dev/wam2026-ui/wrapped/";
const PEMBUKA = WRAPPED_RANI.find((k) => k.jenis === "pembuka")!;

export function BukaWrapped(_: PropsLayar) {
  const w = WRAPPED_ADMIN;
  const keadaan = useKeadaanDemo();
  const [ubah, setUbah] = useState<boolean | null>(null);
  const dibuka = ubah ?? keadaan === "dibuka";
  const [wam, wrapped] = PEMBUKA.judul.split("\n");

  return (
    <HalamanKelola remah={["WAM", "Untuk peserta", "Modul acara", w.judul]} judul={w.judul} keterangan={w.teks} tab={TAB_MODUL_ACARA}>
      <div className={s.dua}>
        <KartuAdmin className={s.kartuSaklar} aria-labelledby="judul-saklar-wrapped">
          <div className={s.saklar}>
            <div className={s.saklarTeks}>
              <h2 id="judul-saklar-wrapped" className={teks.heading2}>{w.sakelar}</h2>
              <p className={gabung(teks.bodyS, s.redup)}>{w.teksSakelar}</p>
            </div>
            <Switch nyala={dibuka} onUbah={setUbah} label={w.sakelar} />
          </div>
          <div aria-live="polite">
            {dibuka ? <Chip nada="sukses" ikon="check-circle">Sudah dibuka</Chip> : <Chip>{w.status}</Chip>}
          </div>
          <dl className={s.angka}>
            <div className={s.angkaSel}>
              <dt className={gabung(teks.titleS, s.redup)}>Peserta</dt>
              <dd className={teks.numeralM}>{w.peserta}</dd>
            </div>
            <div className={s.angkaSel}>
              <dt className={gabung(teks.titleS, s.redup)}>Ikut</dt>
              <dd className={gabung(teks.numeralM, s.ikut)}>{w.ikut}</dd>
            </div>
            <div className={s.angkaSel}>
              <dt className={gabung(teks.titleS, s.redup)}>Tidak ikut</dt>
              <dd className={teks.numeralM}>{w.tidakIkut}</dd>
            </div>
          </dl>
          <p className={gabung(teks.bodyS, s.redup)}>{w.catatan}</p>
        </KartuAdmin>

        <KartuAdmin className={s.kartuPratinjau} aria-labelledby="judul-pratinjau-wrapped">
          <div className={s.ponsel} role="img" aria-label={`Pratinjau kartu pembuka WAM Wrapped untuk ${PEMBUKA.teks[0]}`}>
            <div className={s.kanvas} aria-hidden>
              <img className={s.latar} src={`${ASET}kv-pembuka.jpg`} alt="" width={390} height={844} />
              <span className={s.scrim} />
              <div className={s.lapis}>
                <p className={s.kicker}>{PEMBUKA.label}</p>
                <p className={s.judulWam}>{wam}</p>
                <p className={s.judulWrapped}>{wrapped}</p>
                <p className={s.nama}>{PEMBUKA.teks[0]}</p>
                <p className={s.kalimat}>{PEMBUKA.teks[1]}</p>
                <img className={s.lockup} src={`${ASET}lockup-2026.png`} alt="" width={390} height={191} />
                <p className={s.petunjuk}>{PEMBUKA.aksi?.[0]}</p>
              </div>
            </div>
          </div>
          <div className={s.pratinjauTeks}>
            <p className={gabung(teks.titleS, s.redup)}>{w.pratinjau.label}</p>
            <h2 id="judul-pratinjau-wrapped" className={teks.heading2}>{w.pratinjau.judul}</h2>
            <p className={gabung(teks.bodyS, s.redup)}>{w.pratinjau.teks}</p>
          </div>
        </KartuAdmin>
      </div>
    </HalamanKelola>
  );
}
