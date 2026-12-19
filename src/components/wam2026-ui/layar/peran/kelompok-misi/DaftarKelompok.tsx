"use client";

import Link from "next/link";
import { KELOMPOK, cariOrang, isPimpinan } from "../../../data/orang";
import { teks } from "../../../theme/Tema";
import { Chip, Ikon, IkonTombol, Skeleton, TopBar } from "../../../ui";
import { app } from "../../rute";
import { RP } from "../bersama/rute-peran";
import { ChipUkuran, dalamBatas, TautanKelompok } from "./bersama";
import { useToko } from "./toko";
import s from "./km.module.css";

/* Panitia · Kelompok · Daftar (19827) dan Memuat (21116), halaman 18. */

export function DaftarKelompok({ awal }: { awal?: "memuat" }) {
  const toko = useToko();
  const ukuran = KELOMPOK.map((k) => toko.anggota[k.id].length);
  const total = ukuran.reduce((a, b) => a + b, 0);
  const seragam = ukuran.every((n) => n === ukuran[0]);
  const belum = 0;

  return (
    <>
      <TopBar judul="Kelompok" kembaliKe={app(RP.hub)} aksi={<IkonTombol ikon="clock-counter-clockwise" label="Riwayat perubahan" href={app(`${RP.kelompok}/riwayat`)} className={s.tanpaBingkai} />} />
      <div className={s.isi}>
        <Link href={app(`${RP.kelompok}/cari`)} className={s.cari}>
          <Ikon nama="magnifying-glass" />
          <span className={teks.bodyM}>Cari peserta di semua kelompok</span>
        </Link>

        {awal === "memuat" ? (
          <>
            <p className={`${teks.bodyS} ${s.redup}`} role="status">Memuat kelompok</p>
            <ul className={s.daftar} aria-hidden>
              {KELOMPOK.map((k) => (
                <li key={k.id} className={s.kerangka}>
                  <Skeleton lebar={40} tinggi={40} bulat />
                  <span className={s.kerangkaTeks}>
                    <Skeleton lebar={160} batang />
                    <Skeleton lebar={100} batang />
                  </span>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <>
            <div className={s.ringkas}>
              <p className={`${teks.bodyS} ${s.redup}`}>{KELOMPOK.length} kelompok · {total} peserta</p>
              {seragam ? <ChipUkuran>Semua {ukuran[0]} orang</ChipUkuran> : null}
            </div>
            <ul className={s.daftar}>
              {KELOMPOK.map((k) => {
                const anggota = toko.anggota[k.id];
                const pimpinan = anggota.filter((id) => isPimpinan(cariOrang(id))).length;
                return (
                  <li key={k.id}>
                    <TautanKelompok
                      kelompok={{ ...k, nama: toko.nama[k.id] }}
                      info={`Pimpinan ${pimpinan} orang`}
                      chip={<ChipUkuran aman={dalamBatas(anggota.length)}>{anggota.length} orang</ChipUkuran>}
                      href={app(`${RP.kelompok}/${k.id}`)}
                    />
                  </li>
                );
              })}
              <li>
                <Link href={app(`${RP.kelompok}/belum-punya`)} className={s.barisKelompok}>
                  <span className={s.teks}>
                    <span className={teks.title}>Belum punya kelompok</span>
                    <span className={`${teks.bodyS} ${s.redup}`}>Semua peserta sudah masuk kelompok</span>
                  </span>
                  <Chip>{belum} orang</Chip>
                  <Ikon nama="caret-right" className={s.panah} />
                </Link>
              </li>
            </ul>
          </>
        )}
      </div>
    </>
  );
}

export const DaftarKelompokMemuat = () => <DaftarKelompok awal="memuat" />;
