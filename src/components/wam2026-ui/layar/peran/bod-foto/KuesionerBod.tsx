"use client";

import { KUESIONER_BOD } from "../../../data/peran";
import { teks } from "../../../theme/Tema";
import { KeadaanKosong, TombolTautan } from "../../../ui";
import { app } from "../../rute";
import { RP } from "../bersama/rute-peran";
import { Bilah, ChipHanyaBod, KepalaBod } from "./bersama";
import s from "./bod.module.css";

/* 85060 BOD · Kuesioner peserta, ringkasan; 85821 data belum masuk. Bilah jawaban dibagi jumlah yang mengisi (57). */
export function KuesionerBod({ awal = "normal" }: { awal?: "normal" | "kosong" }) {
  const k = KUESIONER_BOD;
  return (
    <div className={s.halaman}>
      <KepalaBod judul="Kuesioner peserta" kembaliKe={app(RP.dataBod)} />
      <div className={s.chips}><ChipHanyaBod /></div>
      {awal === "kosong" ? (
        <KeadaanKosong ikon="file-text" judul={k.kosong.judul} isi={k.kosong.teks} />
      ) : (
        <>
          <section className={s.sapaan} aria-label="Ringkasan" style={{ gap: 8 }}>
            <p className={s.hitungan}>{k.mengisi} dari {k.total} mengisi</p>
            <Bilah nilai={k.mengisi / k.total} label={`${k.mengisi} dari ${k.total} mengisi`} />
            <p className={`${teks.bodyS} ${s.redup}`}>{k.belum}</p>
          </section>
          {k.pertanyaan.map((p) => (
            <section key={p.tanya} className={s.kartu} aria-label={p.tanya}>
              <h2 className={teks.title}>{p.tanya}</h2>
              {"petunjuk" in p ? <p className={`${teks.bodyS} ${s.redup}`}>{p.petunjuk}</p> : null}
              {p.jawaban.map((j) => (
                <div key={j.label} className={s.sebaran}>
                  <div className={s.sebaranKepala}>
                    <span className={teks.bodyS}>{j.label}</span>
                    <span className={teks.titleS}>{j.jumlah}</span>
                  </div>
                  <Bilah nilai={j.jumlah / k.mengisi} label={`${j.label}: ${j.jumlah} orang`} />
                </div>
              ))}
            </section>
          ))}
          <TombolTautan href={app(RP.bodProfil)} varian="secondary" penuh>{k.aksi}</TombolTautan>
        </>
      )}
    </div>
  );
}

export const KuesionerKosong = () => <KuesionerBod awal="kosong" />;
