"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ROMBONGAN } from "../../../data/karbon";
import { teks } from "../../../theme/Tema";
import { Chip, Input, Switch, TabSegmen, Tombol, TopBar, useToast } from "../../../ui";
import { app } from "../../rute";
import { RP } from "../bersama/rute-peran";
import { BarisIkon, gabung } from "./Bersama";
import { TEKS_KARBON } from "./data-lokal";
import s from "./karbon-intern.module.css";

/* [82218] Isi jejak karbon · Perjalanan rombongan. Orang per kendaraan hanya tampil untuk Bus dan Mobil. */

export function RombonganKarbon() {
  const router = useRouter();
  const toast = useToast();
  const [dari, setDari] = useState(ROMBONGAN.dari);
  const [ke, setKe] = useState(ROMBONGAN.ke);
  const [kendaraan, setKendaraan] = useState(ROMBONGAN.pilihanKendaraan[0]);
  const [jarak, setJarak] = useState(String(ROMBONGAN.jarakSekaliJalanKm));
  const [orang, setOrang] = useState(String(ROMBONGAN.orangPerKendaraan));
  const [pp, setPp] = useState(ROMBONGAN.pulangPergi);

  const simpan = () => {
    toast(TEKS_KARBON.toastRombongan);
    router.push(app(RP.karbon));
  };

  return (
    <>
      <TopBar judul={TEKS_KARBON.rombonganJudul} kembaliKe={app(RP.karbon)} />
      <div className={s.layar}>
        <p className={gabung(teks.bodyS, s.redup)}>{TEKS_KARBON.rombonganKeterangan}</p>
        <Input label="Dari" value={dari} onChange={(e) => setDari(e.target.value)} />
        <Input label="Ke" value={ke} onChange={(e) => setKe(e.target.value)} />
        <div className={s.grup}>
          <p className={s.labelKecil}>Kendaraan</p>
          <TabSegmen label="Kendaraan" pilihan={ROMBONGAN.pilihanKendaraan.map((k) => ({ nilai: k, label: k }))} nilai={kendaraan} onPilih={setKendaraan} />
        </div>
        <Input label="Jarak sekali jalan, km" inputMode="numeric" value={jarak} onChange={(e) => setJarak(e.target.value)} />
        {kendaraan !== "Kereta" ? <Input label="Orang per kendaraan" inputMode="numeric" value={orang} onChange={(e) => setOrang(e.target.value)} /> : null}
        <div className={s.saklar}>
          <p className={teks.title}>Pulang-pergi</p>
          <Switch nyala={pp} onUbah={setPp} label="Pulang-pergi" />
        </div>
        <div className={s.daftar}>
          <BarisIkon ikon={{ ui: "users-three" }} judul="Ikut rombongan" sub={ROMBONGAN.teksIkut} kanan={<Chip nada="sukses" ikon="check-circle">Terisi</Chip>} />
        </div>
        <Tombol penuh onClick={simpan}>{TEKS_KARBON.simpanRombongan}</Tombol>
      </div>
    </>
  );
}

export const KarbonRombongan = () => <RombonganKarbon />;
