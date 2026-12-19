"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { TEKS_KEADAAN_BATU, cariKondisiBatu, type KondisiBatu as DataKondisi } from "../../data/batu";
import { useDemo } from "../../shell/Demo";
import { teks } from "../../theme/Tema";
import { Banner, Ikon, IkonTombol, KeadaanKosong, Skeleton, Tombol, type IconName } from "../../ui";
import { app } from "../rute";
import type { PropsLayar } from "../tipe";
import s from "./kondisi-batu.module.css";

/*
 * Batu hari ini (desain 12, id 86408). Sampel dipilih dari hari demo: hari 1 hujan (86551),
 * hari 2 normal (86409), hari 3 tata letak normal dengan cuaca Agenda Hari 3, hari 4 cerah (86693); H-3 belum tersedia (87076).
 * Keadaan lain lewat `tampil`: memuat 86835, offline 86886, gagal 87032, belum tersedia 87076.
 */

export type TampilKondisi = "otomatis" | "hujan" | "cerah" | "memuat" | "offline" | "gagal" | "belum";

function Isi({ data }: { data: DataKondisi }) {
  return (
    <>
      <p className={`${teks.bodyS} ${s.meta}`}>{data.tanggal}  ·  {TEKS_KEADAAN_BATU.kota}  ·  diperbarui {data.diperbarui}</p>

      <section className={s.sekarang} aria-label="Cuaca sekarang">
        <span className={`${teks.kicker} ${s.dalam}`}>SEKARANG</span>
        <div className={s.sekarangBaris}>
          <span className={`${teks.numeralXl} ${s.dalam}`}>{data.suhuSekarang}</span>
          <span className={s.kondisi}>
            <span className={s.dalam}><Ikon nama={data.ikon as IconName} ukuran={40} /></span>
            <span className={teks.heading2}>{data.kondisi}</span>
          </span>
        </div>
        <span className={`${s.peluang} ${teks.bodyM}`}><Ikon nama="umbrella" ukuran={20} />{data.peluangHujan}</span>
        <span className={`${teks.bodyS} ${s.redup}`}>{data.hariIni}</span>
      </section>

      <section className={s.kartu} aria-labelledby="kb-per-jam">
        <div className={s.kartuKepala}>
          <h2 id="kb-per-jam" className={teks.heading3}>Per jam</h2>
          <span className={`${teks.bodyS} ${s.redup}`}>{data.tanggal}</span>
        </div>
        <ol className={s.perJam}>
          {data.perJam.map((j) => {
            const kini = j.jam === "Kini";
            return (
              <li key={j.jam} className={`${s.jam} ${kini ? s.jamKini : ""}`}>
                <span className={kini ? teks.titleS : `${teks.bodyS} ${s.redup}`}>{j.jam}</span>
                <Ikon nama={j.ikon as IconName} ukuran={24} />
                <span className={teks.title}>{j.suhu}</span>
                <span className={s.jamHujan}>
                  <Ikon nama="drop" ukuran={16} />
                  <span className={teks.bodyS}>{j.peluangHujan}</span>
                </span>
              </li>
            );
          })}
        </ol>
        <p className={`${teks.bodyS} ${s.redup}`}>{data.catatanPerJam}</p>
      </section>

      <h2 className={`${teks.heading3} ${s.rincianJudul}`}>Rincian</h2>
      <div className={s.rincian}>
        <Petak ikon="wind" label="Angin" nilai={data.angin} />
        <Petak ikon="drop" label="Kelembapan" nilai={data.kelembapan} />
        <Petak ikon="sun-horizon" label="Matahari terbit" nilai={data.matahariTerbit} />
        <Petak ikon="sun-horizon" label="Matahari terbenam" nilai={data.matahariTerbenam} />
        <Petak ikon="sun" label="Indeks UV" nilai={data.indeksUv} catatan={data.catatanUv} lebar />
      </div>
    </>
  );
}

function Petak({ ikon, label, nilai, catatan, lebar }: { ikon: IconName; label: string; nilai: string; catatan?: string; lebar?: boolean }) {
  return (
    <div className={`${s.petak} ${lebar ? s.petakLebar : ""}`}>
      <span className={s.petakKepala}><Ikon nama={ikon} ukuran={20} /><span className={teks.bodyS}>{label}</span></span>
      <span className={teks.heading2}>{nilai}</span>
      {catatan ? <span className={`${teks.bodyS} ${s.redup}`}>{catatan}</span> : null}
    </div>
  );
}

/** Kerangka memuat (86835): kartu, dua baris, kartu. */
function Kerangka() {
  const kartu = (
    <div className={s.kerangkaKartu}>
      <Skeleton lebar={80} batang />
      <Skeleton lebar={160} tinggi={32} />
      <Skeleton lebar={240} batang />
    </div>
  );
  const baris = (
    <div className={s.kerangkaBaris}>
      <Skeleton lebar={40} tinggi={40} bulat />
      <span className={s.kerangkaTeks}><Skeleton lebar={160} tinggi={14} batang /><Skeleton lebar={100} batang /></span>
    </div>
  );
  return (
    <div className={s.kerangka} role="status" aria-label="Memuat cuaca Kota Batu">
      {kartu}
      {baris}
      {baris}
      {kartu}
    </div>
  );
}

export function KondisiBatu({ tampil = "otomatis" }: PropsLayar & { tampil?: TampilKondisi }) {
  const router = useRouter();
  const { keadaan, nomorHari } = useDemo();
  const [memuat, setMemuat] = useState(tampil === "memuat");
  const [gagal, setGagal] = useState(tampil === "gagal");
  const [coba, setCoba] = useState(0);
  useEffect(() => {
    if (!coba) return;
    const t = window.setTimeout(() => { setMemuat(false); setGagal(false); }, 900);
    return () => window.clearTimeout(t);
  }, [coba]);

  const kembali = () => {
    if (typeof window !== "undefined" && window.history.length > 1) router.back();
    else router.push(app(""));
  };

  const belum = tampil === "belum" || (tampil === "otomatis" && keadaan === "h-3");
  const data =
    tampil === "hujan" ? cariKondisiBatu(1)
      : tampil === "cerah" ? cariKondisiBatu(4)
        : tampil === "offline" ? cariKondisiBatu(2)
          : cariKondisiBatu(nomorHari);

  let isi;
  if (memuat) isi = <Kerangka />;
  else if (gagal) {
    isi = (
      <div className={s.tengah}>
        <KeadaanKosong ikon="cloud-slash" judul={TEKS_KEADAAN_BATU.gagalJudul} isi={TEKS_KEADAAN_BATU.gagalTeks}
          aksi={<Tombol onClick={() => { setMemuat(true); setCoba((n) => n + 1); }}>Coba lagi</Tombol>} />
      </div>
    );
  } else if (belum) {
    isi = (
      <div className={s.tengah}>
        <KeadaanKosong ikon="cloud-sun" judul={TEKS_KEADAAN_BATU.belumJudul} isi={TEKS_KEADAAN_BATU.belumTeks} />
      </div>
    );
  } else {
    isi = (
      <>
        {tampil === "offline" ? <Banner jenis="offline">{TEKS_KEADAAN_BATU.offline}</Banner> : null}
        <Isi data={data} />
      </>
    );
  }

  return (
    <div className={s.layar}>
      <header className={s.kepala}>
        <IkonTombol ikon="caret-left" label="Kembali" onClick={kembali} />
        <h1 className={s.judul}>{TEKS_KEADAAN_BATU.judul}</h1>
      </header>
      {isi}
    </div>
  );
}
