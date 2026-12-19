"use client";

import { useState } from "react";
import { KARAOKE_BOBOT, KARAOKE_KRITERIA, KARAOKE_LIVE, KARAOKE_PENILAIAN_BOD } from "../../../data/game-karaoke";
import { cariKelompok } from "../../../data/orang";
import { Ikon, Input, Tombol, TopBar, useToast } from "../../../ui";
import type { PropsLayar } from "../../tipe";
import { app } from "../../rute";
import { RP } from "../bersama/rute-peran";
import { KartuKriteria, Lencana, Pil } from "./Bersama";
import s from "./kendali-a.module.css";

/*
 * Karaoke · B01 Penilaian BOD (75660): tiga slider 0 sampai 100, ketuk cepat 50/70/85/100, kalibrasi yang bisa dilipat,
 * catatan untuk MC, rata-rata dihitung dari tiga nilai, Kirim nilai BOD di kaki lengket.
 */

type Nilai = Record<"vokal" | "aksi" | "kekompakan", number>;

export function PenilaianBodKaraoke(_: PropsLayar) {
  const toast = useToast();
  const B = KARAOKE_PENILAIAN_BOD;
  const kelompok = cariKelompok(B.kelompok);
  const [nilai, setNilai] = useState<Nilai>({ ...B.nilai });
  const [kalibrasiTerbuka, setKalibrasiTerbuka] = useState(true);
  const [catatan, setCatatan] = useState("");
  const [mengirim, setMengirim] = useState(false);
  const rata = Math.round((nilai.vokal + nilai.aksi + nilai.kekompakan) / 3);

  const kirim = () => {
    setMengirim(true);
    window.setTimeout(() => {
      setMengirim(false);
      toast(`Nilai BOD untuk Kelompok ${kelompok.nama} terkirim`);
    }, 400);
  };

  return (
    <div className={s.layar}>
      <TopBar judul="Penilaian BOD" kembaliKe={app(RP.beranda)} />
      <div className={s.isi}>
        <Pil nada="primary" ikonLokal="shield-check">Penilaian BOD · bobot {KARAOKE_BOBOT.bod}%</Pil>

        <section className={s.kartu} aria-label="Penampilan yang dinilai">
          <Pil nada="primary" ikon="timer">Penampilan {KARAOKE_LIVE.urutan} dari 6 · vote dibuka</Pil>
          <div className={s.kartuTim}>
            <Lencana id={B.kelompok} ukuran={48} huruf={18} tampilan />
            <h2 className={s.judulTim}>Kelompok {kelompok.nama}</h2>
          </div>
          <p className={s.teksRedup}>Sisa waktu {KARAOKE_LIVE.sisa} · {KARAOKE_LIVE.suara} dari {KARAOKE_LIVE.penonton} penonton sudah menilai</p>
        </section>

        <section className={s.kartu}>
          <button type="button" className={s.lipat} aria-expanded={kalibrasiTerbuka} aria-controls="kalibrasi-isi" onClick={() => setKalibrasiTerbuka((v) => !v)}>
            Kalibrasi nilaimu sebelumnya
            <Ikon nama="caret-down" />
          </button>
          {kalibrasiTerbuka ? (
            <div id="kalibrasi-isi" className={s.aksi}>
              <ul className={s.chipBaris} aria-label="Nilaimu untuk penampilan sebelumnya">
                {B.kalibrasi.map((k) => (
                  <li key={k.kelompok} className={s.chipNilai}>{cariKelompok(k.kelompok).nama} {k.nilai}</li>
                ))}
              </ul>
              <p className={s.teksRedup}>Hanya kamu yang melihat ini, supaya standarmu sama dari penampilan 1 sampai 6.</p>
            </div>
          ) : null}
        </section>

        {KARAOKE_KRITERIA.map((k) => (
          <KartuKriteria
            key={k.id}
            id={`karaoke-${k.id}`}
            judul={k.judul}
            keterangan={k.keterangan}
            penanda={k.penanda}
            nilai={nilai[k.id as keyof Nilai]}
            onUbah={(n) => setNilai((v) => ({ ...v, [k.id]: n }))}
          />
        ))}

        <Input label="Catatan panggung untuk MC (opsional)" placeholder={B.catatanMc} value={catatan} onChange={(e) => setCatatan(e.target.value)} maxLength={120} />
      </div>

      <div className={s.kaki}>
        <div className={s.rataRata}>
          <span className={s.teksRedup}>Rata-rata nilaimu</span>
          <span className={s.angka28} aria-live="polite">{rata}</span>
        </div>
        <Tombol penuh memuat={mengirim} onClick={kirim}>Kirim nilai BOD</Tombol>
      </div>
    </div>
  );
}
