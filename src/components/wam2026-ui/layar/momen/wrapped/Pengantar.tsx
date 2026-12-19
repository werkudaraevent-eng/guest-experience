"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { WRAPPED_PENGANTAR } from "../../../data/wrapped";
import { Banner, Ikon, IkonTombol, Skeleton, Tombol, TombolTautan } from "../../../ui";
import { RUTE, app } from "../../rute";
import { BilahCerita } from "./Cerita";
import { KartuBagikan } from "./KartuBagikan";
import { SheetLokal } from "./SheetLokal";
import { ASET_WRAPPED, KARTU } from "./lokal";
import s from "./wrapped.module.css";

const P = WRAPPED_PENGANTAR;

/** Pengantar dan pilihan ikut (12304). `tolakTerbuka` = sheet Tidak ikut Wrapped (12322). */
function Pengantar({ tolakTerbuka = false }: { tolakTerbuka?: boolean }) {
  const router = useRouter();
  const [tolak, setTolak] = useState(tolakTerbuka);
  return (
    <section className={s.pengantar} aria-labelledby="judul-pengantar">
      <div className={s.pengantarTutup}>
        <IkonTombol ikon="x" label="Tutup" href={app(RUTE.beranda)} />
      </div>
      <div className={s.pengantarGambar}>
        <img src={ASET_WRAPPED.pengantar} alt="" width={334} height={334} fetchPriority="high" />
      </div>
      <div className={s.kepalaTerang}>
        <p className={s.kicker}>{P.label}</p>
        <h1 id="judul-pengantar" className={s.judul}>{P.judul}</h1>
        <p className={s.body16}>{P.teks}</p>
      </div>
      <div className={s.privasi}>
        <Ikon nama="lock-simple" />
        <p className={s.bodyS}>{P.privasi}</p>
      </div>
      <div className={s.dorong} />
      <div className={s.pengantarAksi}>
        <TombolTautan href={app("momen/wrapped/cerita/01")} penuh>{P.aksi}</TombolTautan>
        <Tombol varian="quiet" penuh onClick={() => setTolak(true)}>{P.tolak}</Tombol>
      </div>
      <SheetLokal
        terbuka={tolak}
        onTutup={() => setTolak(false)}
        judul={P.sheetTolak.judul}
        aksi={
          <>
            <Tombol penuh onClick={() => router.push(app(RUTE.saya))}>{P.sheetTolak.aksi}</Tombol>
            <Tombol varian="quiet" penuh onClick={() => setTolak(false)}>{P.sheetTolak.batal}</Tombol>
          </>
        }
      >
        <p className={s.sheetTeks}>{P.sheetTolak.teks}</p>
      </SheetLokal>
    </section>
  );
}

export function PengantarWrapped() {
  return <Pengantar />;
}

export function TidakIkutWrapped() {
  return <Pengantar tolakTerbuka />;
}

/** Memuat cerita (12379): skeleton per bagian di bawah judul. */
export function MemuatWrapped() {
  return (
    <section className={`${s.cerita} ${s.latarBg}`} aria-label="WAM Wrapped">
      <BilahCerita indeks={0} total={KARTU.length} gelap={false} />
      <div className={s.lapisKeadaan}>
        <div className={s.kepala}>
          <p className={s.kicker}>WAM WRAPPED</p>
          <h1 className={s.judul}>{P.memuat}</h1>
        </div>
        <div className={s.skeletonBesar} role="status" aria-label={P.memuat}>
          <Skeleton lebar="40%" tinggi={12} batang />
          <Skeleton lebar="75%" tinggi={32} batang />
          <Skeleton lebar="60%" tinggi={32} batang />
          <Skeleton lebar="50%" tinggi={12} batang />
        </div>
        {[0, 1].map((i) => (
          <div key={i} className={s.skeletonKecil} aria-hidden>
            <Skeleton lebar="25%" tinggi={12} batang />
            <Skeleton lebar="50%" tinggi={32} batang />
            <Skeleton lebar="75%" tinggi={12} batang />
          </div>
        ))}
      </div>
    </section>
  );
}

/** Offline (12412): banner Tanpa internet dan keadaan galat dengan Coba lagi. */
export function OfflineWrapped() {
  const router = useRouter();
  return (
    <section className={`${s.cerita} ${s.latarBg}`} aria-label="WAM Wrapped">
      <BilahCerita indeks={0} total={KARTU.length} gelap={false} />
      <div className={s.lapisKeadaan}>
        <Banner jenis="offline">{P.offline.pesan}</Banner>
        <div className={s.galat} role="alert">
          <span className={s.galatLingkar} aria-hidden><Ikon nama="wifi-slash" /></span>
          <h1 className={s.judulGalat}>{P.offline.judul}</h1>
          <p className={s.info}>{P.offline.teks}</p>
          <Tombol onClick={() => router.push(app("momen/wrapped/cerita/01"))}>{P.offline.aksi}</Tombol>
        </div>
      </div>
    </section>
  );
}

/** Kartu bagikan 9:16 (12136) yang dibuka dari Simpan gambar. */
export function LayarKartuBagikan() {
  return (
    <section className={s.layarBagikan} aria-label="Kartu bagikan">
      <div className={s.pengantarTutup}>
        <IkonTombol ikon="x" label="Tutup" href={app("momen/wrapped/cerita/11")} />
      </div>
      <KartuBagikan />
    </section>
  );
}
