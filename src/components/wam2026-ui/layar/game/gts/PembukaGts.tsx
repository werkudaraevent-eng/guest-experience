"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { GTS_ATURAN_TINGKAT, GTS_INFO, GTS_TEKS_POIN } from "../../../data/game-gts";
import { teks } from "../../../theme/Tema";
import { Ikon, Tombol, TopBar } from "../../../ui";
import { app } from "../../rute";
import { RUTE_GTS, mulaiSesiBaru } from "./alur";
import s from "./pembuka-gts.module.css";

/*
 * P03 Pembuka sesi (73903) dan P03b rincian poin terbuka (74421). Halaman 20.
 * Lipatan "Lihat rincian poin" membuka tabel target dan poin dari GTS_ATURAN_TINGKAT.
 */

const labelTingkat = (t: (typeof GTS_ATURAN_TINGKAT)[number]) => `${t.tingkat === "bonus" ? "Bonus" : t.tingkat} · ${t.keping} keping`;

export function PembukaGts({ rincianAwal = false }: { rincianAwal?: boolean }) {
  const router = useRouter();
  const [rincian, setRincian] = useState(rincianAwal);
  const idRincian = useId();

  const mulai = () => {
    mulaiSesiBaru();
    router.push(app(RUTE_GTS.susun(1)));
  };

  return (
    <div className={s.layar}>
      <TopBar judul={GTS_INFO.nama} kembaliKe={app(RUTE_GTS.hub)} />
      <div className={s.isi}>
        <div className={s.judul}>
          <p className={`${teks.kicker} ${s.redup}`}>GUESS THE SPOT · SESI 1</p>
          <h2 className={teks.mont28}>{GTS_INFO.judul}</h2>
          <p className={`${teks.bodyM} ${s.redup}`}>{GTS_INFO.ringkas}</p>
        </div>

        <ol className={s.kartu}>
          {GTS_INFO.aturan.map((a, i) => (
            <li key={a} className={s.langkah}>
              <span className={s.nomor} aria-hidden>{i + 1}</span>
              <span className={teks.bodyM}>{a}</span>
            </li>
          ))}
        </ol>

        <section className={`${s.kartu} ${s.poin}`} aria-labelledby="gts-poin">
          <h3 id="gts-poin" className={`${teks.kicker} ${s.redup}`}>POIN</h3>
          <p className={teks.bodyM}>{GTS_TEKS_POIN.ringkas}</p>
          <p className={`${teks.bodyS} ${s.redup}`}>{GTS_TEKS_POIN.catatan}</p>
          <button type="button" className={s.lipatan} aria-expanded={rincian} aria-controls={idRincian} onClick={() => setRincian((r) => !r)}>
            <span className={teks.titleS}>{rincian ? "Sembunyikan rincian poin" : "Lihat rincian poin"}</span>
            <Ikon nama="caret-down" ukuran={20} />
          </button>
          {rincian ? (
            <div id={idRincian} className={s.rincian}>
              <table className={s.tabel}>
                <thead>
                  <tr className={teks.label}>
                    <th scope="col">Tingkat · keping</th>
                    <th scope="col">Target</th>
                    <th scope="col" className={s.kanan}>Susun</th>
                    <th scope="col" className={s.kanan}>Tebak</th>
                  </tr>
                </thead>
                <tbody className={teks.bodyS}>
                  {GTS_ATURAN_TINGKAT.map((a) => (
                    <tr key={String(a.tingkat)}>
                      <th scope="row">{labelTingkat(a)}</th>
                      <td>{a.target}</td>
                      <td className={s.kanan}>{a.susunCepat} / {a.susunLewat}</td>
                      <td className={s.kanan}>{a.tebakBenar}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className={`${teks.bodyS} ${s.redup}`}>{GTS_TEKS_POIN.rincian}</p>
            </div>
          ) : null}
        </section>

        <Tombol penuh onClick={mulai}>Mulai tingkat 1</Tombol>
      </div>
    </div>
  );
}

export const PembukaGtsRingkas = () => <PembukaGts />;
export const PembukaGtsRincian = () => <PembukaGts rincianAwal />;
