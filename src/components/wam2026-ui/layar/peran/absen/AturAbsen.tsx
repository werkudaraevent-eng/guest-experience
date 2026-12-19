"use client";

import { useState } from "react";
import { ATUR_ABSEN } from "../../../data/peran";
import { Switch, TombolTautan } from "../../../ui";
import { app } from "../../rute";
import { RP } from "../bersama/rute-peran";
import { KepalaAbsen } from "./AbsenSesi";
import s from "./absen.module.css";

/*
 * 124145 Absen sesi · Atur absen per sesi (halaman 29). Switch per sesi menyalakan atau mematikan absen;
 * kartu ABSEN AKTIF mengikuti sesi pertama yang menyala dan membuka layar absen tablet.
 */
export function AturAbsen() {
  const [nyala, setNyala] = useState<Record<string, boolean>>(() => Object.fromEntries(ATUR_ABSEN.sesi.map((x) => [x.sesi, x.absen])));
  const aktif = ATUR_ABSEN.sesi.find((x) => nyala[x.sesi]);
  const keteranganAktif = aktif ? (aktif.sesi === ATUR_ABSEN.aktif.sesi ? ATUR_ABSEN.aktif.keterangan : aktif.keterangan) : "";

  return (
    <div className={s.layar} data-atur="true">
      <KepalaAbsen judul="Atur absen" kembaliKe={app(RP.absen)} />
      {aktif ? (
        <section className={s.kartuAktif} aria-label="Absen aktif">
          <p className={s.kicker}>ABSEN AKTIF</p>
          <div className={s.teks}>
            <h2 className={s.nama}>{aktif.judul}</h2>
            <p className={s.info}>{keteranganAktif}</p>
          </div>
          <TombolTautan penuh href={app(RP.absenTablet)}>{ATUR_ABSEN.aktif.aksi}</TombolTautan>
        </section>
      ) : null}
      <h2 className={s.kickerLuar}>{ATUR_ABSEN.label}</h2>
      <ul className={s.daftar} aria-label={ATUR_ABSEN.label}>
        {ATUR_ABSEN.sesi.map((x) => (
          <li key={x.sesi} className={s.barisSesi}>
            <span className={s.teks}>
              <span className={s.nama}>{x.judul}</span>
              <span className={s.info}>{x.keterangan}</span>
            </span>
            <Switch nyala={nyala[x.sesi]} onUbah={(v) => setNyala((n) => ({ ...n, [x.sesi]: v }))} label={`Absen ${x.judul}`} />
          </li>
        ))}
      </ul>
      <p className={s.info}>{ATUR_ABSEN.catatan}</p>
    </div>
  );
}
