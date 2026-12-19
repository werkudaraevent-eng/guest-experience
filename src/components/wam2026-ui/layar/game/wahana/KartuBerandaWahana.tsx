"use client";

import { cariKelompok } from "../../../data/orang";
import { WAHANA_ATURAN, WAHANA_INFO, WAHANA_LAYAR } from "../../../data/game-wahana";
import { teks } from "../../../theme/Tema";
import { Ikon, TombolTautan } from "../../../ui";
import { app } from "../../rute";
import { KARTU_WAHANA, KELOMPOK_DEMO, cariWahana, hitungSkor, slotSaya } from "./logika";
import { RUTE_WAHANA } from "./rute-wahana";
import { RINGKAS_BERANDA, TEKS } from "./teks-lokal";
import { useWahana } from "./toko";
import s from "./kartu-beranda-wahana.module.css";

/**
 * Kartu Beranda saat tantangan Wahana berjalan (P01 77679, catatan 124236: kartu Beranda lain tetap
 * seperti halaman 06). Tidak didaftarkan sebagai layar; Beranda milik area peserta-inti.
 * Angka mengikuti keadaan demo Wahana (413 lalu 443 sesudah foto sah).
 */
export function KartuBerandaWahana() {
  const k = useWahana();
  const skor = hitungSkor(k);
  const slot = slotSaya(k);
  const kelompok = cariKelompok(KELOMPOK_DEMO);
  return (
    <section className={s.kartu} aria-label={WAHANA_INFO.nama}>
      <div className={s.status}>
        <span className={`${s.chip} ${s.berlangsung}`}><Ikon nama="timer" /><span className={teks.label}>{WAHANA_LAYAR.berlangsung.chip}</span></span>
        <span className={`${s.chip} ${s.tutup}`}><Ikon nama="clock" /><span className={teks.label}>{KARTU_WAHANA.sisa}</span></span>
      </div>
      <p className={`${teks.kicker} ${s.redup}`}>{TEKS.eyebrowBeranda}</p>
      <h2 className={teks.heading2}>Kelompok {kelompok.nama}</h2>
      <p className={s.skor}>
        <span className={teks.numeralL}>{skor.skorTim}</span>
        <span className={`${teks.bodyS} ${s.redup}`}>{TEKS.poinTim}</span>
      </p>
      <p className={`${teks.bodyS} ${s.redup}`}>{RINGKAS_BERANDA(skor.wahanaSah, skor.rataRata, WAHANA_ATURAN.bonusJelajah)}</p>
      {slot ? <p className={`${teks.bodyS} ${s.slotmu}`}>{TEKS.slotSekarang(cariWahana(slot).nama)}</p> : null}
      <TombolTautan href={app(RUTE_WAHANA.daftar)} penuh>{KARTU_WAHANA.tombol}</TombolTautan>
    </section>
  );
}
