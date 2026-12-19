"use client";

import type { TingkatGts } from "../../../data/game-gts";
import { teks } from "../../../theme/Tema";
import { Ikon, TombolTautan } from "../../../ui";
import type { PropsLayar } from "../../tipe";
import { app } from "../../rute";
import { FOTO_TINGKAT, RUTE_GTS, aturanTingkat, denganJawabanRute, hasilTingkat, spotTingkat, totalSampai, useSimpanan } from "./alur";
import { formatWaktu, tingkatBerikut, tingkatDariParam } from "./puzzle";
import s from "./hasil-tingkat-gts.module.css";

/*
 * P07a Hasil tingkat benar (74038), P07b salah (74075), P07c tingkat 4 dengan tawaran bonus (74107). Halaman 20.
 * Poin dihitung dari waktu susun dan jawaban (puzzle.ts), total sesi berjalan sampai tingkat ini.
 */

export function HasilTingkatGts({ tingkat, benarRute = null }: { tingkat: TingkatGts; benarRute?: boolean | null }) {
  const simpanan = denganJawabanRute(useSimpanan(), tingkat, benarRute);
  const h = hasilTingkat(tingkat, simpanan);
  const spot = spotTingkat(tingkat);
  const foto = FOTO_TINGKAT[String(tingkat)];
  const total = totalSampai(tingkat, simpanan);
  const berikut = tingkatBerikut(tingkat);
  const bonus = aturanTingkat("bonus");

  return (
    <div className={s.layar}>
      <p className={`${teks.kicker} ${s.redup}`}>TINGKAT {tingkat} SELESAI</p>

      <div className={s.foto}>
        <img src={foto.src} alt="" width={358} height={200} style={{ objectPosition: foto.posisi }} />
        <span className={`${s.status} ${h.benar ? s.benar : s.salah}`}>
          <Ikon nama={h.benar ? "check" : "x"} />
          <span className={teks.label}>{h.benar ? "Benar" : "Salah"}</span>
        </span>
        <div className={s.pita}>
          <p className={teks.bodyS}>{h.benar ? "Jawabanmu tepat" : `Jawabanmu ${h.dipilih}. Yang benar:`}</p>
          <h1 className={teks.heading2}>{spot.jawaban}</h1>
        </div>
      </div>

      {spot.tahukah ? (
        <section className={s.kartu} aria-labelledby="gts-tahukah">
          <h2 id="gts-tahukah" className={`${teks.kicker} ${s.redup}`}>TAHUKAH KAMU?</h2>
          <p className={`${teks.bodyS} ${s.redup}`}>{spot.tahukah.jenis}</p>
          <p className={teks.bodyM}>{spot.tahukah.teks}</p>
        </section>
      ) : null}

      <section className={s.kartu} aria-labelledby="gts-poin-tingkat">
        <div className={s.kepalaPoin}>
          <h2 id="gts-poin-tingkat" className={`${teks.kicker} ${s.redup}`}>POIN TINGKAT INI</h2>
          <span className={teks.numeralS}>+{h.total}</span>
        </div>
        <dl className={s.rincian}>
          <div className={`${s.baris} ${teks.bodyS}`}>
            <dt>{h.cepat ? "Susun cepat" : "Susun"} · {formatWaktu(h.detik)}</dt>
            <dd>+{h.susun}</dd>
          </div>
          <div className={`${s.baris} ${teks.bodyS}`}>
            <dt>{h.benar ? "Tebak benar" : "Tebak salah"}</dt>
            <dd>+{h.tebak}</dd>
          </div>
          <div className={`${s.baris} ${teks.title}`}>
            <dt>Total sesi</dt>
            <dd>{total}</dd>
          </div>
        </dl>
      </section>

      {tingkat === 4 ? (
        <>
          <TombolTautan penuh href={app(RUTE_GTS.susun("bonus"))}>
            Coba tingkat bonus, {bonus.keping} keping (+{bonus.susunCepat + bonus.tebakBenar})
          </TombolTautan>
          <TombolTautan penuh varian="secondary" href={app(RUTE_GTS.rangkumanTanpaBonus)}>Selesai, lihat hasil sesi</TombolTautan>
        </>
      ) : berikut ? (
        <TombolTautan penuh href={app(RUTE_GTS.susun(berikut))}>
          Lanjut ke tingkat {berikut}, {aturanTingkat(berikut).keping} keping
        </TombolTautan>
      ) : null}
    </div>
  );
}

function tingkatHasil(p: string | undefined): TingkatGts {
  const t = tingkatDariParam(p) ?? 1;
  return t === "bonus" ? 4 : t;
}

/** P07a: `hasil/:tingkat/benar`. */
export function HasilTingkatGtsBenar({ param }: PropsLayar) {
  const t = tingkatHasil(param.tingkat);
  return <HasilTingkatGts key={String(t)} tingkat={t} benarRute />;
}

/** P07b: `hasil/:tingkat/salah`. */
export function HasilTingkatGtsSalah({ param }: PropsLayar) {
  const t = tingkatHasil(param.tingkat);
  return <HasilTingkatGts key={String(t)} tingkat={t} benarRute={false} />;
}

/** P07c: `tawaran-bonus/:jawaban`, selalu tingkat 4. */
export function HasilTingkatGtsTawaranBonus({ param }: PropsLayar) {
  return <HasilTingkatGts tingkat={4} benarRute={param.jawaban === "salah" ? false : true} />;
}
