"use client";

import { useState } from "react";
import { KELOMPOK, cariOrang } from "../../../data/orang";
import type { IdKelompok } from "../../../data/types";
import { teks } from "../../../theme/Tema";
import { Chip, Ikon, LencanaKelompok, Sheet, Tombol, TopBar } from "../../../ui";
import { app } from "../../rute";
import { RP } from "../bersama/rute-peran";
import { BarisOrang, ToastBatalkan } from "./bersama";
import { masukkanKelompok, tampilToast, useToko } from "./toko";
import s from "./km.module.css";

/* Panitia · Belum punya kelompok (20995), halaman 18. Contoh keadaan: Joko dan Salsa. */

export function BelumPunyaKelompok() {
  const toko = useToko();
  const [pilihUntuk, setPilihUntuk] = useState<string | null>(null);
  const n = toko.belumPunya.length;
  const orang = pilihUntuk ? cariOrang(pilihUntuk) : null;

  const masuk = (ke: IdKelompok) => {
    if (!orang) return;
    const batal = masukkanKelompok(orang.id, ke);
    tampilToast(`${orang.panggilan} masuk ${toko.nama[ke]}.`, batal);
    setPilihUntuk(null);
  };

  return (
    <>
      <TopBar judul="Belum punya kelompok" kembaliKe={app(RP.kelompok)} />
      <div className={s.isi}>
        <div className={s.ringkas}>
          <p className={teks.bodyM}>{n} peserta belum masuk kelompok.</p>
          <Chip nada="peringatan">{n} orang</Chip>
        </div>
        {n ? (
          <ul className={s.tabel}>
            {toko.belumPunya.map((id) => {
              const o = cariOrang(id);
              return (
                <li key={id}>
                  <BarisOrang orang={o} kanan={<Tombol varian="secondary" kecil onClick={() => setPilihUntuk(id)} aria-label={`Pilih kelompok untuk ${o.panggilan}`}>Pilih kelompok</Tombol>} />
                </li>
              );
            })}
          </ul>
        ) : null}
        <p className={`${s.kotak} ${s.redup}`}>Contoh keadaan. Sekarang semua 60 peserta sudah punya kelompok.</p>
      </div>
      <Sheet terbuka={orang !== null} onTutup={() => setPilihUntuk(null)} judul={orang ? `Pilih kelompok untuk ${orang.panggilan}` : "Pilih kelompok"} varian="konfirmasi">
        <ul className={s.daftar}>
          {KELOMPOK.map((k) => (
            <li key={k.id}>
              <button type="button" className={s.barisKelompok} onClick={() => masuk(k.id)}>
                <LencanaKelompok kelompok={{ ...k, nama: toko.nama[k.id] }} />
                <span className={s.teks}>
                  <span className={teks.title}>{toko.nama[k.id]}</span>
                  <span className={`${teks.bodyS} ${s.redup}`}>Sekarang {toko.anggota[k.id].length} orang</span>
                </span>
                <Ikon nama="caret-right" className={s.panah} />
              </button>
            </li>
          ))}
        </ul>
      </Sheet>
      <ToastBatalkan />
    </>
  );
}
