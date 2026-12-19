"use client";

import { useState } from "react";
import { teks } from "../../../theme/Tema";
import { Ikon, Tombol, useToast, type IconName } from "../../../ui";
import type { PropsLayar } from "../../tipe";
import { TopBarMisi, gabung } from "./bersama";
import { cariMisi, cariOrang } from "./data-lokal";
import s from "./misi.module.css";

type Pengajuan = "cocok" | "diajukan" | "sudah";
type KartuFoto = { id: string; misi: string; ikon: IconName; isi: string; keadaan: Pengajuan; dariku: boolean };

/* Teks kartu persis frame [23379]. Nama dari data/orang.ts, judul dan poin dari data/misi.ts. */
const tiga = cariMisi("tiga-kelompok")!;
const KARTU_AWAL: KartuFoto[] = [
  { id: "fotomu-0812", misi: tiga.judul, ikon: "camera", keadaan: "cocok", dariku: true, isi: `Fotomu 08.12 mungkin cocok. +${tiga.poin} poin untuk Paralayang.` },
  { id: "raka-pagi", misi: cariMisi("pagi-sejuk")!.judul, ikon: "hourglass-medium", keadaan: "diajukan", dariku: false, isi: `Foto ${cariOrang("raka").panggilan} diajukan otomatis untuk Paralayang. Menunggu dicek panitia.` },
  { id: "nanda-sate", misi: cariMisi("sate-pertama")!.judul, ikon: "camera", keadaan: "sudah", dariku: false, isi: `Foto ${cariOrang("nanda").panggilan} cocok, tetapi misi ini sudah diajukan ${cariOrang("dimas").panggilan}.` },
];

const CHIP: Record<Pengajuan, { label: string; kelas: string }> = {
  cocok: { label: "Mungkin cocok", kelas: s.chipCocok },
  diajukan: { label: "Diajukan", kelas: s.chipDiajukan },
  sudah: { label: "Sudah", kelas: s.chipSudah },
};

/** Misi kelompok, Dari fotomu dan dari foto kelompok [23379]. Ajukan, Abaikan, dan Tarik berfungsi di sesi demo. */
export function DariFoto(_: PropsLayar) {
  const toast = useToast();
  const [kartu, setKartu] = useState(KARTU_AWAL);
  const ubah = (id: string, keadaan: Pengajuan) => setKartu((k) => k.map((x) => (x.id === id ? { ...x, keadaan } : x)));
  const abaikan = (k: KartuFoto) => { setKartu((d) => d.filter((x) => x.id !== k.id)); toast("Foto diabaikan", "info"); };

  const render = (k: KartuFoto) => (
    <article key={k.id} className={s.kartuFoto}>
      <div className={s.isiFoto}>
        <span className={s.ikonFoto} aria-hidden><Ikon nama={k.ikon} /></span>
        <div className={s.teksFoto}>
          <h3 className={teks.titleS}>{k.misi}</h3>
          <p className={gabung(teks.bodyS, s.redup)}>{k.isi}</p>
        </div>
        <span className={gabung(teks.label, s.chipFoto, CHIP[k.keadaan].kelas)}>{CHIP[k.keadaan].label}</span>
      </div>
      {k.keadaan === "cocok" ? (
        <div className={s.aksiFoto}>
          <Tombol onClick={() => { ubah(k.id, "diajukan"); toast("Diajukan untuk Paralayang", "sukses"); }}>Ajukan</Tombol>
          <Tombol varian="quiet" onClick={() => abaikan(k)}>Abaikan</Tombol>
        </div>
      ) : k.keadaan === "diajukan" ? (
        <Tombol varian="secondary" penuh onClick={() => { ubah(k.id, "cocok"); toast("Pengajuan ditarik", "info"); }}>Tarik</Tombol>
      ) : (
        <Tombol varian="quiet" penuh onClick={() => abaikan(k)}>Abaikan</Tombol>
      )}
    </article>
  );

  const dariku = kartu.filter((k) => k.dariku);
  const dariKelompok = kartu.filter((k) => !k.dariku);
  return (
    <div>
      <TopBarMisi judul="Misi kelompok" />
      <div className={s.isiDetail}>
        <p className={gabung(teks.bodyM, s.pengantar)}>Fotomu di Momen yang memenuhi syarat diajukan otomatis untuk kelompokmu. Foto anggota lain juga.</p>
        <h2 className={teks.heading3}>Dari fotomu</h2>
        {dariku.map(render)}
        <h2 className={teks.heading3}>Dari foto kelompok</h2>
        {dariKelompok.map(render)}
        <p className={gabung(teks.bodyS, s.redup)}>Saklar Ajukan otomatis di Pengaturan hanya menghentikan pengajuan dari fotomu. Foto anggota lain tetap diajukan.</p>
      </div>
    </div>
  );
}
