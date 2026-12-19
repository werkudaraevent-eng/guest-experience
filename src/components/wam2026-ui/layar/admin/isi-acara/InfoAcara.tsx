"use client";

import { useState, type ReactNode } from "react";
import { PESERTA } from "../../../data/orang";
import { teks } from "../../../theme/Tema";
import { Chip, Tombol } from "../../../ui";
import { HalamanKelola, KartuAdmin, KepalaKartu, Pilihan, TAB_ISI_ACARA, gayaAdmin as k, simpanTiruan, useKeadaanDemo } from "../bersama/Kerangka";
import { BarisSaklar, Isian, Pemberitahuan, gabung } from "./Bagian";
import { INFO_AWAL, TEKS_INFO, type InfoAcara as Info } from "./data-lokal";
import s from "./isi-acara.module.css";

/*
 * Isi acara → Info acara (desain 34): Tersimpan 63574, Galat isian 63761.
 * Empat kartu, masing-masing dengan Simpan sendiri. Simpan tiruan di memori.
 */

type Kartu = "acara" | "hotel" | "kontak" | "tagihan";
const KUNCI: Record<Kartu, (keyof Info)[]> = {
  acara: ["nama", "kota"],
  hotel: ["hotel", "alamat", "checkIn", "jamCheckIn", "checkOut", "jamCheckOut"],
  kontak: ["panitiaUtama", "kontakKamar", "kontakPerjalanan"],
  tagihan: ["listrik", "air", "lpg", "sampah", "final"],
};

const BULAN = ["jan", "feb", "mar", "apr", "mei", "jun", "jul", "agu", "sep", "okt", "nov", "des"];
/** "Sel, 5 Jan 2027" jadi angka urut hari; null bila tidak terbaca. */
const tanggal = (t: string): number | null => {
  const m = /(\d{1,2})\s+([A-Za-z]{3})[a-z]*\s+(\d{4})/.exec(t);
  if (!m) return null;
  const b = BULAN.indexOf(m[2].toLowerCase());
  return b < 0 ? null : Number(m[3]) * 400 + b * 32 + Number(m[1]);
};
const jamSah = (j: string) => !j.trim() || /^\d{1,2}[.:]\d{2}$/.test(j.trim());

export function InfoAcara() {
  const keadaan = useKeadaanDemo();
  const [tersimpan, setTersimpan] = useState<Info>(INFO_AWAL);
  const [isi, setIsi] = useState<Info>(INFO_AWAL);
  const [coba, setCoba] = useState<Record<Kartu, boolean>>({ acara: false, hotel: false, kontak: false, tagihan: false });
  const [menyimpan, setMenyimpan] = useState<Kartu | null>(null);
  const [banner, setBanner] = useState<{ jenis: "sukses" | "galat"; teks: string } | null>(null);

  const [keadaanLalu, setKeadaanLalu] = useState<string | null>(null);
  if (keadaan !== keadaanLalu) {
    setKeadaanLalu(keadaan);
    if (keadaan === "tersimpan") setBanner({ jenis: "sukses", teks: TEKS_INFO.tersimpan });
    if (keadaan === "galat") {
      setIsi((x) => ({ ...x, nama: "", checkOut: "Sen, 4 Jan 2027", final: true }));
      setCoba({ acara: true, hotel: true, kontak: false, tagihan: true });
      setBanner({ jenis: "galat", teks: TEKS_INFO.galat });
    }
  }

  const set = <K extends keyof Info>(kunci: K, nilai: Info[K]) => setIsi((x) => ({ ...x, [kunci]: nilai }));
  const kotor = (kartu: Kartu) => KUNCI[kartu].some((x) => isi[x] !== tersimpan[x]);
  const terisi = [isi.listrik, isi.air, isi.lpg, isi.sampah].filter((x) => x.trim()).length;

  const galat = {
    nama: !isi.nama.trim() ? TEKS_INFO.namaGalat : undefined,
    jamCheckIn: !jamSah(isi.jamCheckIn) ? "Tulis jam seperti 17.30" : undefined,
    jamCheckOut: !jamSah(isi.jamCheckOut) ? "Tulis jam seperti 10.00" : undefined,
    checkOut: (() => {
      const a = tanggal(isi.checkIn);
      const b = tanggal(isi.checkOut);
      if (isi.checkOut.trim() && b === null) return "Tulis tanggal seperti Jum, 8 Jan 2027";
      if (a !== null && b !== null && b <= a) return TEKS_INFO.checkoutGalat;
      return undefined;
    })(),
    checkIn: isi.checkIn.trim() && tanggal(isi.checkIn) === null ? "Tulis tanggal seperti Sel, 5 Jan 2027" : undefined,
    final: isi.final && terisi < 4 ? TEKS_INFO.finalGalat : undefined,
  };
  const galatKartu: Record<Kartu, boolean> = {
    acara: Boolean(galat.nama),
    hotel: Boolean(galat.checkIn || galat.checkOut || galat.jamCheckIn || galat.jamCheckOut),
    kontak: false,
    tagihan: Boolean(galat.final),
  };
  const tampilGalat = (kartu: Kartu, pesan?: string) => (coba[kartu] ? pesan : undefined);

  async function simpan(kartu: Kartu) {
    setCoba((c) => ({ ...c, [kartu]: true }));
    if (galatKartu[kartu]) { setBanner({ jenis: "galat", teks: TEKS_INFO.galat }); return; }
    setMenyimpan(kartu);
    await simpanTiruan(false, 400);
    setTersimpan((t) => ({ ...t, ...Object.fromEntries(KUNCI[kartu].map((x) => [x, isi[x]])) }));
    setMenyimpan(null);
    setCoba((c) => ({ ...c, [kartu]: false }));
    setBanner({ jenis: "sukses", teks: TEKS_INFO.tersimpan });
  }

  const kakiSimpan = (kartu: Kartu, lain?: ReactNode) => (
    <div className={s.infoKaki}>
      {lain}
      <Tombol onClick={() => simpan(kartu)} disabled={!kotor(kartu) && !coba[kartu]} memuat={menyimpan === kartu}>Simpan</Tombol>
    </div>
  );

  const pilihanOrang = [{ nilai: "", label: "Tanpa kontak" }, ...PESERTA.filter((o) => o.peranLain.includes("panitia") || ["laras", "eko", "sari"].includes(o.id)).map((o) => ({ nilai: o.id, label: o.panggilan }))];

  return (
    <HalamanKelola
      remah={["WAM", "Untuk peserta", "Isi acara", "Info acara"]}
      judul="Info acara"
      keterangan={TEKS_INFO.keterangan}
      tab={TAB_ISI_ACARA}
    >
      {banner ? <Pemberitahuan jenis={banner.jenis} onTutup={banner.jenis === "galat" ? () => setBanner(null) : undefined}>{banner.teks}</Pemberitahuan> : null}

      <div className={s.infoGrid}>
        <div className={s.infoKolom}>
          <KartuAdmin>
            <KepalaKartu judul="Acara" />
            <Isian label="Nama acara" nilai={isi.nama} onUbah={(v) => set("nama", v)} batas={80} galat={tampilGalat("acara", galat.nama)} />
            <Isian label="Kota (boleh kosong)" nilai={isi.kota} onUbah={(v) => set("kota", v)} />
            <p className={s.catatanKotak}>{TEKS_INFO.tanggal}</p>
            {kakiSimpan("acara")}
          </KartuAdmin>

          <KartuAdmin>
            <KepalaKartu judul="Hotel" />
            <Isian label="Nama hotel (boleh kosong)" nilai={isi.hotel} onUbah={(v) => set("hotel", v)} />
            <Isian label="Alamat (boleh kosong)" nilai={isi.alamat} onUbah={(v) => set("alamat", v)} />
            <div className={k.duaKolom}>
              <Isian label="Check-in (boleh kosong)" nilai={isi.checkIn} onUbah={(v) => set("checkIn", v)} ikonAwal="calendar-blank" galat={tampilGalat("hotel", galat.checkIn)} />
              <Isian label="Jam check-in" nilai={isi.jamCheckIn} onUbah={(v) => set("jamCheckIn", v)} ikonAwal="clock" inputMode="decimal" galat={tampilGalat("hotel", galat.jamCheckIn)} />
              <Isian label="Check-out (boleh kosong)" nilai={isi.checkOut} onUbah={(v) => set("checkOut", v)} ikonAwal="calendar-blank" galat={tampilGalat("hotel", galat.checkOut)} />
              <Isian label="Jam check-out" nilai={isi.jamCheckOut} onUbah={(v) => set("jamCheckOut", v)} ikonAwal="clock" inputMode="decimal" galat={tampilGalat("hotel", galat.jamCheckOut)} />
            </div>
            {kakiSimpan("hotel")}
          </KartuAdmin>
        </div>

        <div className={s.infoKolom}>
          <KartuAdmin>
            <KepalaKartu judul="Kontak panitia" keterangan={TEKS_INFO.kontakTeks} />
            <Pilihan label="Panitia utama (boleh kosong)" bantuan={TEKS_INFO.bantuUtama} pilihan={pilihanOrang} value={isi.panitiaUtama} onChange={(e) => set("panitiaUtama", e.target.value)} />
            <Pilihan label="Kamar" bantuan={TEKS_INFO.bantuKamar} pilihan={pilihanOrang} value={isi.kontakKamar} onChange={(e) => set("kontakKamar", e.target.value)} />
            <Pilihan label="Perjalanan" bantuan={TEKS_INFO.bantuPerjalanan} pilihan={pilihanOrang} value={isi.kontakPerjalanan} onChange={(e) => set("kontakPerjalanan", e.target.value)} />
            {kakiSimpan("kontak")}
          </KartuAdmin>

          <KartuAdmin>
            <KepalaKartu judul="Tagihan hotel" keterangan={TEKS_INFO.tagihanTeks} aksi={tersimpan.final ? <Chip nada="sukses">Final</Chip> : <Chip>Sementara</Chip>} />
            <div className={k.duaKolom}>
              <Isian label="Listrik" nilai={isi.listrik} onUbah={(v) => set("listrik", v.replace(/[^0-9.,]/g, ""))} akhiran="kWh" inputMode="decimal" />
              <Isian label="Air" nilai={isi.air} onUbah={(v) => set("air", v.replace(/[^0-9.,]/g, ""))} akhiran="m³" inputMode="decimal" />
              <Isian label="LPG" nilai={isi.lpg} onUbah={(v) => set("lpg", v.replace(/[^0-9.,]/g, ""))} akhiran="kg" inputMode="decimal" />
              <Isian label="Sampah" nilai={isi.sampah} onUbah={(v) => set("sampah", v.replace(/[^0-9.,]/g, ""))} akhiran="kg" inputMode="decimal" />
            </div>
            <BarisSaklar judul="Tandai final" keterangan={terisi < 4 ? TEKS_INFO.finalBelum(terisi) : TEKS_INFO.finalTeks} nyala={isi.final} onUbah={(v) => set("final", v)} />
            {tampilGalat("tagihan", galat.final) ? <p className={s.isianPesanGalat} role="alert">{galat.final}</p> : null}
            {kakiSimpan("tagihan")}
          </KartuAdmin>
        </div>
      </div>
      <p className={gabung(teks.bodyS, k.redup, s.tersembunyi)} aria-live="polite">{menyimpan ? "Menyimpan" : ""}</p>
    </HalamanKelola>
  );
}
