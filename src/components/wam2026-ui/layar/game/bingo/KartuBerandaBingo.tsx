"use client";

import { BINGO_INFO, BINGO_RINGKAS_PARALAYANG } from "../../../data";
import { teks } from "../../../theme/Tema";
import { Ikon, TombolTautan } from "../../../ui";
import { app } from "../../rute";
import { kotakGaris, papanTahap, RUTE_BINGO } from "./logika";
import { SISA_FRAME } from "./teks-lokal";
import { useSisa } from "./useSisa";
import s from "./kartu-beranda.module.css";

/*
 * 76281 P01 Beranda, papan berjalan: kartu Night Bingo untuk Beranda Hari 2 (catatan 124235: kartu Beranda
 * lain tetap seperti halaman 06). Komponen saja, belum didaftarkan; koordinator memasangnya di Beranda.
 * Papan mini mengikuti keadaan saat Candid Duo menunggu panitia (Baris 1 garis, satu kotak ditinjau).
 */
export function KartuBerandaBingo() {
  const sisa = useSisa(SISA_FRAME.beranda);
  const papan = papanTahap("ditinjau");
  const garis = kotakGaris(papan);
  const k = BINGO_INFO.kartu!;
  const r = BINGO_RINGKAS_PARALAYANG;
  return (
    <section className={s.kartu} aria-labelledby="beranda-bingo-judul">
      <div className={s.status}>
        <span className={`${teks.label} ${s.chip} ${s.berlangsung}`}><Ikon nama="timer" />Sedang berlangsung</span>
        <span className={`${teks.label} ${s.chip} ${s.sisa}`} role="timer" aria-label={`Sisa waktu ${sisa}`}><Ikon nama="clock" />Sisa {sisa}</span>
      </div>
      <p className={`${teks.kicker} ${s.redup}`}>{k.label}</p>
      <div className={s.isi}>
        <div className={s.teks}>
          <h2 id="beranda-bingo-judul" className={teks.heading2}>{k.judul}</h2>
          <p className={`${teks.bodyS} ${s.redup}`}>{r.anggota} anggota</p>
          <p className={teks.bodyS}>{r.teksBeranda}</p>
        </div>
        <div className={s.mini} role="img" aria-label="Papan mini: Baris 1 jadi garis, satu kotak ditinjau">
          {papan.map((x) => (
            <span key={x.misi} data-keadaan={garis.has(x.misi) ? "garis" : x.status === "ditinjau" ? "ditinjau" : "belum"} />
          ))}
        </div>
      </div>
      <TombolTautan penuh href={app(RUTE_BINGO.papanGaris)}>{k.tombol}</TombolTautan>
    </section>
  );
}
