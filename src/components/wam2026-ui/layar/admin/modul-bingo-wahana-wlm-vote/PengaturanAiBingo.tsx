"use client";

import { useState } from "react";
import { teks } from "../../../theme/Tema";
import { Input, Tombol, TombolTautan } from "../../../ui/dasar";
import { admin } from "../../rute";
import type { PropsLayar } from "../../tipe";
import { HalamanKelola, KartuAdmin, simpanTiruan, useKeadaanDemo, useTos } from "../bersama/Kerangka";
import { DaftarSunting, TabModulAktif } from "./BersamaLokal";
import { PENGATURAN_AI_BINGO } from "./data-lokal";
import { POLA_BINGO } from "./NightBingo";
import s from "./pengaturan-ai-bingo.module.css";

/*
 * Admin Night Bingo · Pengaturan AI (114749): ambang yakin pemeriksa foto otomatis dan alasan tolak cepat.
 * Hanya isian di memori. Tidak ada panggilan AI.
 */

const gabung = (...x: (string | false | undefined | null)[]) => x.filter(Boolean).join(" ");

export function PengaturanAiBingo(_: PropsLayar) {
  const keadaan = useKeadaanDemo();
  const [tos, tampilkanTos] = useTos();
  const [isian, setIsian] = useState({
    sah: PENGATURAN_AI_BINGO.sahOtomatisMinimal,
    antrean: PENGATURAN_AI_BINGO.antreanPanitia,
    tolak: PENGATURAN_AI_BINGO.tolakOtomatisDiBawah,
    ulang: PENGATURAN_AI_BINGO.kirimUlang,
  });
  const [alasan, setAlasan] = useState<string[]>(PENGATURAN_AI_BINGO.alasan);
  const [memuat, setMemuat] = useState(false);

  const simpan = async () => {
    setMemuat(true);
    try {
      await simpanTiruan(keadaan === "gagal-simpan");
      tampilkanTos("Pengaturan tersimpan");
    } catch {
      tampilkanTos("Pengaturan belum tersimpan. Coba lagi.", true);
    } finally {
      setMemuat(false);
    }
  };

  return (
    <HalamanKelola
      remah={["WAM", "Untuk peserta", "Modul acara", "Night Bingo", "Pengaturan AI"]}
      judul="Night Bingo"
      keterangan="Ambang yakin pemeriksa foto otomatis dan alasan tolak cepat untuk 16 misi."
      aksi={
        <>
          <TombolTautan varian="secondary" href={admin(`${POLA_BINGO}/pengaturan-ai`)} aria-current="page">Pengaturan AI</TombolTautan>
          <TombolTautan href={`${admin(POLA_BINGO)}?keadaan=baru`}>Misi baru</TombolTautan>
        </>
      }
    >
      <TabModulAktif aktif={POLA_BINGO} />
      <div className={s.duaKartu}>
        <KartuAdmin>
          <div className={s.kepala}>
            <h2 className={teks.heading2}>Pemeriksa foto otomatis</h2>
            <p className={gabung(teks.bodyS, s.redup)}>Urutan pemeriksaan: server (jam kirim, lokasi, kamera langsung), lalu AI, lalu panitia bila perlu.</p>
          </div>
          <Input label="Sah otomatis bila AI yakin minimal" value={isian.sah} onChange={(e) => setIsian({ ...isian, sah: e.target.value })} />
          <Input label="Masuk antrean panitia bila AI yakin" value={isian.antrean} onChange={(e) => setIsian({ ...isian, antrean: e.target.value })} />
          <Input label="Tolak otomatis bila AI yakin di bawah" value={isian.tolak} onChange={(e) => setIsian({ ...isian, tolak: e.target.value })} />
          <Input label="Kesempatan kirim ulang per kotak" value={isian.ulang} onChange={(e) => setIsian({ ...isian, ulang: e.target.value })} />
          <p className={gabung(teks.bodyS, s.redup)}>Peserta bisa meminta cek panitia untuk kiriman yang ditolak. Kiriman ragu dan banding masuk Tinjauan Bingo di aplikasi panitia.</p>
        </KartuAdmin>

        <KartuAdmin>
          <div className={s.kepala}>
            <h2 className={teks.heading2}>Alasan tolak cepat</h2>
            <p className={gabung(teks.bodyS, s.redup)}>Dipakai AI dan panitia. Peserta membaca alasan ini di layar Ditolak.</p>
          </div>
          <DaftarSunting item={alasan} onUbah={setAlasan} labelTambah="Tambah alasan" labelItem="alasan" />
        </KartuAdmin>
      </div>
      <div className={s.kaki}>
        <TombolTautan varian="secondary" href={admin(POLA_BINGO)}>Batal</TombolTautan>
        <Tombol memuat={memuat} onClick={simpan}>Simpan pengaturan</Tombol>
      </div>
      {tos}
    </HalamanKelola>
  );
}
