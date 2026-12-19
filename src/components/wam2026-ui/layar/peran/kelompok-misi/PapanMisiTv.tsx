"use client";

import { PAPAN_MISI, MISI_KELOMPOK } from "../../../data/misi";
import { app } from "../../rute";
import { LayarLebar } from "../bersama/LayarLebar";
import { RP } from "../bersama/rute-peran";
import { JALUR_BAR_TV, LEBAR_BAR_TV } from "./data-lokal";
import { useToko } from "./toko";
import s from "./km.module.css";

/*
 * TV · Papan Misi kelompok (24262), halaman 19. Desain 1280 x 720: isi disusun pada ukuran desain lalu
 * diskalakan 1,5 supaya mengisi kanvas TV 1920 x 1080 dari LayarLebar (rasio sama 16:9).
 */

export function PapanMisiTv() {
  const toko = useToko();
  const total = MISI_KELOMPOK.length;
  return (
    <LayarLebar jenis="tv" label="Papan Misi kelompok" gelap kembaliKe={app(`${RP.misi}/menu`)}>
      <div className={s.tv}>
        <header className={s.tvKepala}>
          <div className={s.tvJudul}>
            <p className={s.tvKicker}>{PAPAN_MISI.label}</p>
            <h1 className={s.tvH1}>{PAPAN_MISI.judul}</h1>
          </div>
          <p className={s.tvRingkas}>{PAPAN_MISI.keterangan}{"\n"}{PAPAN_MISI.ringkas}</p>
        </header>
        <ul className={s.tvBaris}>
          {PAPAN_MISI.baris.map((b) => (
            <li key={b.kelompok}>
              <span className={s.tvNama}>{toko.nama[b.kelompok]}</span>
              <span className={s.tvMisi}>{b.misiSelesai} dari {total} misi{b.tambahan ? `  ·  tambahan +${b.tambahan}` : ""}</span>
              <span
                className={s.tvJalur}
                role="progressbar"
                aria-label={`Kemajuan misi ${toko.nama[b.kelompok]}`}
                aria-valuemin={0}
                aria-valuemax={total}
                aria-valuenow={b.misiSelesai}
              >
                <span style={{ width: `${(LEBAR_BAR_TV[b.kelompok] / JALUR_BAR_TV) * 100}%` }} />
              </span>
            </li>
          ))}
        </ul>
        <p className={s.tvCatatan}>{PAPAN_MISI.catatan}  Diperbarui {PAPAN_MISI.diperbarui}</p>
      </div>
    </LayarLebar>
  );
}
