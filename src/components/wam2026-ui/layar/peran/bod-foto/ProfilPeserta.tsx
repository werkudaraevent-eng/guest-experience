"use client";

import Link from "next/link";
import { useState } from "react";
import { KELOMPOK, PESERTA, cariKelompok } from "../../../data/orang";
import type { IdKelompok, Orang } from "../../../data/types";
import { teks } from "../../../theme/Tema";
import { Avatar, Ikon, LencanaKelompok, Sheet } from "../../../ui";
import { app } from "../../rute";
import { RP } from "../bersama/rute-peran";
import { ChipHanyaBod, KepalaBod } from "./bersama";
import { anggotaUrut, infoProfil } from "./mbti";
import s from "./bod.module.css";

/* 85313 BOD · Profil peserta, per kelompok. Cari nama menyaring 60 peserta; pemilih kelompok membuka sheet. */

function BarisOrang({ o }: { o: Orang }) {
  return (
    <li>
      <Link href={app(`${RP.bodProfil}/${o.id}`)} className={s.barisOrang}>
        <Avatar inisial={o.inisial} nama={o.panggilan} />
        <span className={s.barisTeks}>
          <span className={teks.title}>{o.panggilan}</span>
          <span className={`${teks.bodyS} ${s.redup}`}>{infoProfil(o)}</span>
        </span>
        <Ikon nama="caret-right" className={s.redup} />
      </Link>
    </li>
  );
}

export function ProfilPeserta() {
  const [kelompok, setKelompok] = useState<IdKelompok>("paralayang");
  const [cari, setCari] = useState("");
  const [sheet, setSheet] = useState(false);
  const k = cariKelompok(kelompok);
  const anggota = anggotaUrut(kelompok);
  const kata = cari.trim().toLowerCase();
  const hasil = kata ? PESERTA.filter((o) => o.panggilan.toLowerCase().includes(kata) || o.nama.toLowerCase().includes(kata)) : null;

  return (
    <div className={s.halaman}>
      <KepalaBod judul="Profil peserta" kembaliKe={app(RP.dataBod)} />
      <div className={s.chips}><ChipHanyaBod /></div>
      <label className={s.cari}>
        <Ikon nama="magnifying-glass" />
        <input type="search" placeholder="Cari nama" aria-label="Cari nama" value={cari} onChange={(e) => setCari(e.target.value)} />
      </label>
      {hasil ? (
        hasil.length ? (
          <ul className={s.daftar} aria-label="Hasil cari">{hasil.map((o) => <BarisOrang key={o.id} o={o} />)}</ul>
        ) : (
          <p className={s.kosongCari} role="status">Tidak ada peserta bernama {cari.trim()}.</p>
        )
      ) : (
        <>
          <button type="button" className={s.pilihKelompok} aria-haspopup="dialog" onClick={() => setSheet(true)}>
            <LencanaKelompok kelompok={k} ukuran={32} />
            <span className={s.barisTeks}>
              <span className={teks.title}>Kelompok {k.nama}</span>
              <span className={`${teks.bodyS} ${s.redup}`}>{anggota.length} orang · {k.pimpinan} pimpinan</span>
            </span>
            <Ikon nama="caret-down" className={s.redup} />
          </button>
          <ul className={s.daftar} aria-label={`Anggota Kelompok ${k.nama}`}>
            {anggota.map((o) => <BarisOrang key={o.id} o={o} />)}
          </ul>
        </>
      )}
      <Sheet terbuka={sheet} onTutup={() => setSheet(false)} judul="Pilih kelompok" varian="formulir">
        <div className={s.pilihanSheet}>
          {KELOMPOK.map((x) => (
            <button key={x.id} type="button" aria-pressed={x.id === kelompok} onClick={() => { setKelompok(x.id); setSheet(false); }}>
              <LencanaKelompok kelompok={x} ukuran={32} />
              <span className={`${teks.title} ${s.isiLebar}`}>Kelompok {x.nama}</span>
              {x.id === kelompok ? <Ikon nama="check" /> : null}
            </button>
          ))}
        </div>
      </Sheet>
    </div>
  );
}
