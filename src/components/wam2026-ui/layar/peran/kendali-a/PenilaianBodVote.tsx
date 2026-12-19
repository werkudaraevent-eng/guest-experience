"use client";

import { useCallback, useState } from "react";
import { VOTE_IDE_TERBAIK, VOTE_SESI } from "../../../data/game-vote";
import { cariKelompok } from "../../../data/orang";
import { IkonTombol, Sheet, Tombol, TopBar, useToast } from "../../../ui";
import type { PropsLayar } from "../../tipe";
import { app } from "../../rute";
import { RP } from "../bersama/rute-peran";
import { KartuKriteria, Lencana, Pil } from "./Bersama";
import s from "./kendali-a.module.css";

/*
 * Vote · P05 Slider kriteria, pemilih BOD, contoh Ide terbaik (108811). Dua slider 0 sampai 100 dengan ketuk cepat,
 * rata-rata dihitung, Kirim penilaian di kaki lengket. Tombol info membuka sheet cara penilaian.
 */

const PENANDA = [50, 70, 85, 100];
const IDE = VOTE_SESI.find((v) => v.id === "ide-terbaik")!;

export function PenilaianBodVote(_: PropsLayar) {
  const toast = useToast();
  const V = VOTE_IDE_TERBAIK;
  const kelompok = cariKelompok(V.kelompok);
  const [nilai, setNilai] = useState<Record<string, number>>(() => Object.fromEntries(V.kriteria.map((k) => [k.id, k.nilai])));
  const [info, setInfo] = useState(false);
  const [mengirim, setMengirim] = useState(false);
  const tutupInfo = useCallback(() => setInfo(false), []);
  const rata = Math.round(V.kriteria.reduce((j, k) => j + nilai[k.id], 0) / V.kriteria.length);

  const kirim = () => {
    setMengirim(true);
    window.setTimeout(() => {
      setMengirim(false);
      toast(`Penilaian Ide Kelompok ${kelompok.nama} terkirim`);
    }, 400);
  };

  return (
    <div className={s.layar}>
      <TopBar judul={IDE.judul} kembaliKe={app(RP.beranda)} aksi={<IkonTombol ikon="info" label="Cara penilaian" onClick={() => setInfo(true)} />} />
      <div className={s.isi}>
        <section className={s.kartu} aria-label="Ide yang dinilai">
          <Pil nada="primary" ikon="timer">{V.ide}</Pil>
          <div className={s.kartuTim}>
            <Lencana id={V.kelompok} ukuran={48} huruf={18} tampilan />
            <h2 className={s.judulTim}>Ide Kelompok {kelompok.nama}</h2>
          </div>
          <p className={s.teksRedup}>Sisa waktu {V.sisa} · BOD {V.bodMenilai} sudah menilai</p>
        </section>

        {V.kriteria.map((k) => (
          <KartuKriteria
            key={k.id}
            id={`ide-${k.id}`}
            judul={k.judul}
            keterangan={k.keterangan}
            penanda={PENANDA}
            nilai={nilai[k.id]}
            onUbah={(n) => setNilai((v) => ({ ...v, [k.id]: n }))}
          />
        ))}
      </div>

      <div className={s.kaki}>
        <div className={s.rataRata}>
          <span className={s.teksRedup}>Rata-rata penilaianmu</span>
          <span className={s.angka28} aria-live="polite">{rata}</span>
        </div>
        <Tombol penuh memuat={mengirim} onClick={kirim}>Kirim penilaian</Tombol>
      </div>

      <Sheet terbuka={info} onTutup={tutupInfo} judul="Cara penilaian" varian="formulir">
        <p className={s.teksRedup}>{IDE.keterangan}</p>
        <ul className={s.daftarSheet}>
          {V.kriteria.map((k) => (
            <li key={k.id} className={s.barisTeks}>
              <span className={s.nama}>{k.judul}</span>
              <span className={s.teksRedup}>{k.keterangan}. Geser 0 sampai 100.</span>
            </li>
          ))}
        </ul>
        <p className={s.teksRedup}>Nilaimu adalah rata-rata semua kriteria.</p>
      </Sheet>
    </div>
  );
}
