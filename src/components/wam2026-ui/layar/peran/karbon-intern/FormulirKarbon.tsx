"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { BERANGKAT_SENDIRI, GALAT_ISIAN, KARBON_RANI, ROMBONGAN, cariFaktor } from "../../../data/karbon";
import { cariKelompok, cariOrang } from "../../../data/orang";
import type { Orang } from "../../../data/types";
import { useDemo } from "../../../shell/Demo";
import { teks } from "../../../theme/Tema";
import { Ikon, Input, KeadaanGalat, Switch, TabSegmen, Tombol, TombolTautan, TopBar, useToast } from "../../../ui";
import { app } from "../../rute";
import type { PropsLayar } from "../../tipe";
import { RP } from "../bersama/rute-peran";
import { BarisIkon, Kicker, angkaId, gabung } from "./Bersama";
import { ANGKA_FORMULIR, BELUM_PANITIA, DAFTAR_INTERN, TEKS_KARBON, TERISI_PANITIA } from "./data-lokal";
import { simpanKarbon } from "./toko";
import s from "./karbon-intern.module.css";

/*
 * Formulir isi jejak karbon per orang. [81931] ikut rombongan, [82028] berangkat sendiri,
 * [82296] galat simpan (laptop di luar 0 sampai 72 jam). Semua angka dihitung dari faktor emisi data/karbon.ts.
 */

type Mode = "rombongan" | "sendiri";
const KENDARAAN = BERANGKAT_SENDIRI.pilihanKendaraan;
type Kendaraan = (typeof KENDARAAN)[number];

const FAKTOR_KENDARAAN: Record<Kendaraan, { nilai: number; teks: string; dihitung: string }> = {
  Motor: { nilai: cariFaktor("Motor")!.nilai, teks: "0,11", dihitung: "Motor dihitung per kendaraan." },
  "Mobil / minibus": { nilai: cariFaktor("Mobil / minibus")!.nilai, teks: "0,21", dihitung: "Mobil dihitung per kendaraan." },
  Kereta: { nilai: cariFaktor("Kereta")!.nilai, teks: "0,0164", dihitung: "Kereta dihitung per penumpang." },
};

const LISTRIK = cariFaktor("Listrik")!.nilai;
const angka = (v: string) => {
  const n = Number(v.replace(",", "."));
  return Number.isFinite(n) && n >= 0 ? n : 0;
};

/** Hitung perkiraan. Laptop di atas batas tidak dihitung (0 kg) seperti [82296]. */
export function hitungKarbon(i: { mode: Mode; botol: string; laptop: string; hp: string; kendaraan: Kendaraan; jarak: string; pp: boolean }) {
  const botol = angka(i.botol) * cariFaktor("Botol plastik")!.nilai;
  const laptopJam = angka(i.laptop);
  const laptopGalat = laptopJam > ANGKA_FORMULIR.batasLaptop;
  const laptop = laptopGalat ? 0 : laptopJam * cariFaktor("Laptop")!.nilai * LISTRIK;
  const hp = angka(i.hp) * cariFaktor("Isi daya HP")!.nilai * LISTRIK;
  const km = angka(i.jarak) * (i.pp ? 2 : 1);
  const sendiri = km * FAKTOR_KENDARAAN[i.kendaraan].nilai;
  const perjalanan = i.mode === "rombongan" ? ANGKA_FORMULIR.rombonganKg : sendiri;
  const total = Math.floor(perjalanan + ANGKA_FORMULIR.kamarKg + ANGKA_FORMULIR.makanKg + botol + laptop + hp);
  return { botol, laptop, hp, laptopGalat, km, sendiri: Math.round(sendiri), total };
}

const BARIS = [...BELUM_PANITIA, ...TERISI_PANITIA, ...DAFTAR_INTERN];

function cariAman(id: string): Orang | null {
  try {
    return cariOrang(id);
  } catch {
    return null;
  }
}

export function FormulirKarbon({ id, awal = "normal" }: { id: string; awal?: "normal" | "sendiri" | "galat" }) {
  const router = useRouter();
  const toast = useToast();
  const { peran } = useDemo();
  const kembali = app(peran === "intern" ? RP.internKarbon : RP.karbon);
  const orang = cariAman(id);
  const baris = BARIS.find((b) => b.orang === id);
  const rani = id === KARBON_RANI.orang;
  const nanda = id === BERANGKAT_SENDIRI.orang;
  const modeAwal: Mode = awal === "sendiri" || baris?.belum?.includes("Berangkat sendiri") ? "sendiri" : "rombongan";

  const [mode, setMode] = useState<Mode>(modeAwal);
  const [botol, setBotol] = useState(rani ? String(KARBON_RANI.isian.botol) : "");
  const [laptop, setLaptop] = useState(awal === "galat" ? String(GALAT_ISIAN.laptopJam) : rani ? String(KARBON_RANI.isian.laptopJam) : "");
  const [hp, setHp] = useState(rani ? String(KARBON_RANI.isian.isiDayaHp) : "");
  const [kota, setKota] = useState(nanda ? BERANGKAT_SENDIRI.dariKota : "");
  const [kendaraan, setKendaraan] = useState<Kendaraan>("Motor");
  const [jarak, setJarak] = useState(nanda ? String(BERANGKAT_SENDIRI.jarakSekaliJalanKm) : "");
  const [pp, setPp] = useState(true);
  const [coba, setCoba] = useState(awal === "galat");
  const [banner, setBanner] = useState(awal === "galat");

  if (!orang || !baris) {
    return (
      <>
        <TopBar judul={TEKS_KARBON.judul} kembaliKe={kembali} />
        <KeadaanGalat judul="Nama tidak ada di daftar" isi="Pilih nama dari daftar Isi jejak karbon." aksi={<TombolTautan href={kembali} varian="secondary">Kembali ke daftar</TombolTautan>} />
      </>
    );
  }

  const panggilan = orang.panggilan;
  const kelompok = orang.kelompok ? cariKelompok(orang.kelompok).nama : baris.kelompok;
  const catatan = [kelompok, orang.departemen, orang.kamar ? `Kamar ${orang.kamar}` : null].filter(Boolean).join(" · ");
  const h = hitungKarbon({ mode, botol, laptop, hp, kendaraan, jarak, pp });
  const galatLaptop = coba && h.laptopGalat;

  const simpan = () => {
    setCoba(true);
    if (h.laptopGalat) {
      setBanner(true);
      return;
    }
    simpanKarbon(id, h.total, true);
    toast(`Tersimpan untuk ${panggilan} · ${h.total} kg`);
    router.push(kembali);
  };

  const pilihanMode = [
    { nilai: "rombongan" as Mode, label: "Ikut rombongan" },
    { nilai: "sendiri" as Mode, label: "Berangkat sendiri" },
  ];
  if (modeAwal === "sendiri") pilihanMode.reverse();

  const medan = (label: string, nilai: string, ubah: (v: string) => void, kg: number, galat?: string) => (
    <div className={gabung(s.medanKg, galat && s.medanKgGalat)}>
      <Input label={label} inputMode="numeric" value={nilai} onChange={(e) => ubah(e.target.value)} galat={galat} />
      <span className={s.kg}>{kg === 0 && galat ? "0" : angkaId(kg, 1)} kg</span>
    </div>
  );

  return (
    <>
      <TopBar judul={baris.nama} kembaliKe={kembali} />
      <div className={s.layar}>
        <p className={gabung(teks.bodyS, s.redup)}>{catatan}</p>
        {banner ? (
          <div className={s.galat} role="alert">
            <Ikon nama="warning-circle" />
            <p>{rani ? GALAT_ISIAN.pesan : `Isian ${panggilan} belum tersimpan. Periksa kolom merah, lalu simpan lagi.`}</p>
            <button type="button" className={s.tautanTeks} onClick={() => setBanner(false)}>Tutup</button>
          </div>
        ) : null}

        {mode === "rombongan" ? (
          <section className={gabung(s.kartu, s.kartuRapat)} aria-label="Perkiraan total">
            <Kicker>Perkiraan {panggilan}</Kicker>
            <p className={s.angka}>
              <span className={teks.numeralM}>{h.total}</span>
              <span className={gabung(teks.bodyS, s.redup, s.satuan)}>kg CO₂e</span>
            </p>
            <p className={gabung(teks.bodyS, s.redup)}>Rata-rata peserta 130 kg</p>
          </section>
        ) : null}

        <Kicker>Perjalanan</Kicker>
        <TabSegmen label="Cara berangkat" pilihan={pilihanMode} nilai={mode} onPilih={setMode} />

        {mode === "rombongan" ? (
          <>
            <div className={s.daftar}>
              <BarisIkon ikon={{ ui: "bus" }} judul="Kereta rombongan" sub={ROMBONGAN.teksFormulir} kanan={<span className={s.kananTebal}>{ANGKA_FORMULIR.rombonganKg} kg</span>} />
            </div>
            <Kicker>Kamar dan makan</Kicker>
            <div className={s.daftar}>
              <BarisIkon ikon={{ ui: "buildings" }} judul={`${orang.kamar ? `Kamar ${orang.kamar}` : "Kamar"} · ${ANGKA_FORMULIR.malam} malam`} sub={TEKS_KARBON.kamarSub} kanan={<span className={s.kananTebal}>{ANGKA_FORMULIR.kamarKg} kg</span>} />
              <BarisIkon ikon={{ ui: "calendar-blank" }} judul={TEKS_KARBON.makanJudul} sub={TEKS_KARBON.makanSub} kanan={<span className={s.kananTebal}>{ANGKA_FORMULIR.makanKg} kg</span>} />
            </div>
            <Kicker>Perangkat</Kicker>
            {medan("Botol plastik, jumlah botol", botol, setBotol, h.botol)}
            {medan("Laptop, jam pakai", laptop, setLaptop, h.laptop, galatLaptop ? GALAT_ISIAN.petunjuk : undefined)}
            {medan("Isi daya HP, berapa kali", hp, setHp, h.hp)}
          </>
        ) : (
          <>
            <Input label="Dari kota" value={kota} onChange={(e) => setKota(e.target.value)} />
            <div className={s.grup}>
              <p className={s.labelKecil}>Naik</p>
              <TabSegmen label="Naik" pilihan={KENDARAAN.map((k) => ({ nilai: k, label: k }))} nilai={kendaraan} onPilih={setKendaraan} />
            </div>
            <Input label="Jarak sekali jalan, km" inputMode="numeric" value={jarak} onChange={(e) => setJarak(e.target.value)} />
            <div className={s.saklar}>
              <div>
                <p className={teks.title}>Pulang-pergi</p>
                <p className={gabung(teks.bodyS, s.redup)}>{BERANGKAT_SENDIRI.teksPulangPergi}</p>
              </div>
              <Switch nyala={pp} onUbah={setPp} label="Pulang-pergi" />
            </div>
            <section className={gabung(s.kartu, s.kartuRapat)} aria-label="Perkiraan perjalanan">
              <Kicker>Perkiraan perjalanan</Kicker>
              <p className={s.angka}>
                <span className={teks.numeralM}>{h.sendiri}</span>
                <span className={gabung(teks.bodyS, s.redup, s.satuan)}>kg CO₂e</span>
              </p>
              <p className={gabung(teks.bodyS, s.redup)}>{h.km} km × {FAKTOR_KENDARAAN[kendaraan].teks} kg per km. {FAKTOR_KENDARAAN[kendaraan].dihitung}</p>
            </section>
          </>
        )}

        <Tombol penuh onClick={simpan}>Simpan untuk {panggilan}</Tombol>
        {mode === "rombongan" && rani ? <p className={gabung(teks.bodyS, s.redup)}>{KARBON_RANI.terakhirDicatat}</p> : null}
        {mode === "sendiri" && nanda ? <p className={gabung(teks.bodyS, s.redup)}>{BERANGKAT_SENDIRI.teksDicatat}</p> : null}
      </div>
    </>
  );
}

export const KarbonFormulir = ({ param }: PropsLayar) => <FormulirKarbon id={param.id} />;
export const KarbonBerangkatSendiri = ({ param }: PropsLayar) => <FormulirKarbon id={param.id} awal="sendiri" />;
export const KarbonGalatSimpan = ({ param }: PropsLayar) => <FormulirKarbon id={param.id} awal="galat" />;
