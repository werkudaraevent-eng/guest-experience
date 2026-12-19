"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { KELOMPOK, PESERTA } from "../../../data/orang";
import { teks } from "../../../theme/Tema";
import { Ikon, Switch, Tombol, TopBar } from "../../../ui";
import { app } from "../../rute";
import { RP } from "../bersama/rute-peran";
import { DASAR_PEMBAGIAN } from "./data-lokal";
import s from "./km.module.css";

/* Panitia · Bagi kelompok · Dasar pembagian (72870), halaman 18. */

export function BagiKelompok() {
  const router = useRouter();
  const [nyala, setNyala] = useState<Record<string, boolean>>(() => Object.fromEntries(DASAR_PEMBAGIAN.map((d) => [d.id, true])));
  const perKelompok = PESERTA.length / KELOMPOK.length;
  return (
    <>
      <TopBar judul="Bagi kelompok" kembaliKe={app(`${RP.kelompok}/menu`)} />
      <div className={s.isi}>
        <p className={teks.bodyM}>
          Pilih dasar pembagian. Sistem menyebar {PESERTA.length} peserta ke {KELOMPOK.length} kelompok berisi {perKelompok} orang.
        </p>
        <h2 className={s.subjudul}>Dasar pembagian</h2>
        <ul className={s.tabel}>
          {DASAR_PEMBAGIAN.map((d) => (
            <li key={d.id} className={s.saklar}>
              <span className={s.teks}>
                <span className={teks.title}>{d.judul}</span>
                <span className={`${teks.bodyS} ${s.redup}`}>{d.info}</span>
              </span>
              <Switch nyala={nyala[d.id]} onUbah={(v) => setNyala((n) => ({ ...n, [d.id]: v }))} label={d.judul} />
            </li>
          ))}
        </ul>
        <p className={`${s.kotak} ${s.kotakLebar}`}>
          <Ikon nama="info" className={s.kotakIkon} />
          <span>Pimpinan disebar rata. Kalau GM, HOD, atau Leader rapat dan tidak ikut game, tiap kelompok tetap seimbang. BOD di luar kelompok.</span>
        </p>
        <Tombol penuh onClick={() => router.push(app(`${RP.kelompok}/bagi/pratinjau`))}>Bagi otomatis</Tombol>
      </div>
    </>
  );
}
