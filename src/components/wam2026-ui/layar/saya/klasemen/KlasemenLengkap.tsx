"use client";

import Link from "next/link";
import { KELOMPOK_SAYA, KLASEMEN_FINAL, KLASEMEN_LENGKAP_PESERTA } from "../../../data/klasemen";
import { cariKelompok } from "../../../data/orang";
import { teks } from "../../../theme/Tema";
import { LencanaKelompok, TopBar } from "../../../ui";
import { RUTE, app } from "../../rute";
import { Pesan, Status } from "./bagian";
import { RUMUS_TOTAL_DESAIN, angka, barisRincian, namaKelompok } from "./data-lokal";
import s from "./klasemen.module.css";

/**
 * Frame 79496 · Klasemen P03 lengkap 6 kelompok, final sesudah Grand Reveal.
 * Baris kelompokmu membuka Rapor Kelompokku (79355).
 */
export function KlasemenLengkap() {
  const k = KLASEMEN_LENGKAP_PESERTA;
  return (
    <>
      <TopBar judul="Klasemen WAM" kembaliKe={app(RUTE.saya)} />
      <div className={s.isi}>
        <Status nada="sukses" ikon="check-circle">{k.status}</Status>
        <p className={`${teks.bodyS} ${s.redup}`}>{RUMUS_TOTAL_DESAIN}</p>
        <ol className={s.daftarKlasemen} aria-label="Klasemen 6 kelompok">
          {KLASEMEN_FINAL.map((b) => {
            const saya = b.kelompok === KELOMPOK_SAYA;
            const isi = (
              <>
                <span className={`${teks.heading3} ${s.peringkat}`}>{b.peringkat}</span>
                <LencanaKelompok kelompok={cariKelompok(b.kelompok)} />
                <span className={s.teksBlok}>
                  <span className={teks.title}>{namaKelompok(b.kelompok)}</span>
                  {saya ? <span className={`${teks.label} ${s.penanda}`}>{k.labelKelompokmu}</span> : null}
                  <span className={`${teks.bodyS} ${s.redup} ${s.rincianSkor}`}>
                    {barisRincian(b.skor).map((t) => <span key={t}>{t}</span>)}
                  </span>
                </span>
                <span className={`${teks.title} ${s.poin}`}>{angka(b.total)}</span>
              </>
            );
            return (
              <li key={b.kelompok}>
                {saya ? (
                  <Link href={app(`${RUTE.klasemen}/rapor`)} className={s.barisKlasemen} data-saya="true" aria-label={`${namaKelompok(b.kelompok)}, kelompokmu, peringkat ${b.peringkat}, total ${angka(b.total)} poin. Buka Rapor Kelompokku`}>
                    {isi}
                  </Link>
                ) : (
                  <div className={s.barisKlasemen}>{isi}</div>
                )}
              </li>
            );
          })}
        </ol>
        <Pesan ikon="trophy">{k.hadiah}</Pesan>
      </div>
    </>
  );
}
