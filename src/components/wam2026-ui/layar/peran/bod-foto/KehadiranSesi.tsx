"use client";

import { cariKelompok, cariOrang } from "../../../data/orang";
import { KEHADIRAN_PER_SESI_BOD } from "../../../data/peran";
import { teks } from "../../../theme/Tema";
import { Avatar } from "../../../ui";
import { app } from "../../rute";
import { RP } from "../bersama/rute-peran";
import { Bilah, ChipBod, KepalaBod } from "./bersama";
import s from "./bod.module.css";

/* 84981 BOD · Kehadiran per sesi. Desain menulis Laras di Jodipan; kelompok diambil dari orang.ts (Cangar). */
export function KehadiranSesi() {
  const d = KEHADIRAN_PER_SESI_BOD;
  return (
    <div className={s.halaman}>
      <KepalaBod judul="Kehadiran per sesi" kembaliKe={app(RP.dataBod)} />
      <p className={`${teks.bodyS} ${s.redup}`}>{d.teks}</p>
      {d.sesi.map((sesi) => (
        <section key={sesi.sesi} className={s.kartu} aria-labelledby={`sesi-${sesi.sesi}`}>
          <div className={s.kartuKepala}>
            <h2 id={`sesi-${sesi.sesi}`} className={s.judulKartu}>{sesi.judul}</h2>
            <ChipBod ikon="lock-simple" nada="krem">{sesi.status}</ChipBod>
          </div>
          <p className={`${teks.bodyS} ${s.redup}`}>{sesi.keterangan}</p>
          <p className={s.hitungan}>{sesi.hadir} dari {sesi.total} hadir</p>
          <Bilah nilai={sesi.hadir / sesi.total} label={`${sesi.hadir} dari ${sesi.total} hadir`} />
          <h3 className={s.kicker}>BELUM TERCATAT</h3>
          <ul className={s.daftar}>
            {sesi.belumTercatat.map((id) => {
              const o = cariOrang(id);
              return (
                <li key={id} className={s.barisOrang}>
                  <Avatar inisial={o.inisial} nama={o.panggilan} />
                  <span className={s.barisTeks}>
                    <span className={teks.title}>{o.panggilan}</span>
                    <span className={`${teks.bodyS} ${s.redup}`}>{o.kelompok ? `Kelompok ${cariKelompok(o.kelompok).nama}` : ""}</span>
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
