"use client";

import { DATA_BOD } from "../../../data/peran";
import { teks } from "../../../theme/Tema";
import { Banner, Skeleton } from "../../../ui";
import { app } from "../../rute";
import { RP } from "../bersama/rute-peran";
import { BarisIkon, ChipHanyaBod, KepalaBod, type NamaIkon } from "./bersama";
import s from "./bod.module.css";

/* 84724 Data BOD, 85653 memuat (kerangka per bagian), 85709 offline (banner menggantikan chip). */

const TUJUAN: Record<string, { ikon: NamaIkon; rute: string }> = {
  "Klasemen langsung": { ikon: "trophy", rute: RP.bodKlasemen },
  "Skor per game": { ikon: "timer", rute: RP.bodSkor },
  "Kehadiran per sesi": { ikon: "calendar-check", rute: RP.bodKehadiran },
  "Kuesioner peserta": { ikon: "list-checks", rute: RP.bodKuesioner },
  MBTI: { ikon: "users-three", rute: RP.bodMbti },
  "Profil peserta": { ikon: "user", rute: RP.bodProfil },
  "Jejak karbon acara": { ikon: "leaf", rute: RP.bodKarbon },
};

export type KeadaanDataBod = "normal" | "memuat" | "offline";

function KerangkaKartu() {
  return (
    <div className={s.kartu} aria-hidden>
      <Skeleton lebar={80} batang />
      <Skeleton lebar={160} tinggi={32} />
      <Skeleton lebar={240} batang />
    </div>
  );
}
function KerangkaBaris() {
  return (
    <div className={s.kerangkaBaris} aria-hidden>
      <Skeleton lebar={40} tinggi={40} bulat />
      <div className={s.barisKelompokTeks}>
        <Skeleton lebar={160} batang />
        <Skeleton lebar={100} batang />
      </div>
    </div>
  );
}

export function DataBod({ awal = "normal" }: { awal?: KeadaanDataBod }) {
  const d = DATA_BOD;
  return (
    <div className={s.halaman}>
      <KepalaBod judul="Data BOD" kembaliKe={app("")} />
      {awal === "memuat" ? (
        <div role="status" aria-label="Memuat Data BOD" style={{ display: "contents" }}>
          <KerangkaKartu />
          <KerangkaBaris />
          <KerangkaBaris />
          <KerangkaBaris />
          <KerangkaKartu />
        </div>
      ) : (
        <>
          {awal === "offline" ? <Banner jenis="offline">{d.offline}</Banner> : <div className={s.chips}><ChipHanyaBod /></div>}
          <p className={`${teks.bodyS} ${s.redup}`}>{d.teks}</p>
          {d.bagian.map((b) => (
            <section key={b.judul} aria-label={b.judul} style={{ display: "contents" }}>
              <h2 className={s.kicker}>{b.judul}</h2>
              <div className={s.daftar}>
                {b.menu.map((m) => (
                  <BarisIkon key={m.judul} ikon={TUJUAN[m.judul].ikon} judul={m.judul} sub={m.keterangan ?? ""} href={app(TUJUAN[m.judul].rute)} />
                ))}
              </div>
            </section>
          ))}
          <p className={`${teks.bodyS} ${s.redup}`}>{d.catatan}</p>
        </>
      )}
    </div>
  );
}

export const DataBodMemuat = () => <DataBod awal="memuat" />;
export const DataBodOffline = () => <DataBod awal="offline" />;
