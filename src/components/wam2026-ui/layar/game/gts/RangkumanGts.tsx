"use client";

import { GTS_LAYAR, type TingkatGts } from "../../../data/game-gts";
import { teks } from "../../../theme/Tema";
import { Ikon, TombolTautan } from "../../../ui";
import { app } from "../../rute";
import { RUTE_GTS, hasilTingkat, sudahMain, useSimpanan } from "./alur";
import { formatWaktu, totalSesi } from "./puzzle";
import s from "./rangkuman-gts.module.css";

/*
 * P08a Rangkuman sesi dengan bonus (74141) dan P08b tanpa bonus (74354). Halaman 20.
 * Total = tingkat 1 sampai 4, ditambah bonus bila dimainkan ("poin, termasuk bonus +50").
 */

export function RangkumanGts({ tanpaBonus = false }: { tanpaBonus?: boolean }) {
  const simpanan = useSimpanan();
  const adaSimpanan = Object.keys(simpanan.jawaban).length > 0;
  // Tanpa main demo (masuk dari indeks): pakai hasil Rani di data, termasuk bonus.
  const pakaiBonus = !tanpaBonus && (adaSimpanan ? sudahMain("bonus", simpanan) : true);
  const daftar: TingkatGts[] = pakaiBonus ? [1, 2, 3, 4, "bonus"] : [1, 2, 3, 4];
  const hasil = daftar.map((t) => hasilTingkat(t, simpanan));
  const jumlah = totalSesi(hasil);

  return (
    <div className={s.layar}>
      <div className={s.judul}>
        <p className={`${teks.kicker} ${s.redup}`}>{GTS_LAYAR.selesai.chip}</p>
        <h1 className={teks.mont28}>{GTS_LAYAR.selesai.judul}</h1>
      </div>

      <div className={s.kartu}>
        <p className={s.angka}>
          <span className={teks.numeralM}>{jumlah.total}</span>
          <span className={`${teks.bodyS} ${s.redup}`}>{pakaiBonus ? `poin, termasuk bonus +${jumlah.bonus}` : "poin"}</span>
        </p>
      </div>

      <div className={`${s.kartu} ${s.kartuTabel}`}>
        <table className={s.tabel}>
          <thead className={teks.label}>
            <tr>
              <th scope="col">Tingkat</th>
              <th scope="col">Waktu</th>
              <th scope="col" className={s.kanan}>Susun</th>
              <th scope="col" className={s.kanan}>Tebak</th>
            </tr>
          </thead>
          <tbody className={teks.bodyS}>
            {hasil.map((h) => (
              <tr key={String(h.tingkat)}>
                <th scope="row">{h.tingkat === "bonus" ? "Bonus" : h.tingkat} · {h.keping} keping</th>
                <td>{formatWaktu(h.detik)}</td>
                <td className={s.kanan}>{h.susun}</td>
                <td className={s.kanan}>{h.tebak}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className={s.status} role="status">
        <Ikon nama="check-circle" ukuran={20} />
        <span className={teks.title}>{GTS_LAYAR.selesai.teks}</span>
      </p>

      <TombolTautan penuh varian="secondary" href={app(RUTE_GTS.hub)}>{GTS_LAYAR.selesai.tombol}</TombolTautan>
    </div>
  );
}

export const RangkumanGtsDenganBonus = () => <RangkumanGts />;
export const RangkumanGtsTanpaBonus = () => <RangkumanGts tanpaBonus />;
