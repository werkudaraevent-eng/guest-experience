import { GTS_INFO, GTS_LAYAR, GTS_RINGKAS_PARALAYANG_SESI_1 } from "../../../data/game-gts";
import { cariKelompok } from "../../../data/orang";
import { teks } from "../../../theme/Tema";
import { LencanaKelompok, Progres, TombolTautan } from "../../../ui";
import { app } from "../../rute";
import { RUTE_GTS } from "./alur";
import s from "./kartu-beranda-gts.module.css";

/*
 * P01 Beranda, sesi dibuka (73672, catatan 124232): kartu Guess the Spot di Beranda saat sesi dibuka.
 * Hanya komponen; dipasang oleh pemilik Beranda (tidak didaftarkan di registri GTS).
 */
export function KartuBerandaGts() {
  const kelompok = cariKelompok("paralayang");
  const r = GTS_RINGKAS_PARALAYANG_SESI_1;
  return (
    <section className={s.kartu} aria-labelledby="gts-beranda-judul">
      <p className={`${teks.kicker} ${s.redup}`}>GUESS THE SPOT</p>
      <h2 id="gts-beranda-judul" className={teks.heading2}>{GTS_INFO.judul}</h2>
      <p className={`${teks.bodyS} ${s.redup}`}>{GTS_INFO.kartu?.baris[0]}. {GTS_LAYAR.berlangsung.chip}.</p>
      <div className={s.tim}>
        <LencanaKelompok kelompok={kelompok} ukuran={40} />
        <div className={s.timTeks}>
          <p className={teks.title}>Kelompok {kelompok.nama}</p>
          <p className={`${teks.bodyS} ${s.redup}`}>{r.teksBeranda}</p>
        </div>
      </div>
      <Progres nilai={r.selesai / r.yangIkut} label={r.teksBeranda} />
      <TombolTautan penuh href={app(RUTE_GTS.hub)}>Buka game</TombolTautan>
    </section>
  );
}
