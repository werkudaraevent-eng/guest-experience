"use client";

import Link from "next/link";
import { BERANDA_INTERN } from "../../../data/peran";
import { cariOrang } from "../../../data/orang";
import { teks } from "../../../theme/Tema";
import { Banner, Ikon, SkeletonKartu, TombolTautan } from "../../../ui";
import { app } from "../../rute";
import { RP } from "../bersama/rute-peran";
import { BarisIkon, IkonLokal, Kicker, LencanaIntern, SkeletonBaris, gabung } from "./Bersama";
import { BERANDA_INTERN_DESAIN } from "./data-lokal";
import { useToko } from "./toko";
import s from "./karbon-intern.module.css";

/* [82668] Intern · Beranda, [83736] memuat, [83791] offline. */

type Awal = "normal" | "memuat" | "offline";
const B = BERANDA_INTERN;
const D = BERANDA_INTERN_DESAIN;
const T = B.tugasBerikutnya;

function Sapaan() {
  return (
    <section className={s.sapaan} aria-label="Sapaan">
      <Kicker>{B.sapaan}</Kicker>
      <div className={s.namaPeran}>
        <h1 className={teks.displayM}>{cariOrang(B.orang).panggilan}</h1>
        <LencanaIntern />
      </div>
      <p className={gabung(teks.bodyS, s.redup)}>{B.tanggal}</p>
    </section>
  );
}

function KartuTugas() {
  return (
    <section className={s.kartuTugas} aria-label="Tugas berikutnya">
      <Kicker merah>Tugas berikutnya</Kicker>
      <h2 className={teks.heading2}>{T.judul}</h2>
      <div className={s.daftar}>
        <BarisIkon ikon={{ ui: "clock" }} judul={T.jam} sub={T.hari} />
        <BarisIkon ikon={{ ui: "map-pin" }} judul={T.tempat} sub={T.pos} />
        <BarisIkon ikon={{ ui: "user" }} judul={D.koordinator.judul} sub={D.koordinator.sub} />
      </div>
      <TombolTautan penuh href={app(`${RP.internTugas}/${T.tugas}`)}>{T.aksi}</TombolTautan>
    </section>
  );
}

function Pengingat() {
  return (
    <div className={s.daftar}>
      <BarisIkon ikon={{ ui: "megaphone" }} judul={D.pengingat.judul} sub={D.pengingat.sub} />
    </div>
  );
}

export function BerandaIntern({ awal = "normal" }: { awal?: Awal }) {
  const { tugas } = useToko();
  const selesai = Object.values(tugas).filter(Boolean).length;
  const total = Object.keys(tugas).length;

  if (awal === "memuat") {
    return (
      <div className={s.layar}>
        <Sapaan />
        <div role="status" aria-label="Memuat Beranda" className={s.ringkasan}>
          <SkeletonKartu />
          <SkeletonKartu />
          <SkeletonBaris />
          <SkeletonBaris />
        </div>
      </div>
    );
  }

  const menu = [
    { judul: B.menu[0].judul, info: `${selesai} dari ${total} selesai`, href: app(RP.internTugas), ikon: <IkonLokal nama="list-checks" /> },
    { judul: B.menu[1].judul, info: B.menu[1].keterangan, href: app(RP.internUnggah), ikon: <Ikon nama="camera" /> },
    { judul: B.menu[2].judul, info: B.menu[2].keterangan, href: app(RP.internKarbon), ikon: <Ikon nama="leaf" />, lebar: true },
  ];

  return (
    <div className={s.layar}>
      <Sapaan />
      {awal === "offline" ? <Banner jenis="offline">{B.offline}</Banner> : null}
      <KartuTugas />
      {awal === "offline" ? (
        <Pengingat />
      ) : (
        <>
          <Kicker>Menu intern</Kicker>
          <nav className={s.gridMenu} aria-label="Menu intern">
            {menu.map((m) => (
              <Link key={m.judul} href={m.href} className={gabung(s.ubin, m.lebar && s.ubinLebar)}>
                <span className={s.ubinIkon} aria-hidden>{m.ikon}</span>
                <span className={teks.title}>{m.judul}</span>
                <span className={gabung(teks.bodyS, s.redup)}>{m.info}</span>
              </Link>
            ))}
          </nav>
          <Kicker>Pengingat dari panitia</Kicker>
          <Pengingat />
        </>
      )}
    </div>
  );
}

export const InternBeranda = () => <BerandaIntern />;
export const InternBerandaMemuat = () => <BerandaIntern awal="memuat" />;
export const InternBerandaOffline = () => <BerandaIntern awal="offline" />;
