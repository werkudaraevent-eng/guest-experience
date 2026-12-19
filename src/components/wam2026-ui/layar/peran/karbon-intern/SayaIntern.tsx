"use client";

import { useState } from "react";
import { BERANDA_INTERN } from "../../../data/peran";
import { cariOrang } from "../../../data/orang";
import { teks } from "../../../theme/Tema";
import { Avatar, Ikon, IkonTombol, Sheet, Tombol } from "../../../ui";
import { RUTE, app } from "../../rute";
import { RP } from "../bersama/rute-peran";
import { BarisIkon, Kicker, LencanaIntern, gabung } from "./Bersama";
import { BERANDA_INTERN_DESAIN, SAYA_INTERN } from "./data-lokal";
import { useToko } from "./toko";
import s from "./karbon-intern.module.css";

/* [83620] Intern · Saya. */

type Lembar = null | { judul: string; isi: string };

export function SayaIntern() {
  const { tugas } = useToko();
  const [lembar, setLembar] = useState<Lembar>(null);
  const aku = cariOrang(BERANDA_INTERN.orang);
  const koor = cariOrang(BERANDA_INTERN_DESAIN.koordinator.orang);
  const selesai = Object.values(tugas).filter(Boolean).length;
  const total = Object.keys(tugas).length;
  const tutup = () => setLembar(null);

  return (
    <>
      <div className={s.layar}>
        <div className={s.bilahJudul}>
          <h1 className={s.judulBesar}>Saya</h1>
          <IkonTombol ikon="gear" label="Pengaturan" href={app(RUTE.pengaturan)} />
        </div>
        <section className={s.profil} aria-label="Profil">
          <div className={s.orang}>
            <Avatar inisial={aku.inisial} nama={aku.nama} ukuran={56} />
            <span className={s.barisTeks}>
              <span className={teks.heading2}>{aku.nama}</span>
              <span className={gabung(teks.bodyS, s.redup)}>{SAYA_INTERN.seksi}</span>
            </span>
          </div>
          <div><LencanaIntern /></div>
        </section>
        <section className={s.kartu} aria-label="Koordinatormu">
          <Kicker>Koordinatormu</Kicker>
          <div className={s.orang}>
            <Avatar inisial={koor.inisial} nama={koor.panggilan} />
            <span className={s.barisTeks}>
              <span className={teks.title}>{koor.panggilan}</span>
              <span className={gabung(teks.bodyS, s.redup)}>{BERANDA_INTERN_DESAIN.koordinator.sub}</span>
            </span>
            <button type="button" className={s.ikonBulat} aria-label={`Telepon ${koor.panggilan}`} onClick={() => setLembar({ judul: `Telepon ${koor.panggilan}`, isi: BERANDA_INTERN_DESAIN.koordinator.telepon })}>
              <Ikon nama="phone" />
            </button>
          </div>
        </section>
        <div className={s.daftar}>
          <BarisIkon ikon={{ ui: "buildings" }} judul="Kamar" sub={SAYA_INTERN.kamar} onClick={() => setLembar({ judul: "Kamar", isi: SAYA_INTERN.kamar })} />
          <BarisIkon ikon={{ ui: "train" }} judul="Perjalanan" sub={SAYA_INTERN.perjalanan} onClick={() => setLembar({ judul: "Perjalanan", isi: SAYA_INTERN.perjalanan })} />
        </div>
        <Kicker>Intern</Kicker>
        <div className={s.daftar}>
          <BarisIkon ikon={{ lokal: "list-checks" }} judul="Tugasku" sub={`${selesai} dari ${total} selesai`} href={app(RP.internTugas)} />
          <BarisIkon ikon={{ ui: "graduation-cap" }} judul="Panduan intern" sub={SAYA_INTERN.panduan} href={app(RUTE.panduan)} />
        </div>
        <div className={s.daftar}>
          <BarisIkon ikon={{ ui: "bell" }} judul="Notifikasi" href={app(RUTE.notifikasi)} />
          <BarisIkon ikon={{ ui: "info" }} judul="Bantuan" href={app(RUTE.bantuan)} />
        </div>
      </div>
      <Sheet terbuka={lembar !== null} onTutup={tutup} judul={lembar?.judul ?? ""} varian="konfirmasi" aksi={<Tombol varian="secondary" penuh onClick={tutup}>Tutup</Tombol>}>
        <p className={teks.bodyM}>{lembar?.isi}</p>
      </Sheet>
    </>
  );
}

export const InternSaya = () => <SayaIntern />;
