"use client";

import { teks } from "../../../theme/Tema";
import { Ikon, TopBar } from "../../../ui";
import { app } from "../../rute";
import { RP } from "../bersama/rute-peran";
import { useToko } from "./toko";
import s from "./km.module.css";

/* Panitia · Riwayat perubahan (21055), halaman 18. Perubahan dari layar ini ikut tercatat di atas. */

export function RiwayatPerubahan() {
  const { riwayat } = useToko();
  return (
    <>
      <TopBar judul="Riwayat perubahan" kembaliKe={app(RP.kelompok)} />
      <div className={s.isi}>
        <p className={`${teks.bodyS} ${s.redup}`}>Tiga perubahan terakhir.</p>
        <ul className={s.tabel}>
          {riwayat.slice(0, 3).map((r, i) => (
            <li key={`${r.teks}-${i}`} className={s.riwayat}>
              <span className={s.ikonBulat}><Ikon nama={r.ikon} /></span>
              <span className={s.teks}>
                <span className={teks.titleS}>{r.teks}</span>
                <span className={`${teks.bodyS} ${s.redup}`}>{r.oleh}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
