"use client";

import { KELOMPOK, PESERTA } from "../../../data/orang";
import { teks } from "../../../theme/Tema";
import { BarisDaftar } from "../../../ui";
import { app } from "../../rute";
import { RP } from "../bersama/rute-peran";
import { KepalaPanitia } from "./bersama";
import { useToko } from "./toko";
import s from "./km.module.css";

/*
 * Menu panitia versi lama dari Hub (halaman 18 frame 19780, halaman 19 frame 23854).
 * Item ditautkan ke rute area peran (RP).
 */

function Menu({ jenis }: { jenis: "kelompok" | "misi" }) {
  const { antrean } = useToko();
  const jumlahKelompok = new Set(antrean.map((a) => a.kelompok)).size;
  return (
    <>
      <KepalaPanitia />
      <div className={s.isi}>
        <p className={`${teks.bodyM} ${s.redup}`}>Pilih yang mau dikerjakan.</p>
        <BarisDaftar ikon="users-three" judul="Kelompok" info={`${KELOMPOK.length} kelompok · ${PESERTA.length} peserta`} href={app(RP.kelompok)} />
        {jenis === "kelompok" ? (
          <BarisDaftar ikon="sliders-horizontal" judul="Bagi kelompok" info="MBTI, kuesioner, dan pimpinan" href={app(`${RP.kelompok}/bagi`)} />
        ) : (
          <BarisDaftar ikon="check-circle" judul="Persetujuan Misi" info={`${antrean.length} menunggu dari ${jumlahKelompok} kelompok`} href={app(RP.misi)} />
        )}
        <p className={`${teks.bodyS} ${s.menuLain}`}>
          {jenis === "kelompok" ? "Menu panitia lain belum dirancang di batch ini." : "Menu panitia lain belum dirancang."}
        </p>
      </div>
    </>
  );
}

export const MenuKelompok = () => <Menu jenis="kelompok" />;
export const MenuMisi = () => <Menu jenis="misi" />;
