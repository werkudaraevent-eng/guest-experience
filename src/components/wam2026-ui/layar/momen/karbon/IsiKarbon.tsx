"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Banner, Input, Switch, Tombol, useToast } from "../../../ui";
import { teks } from "../../../theme/Tema";
import { KARBON_RANI } from "../../../data/karbon";
import { Bilah, RUTE_KARBON, gabung } from "./bagian";
import {
  BATAS_KM, BATAS_PORSI, ISIAN_AWAL, PILIHAN_MODA, PILIHAN_PENGHUNI, hitungKarbon, periksaIsian, simpanIsian, teksKg, useIsianKarbon,
  type GalatIsian, type IsianKarbon, type Moda, type Penghuni,
} from "./hitung";
import { TEKS_ISI } from "./teks-karbon";
import s from "./karbon.module.css";

/*
 * Isi jejak karbon oleh peserta (permintaan pemilik 19 Des: "bisa di isi khusus peserta seperti sebelumnya").
 * Desain halaman 14 hanya punya versi baca saja, jadi formulir ini memakai gaya halaman yang sama:
 * bilah, kartu putih bergaris, pilihan 48 px. Isian disimpan di sessionStorage (data dummy).
 * Panitia dan intern tetap mengisi lewat layar mereka sendiri (layar/peran/karbon-intern).
 */

type Draf = { berangkat: Moda; kmBerangkat: string; pulangSama: boolean; pulang: Moda; kmPulang: string; penghuni: Penghuni; porsi: string };

const keDraf = (i: IsianKarbon): Draf => ({
  berangkat: i.berangkat.moda,
  kmBerangkat: i.berangkat.moda === "rombongan" ? "" : String(i.berangkat.km),
  pulangSama: i.pulangSama,
  pulang: i.pulang.moda,
  kmPulang: i.pulang.moda === "rombongan" ? "" : String(i.pulang.km),
  penghuni: i.penghuni,
  porsi: String(i.porsi),
});

const angka = (t: string) => (t.trim() === "" ? Number.NaN : Number(t.replace(",", ".")));

const keIsian = (d: Draf): IsianKarbon => ({
  berangkat: { moda: d.berangkat, km: d.berangkat === "rombongan" ? ISIAN_AWAL.berangkat.km : angka(d.kmBerangkat) },
  pulangSama: d.pulangSama,
  pulang: { moda: d.pulang, km: d.pulang === "rombongan" ? ISIAN_AWAL.pulang.km : angka(d.kmPulang) },
  penghuni: d.penghuni,
  porsi: angka(d.porsi),
});

/** Hitungan sementara: kolom kosong atau tidak sah dihitung 0 supaya angka tetap tampil saat mengetik. */
function totalSementara(i: IsianKarbon) {
  const aman = (n: number) => (Number.isFinite(n) ? n : 0);
  return hitungKarbon({ ...i, berangkat: { ...i.berangkat, km: aman(i.berangkat.km) }, pulang: { ...i.pulang, km: aman(i.pulang.km) }, porsi: aman(i.porsi) }).total;
}

/** Grup pilihan satu jawaban (radio), tiap pilihan 48 px. */
function Pilihan<T extends string | number>({ label, nilai, pilihan, onPilih }: { label: string; nilai: T; pilihan: { nilai: T; label: string }[]; onPilih: (n: T) => void }) {
  return (
    <div role="radiogroup" aria-label={label} className={gabung(s.pilihan, pilihan.length === 3 && s.pilihanTiga)}>
      {pilihan.map((p) => (
        <button key={String(p.nilai)} type="button" role="radio" aria-checked={p.nilai === nilai} className={gabung(teks.titleS, s.opsi)} onClick={() => onPilih(p.nilai)}>
          {p.label}
        </button>
      ))}
    </div>
  );
}

function Perjalanan({ judul, sub, moda, km, galat, onModa, onKm }: { judul: string; sub?: string; moda: Moda; km: string; galat?: string; onModa: (m: Moda) => void; onKm: (km: string) => void }) {
  return (
    <>
      <Pilihan label={`${judul}: naik apa`} nilai={moda} pilihan={PILIHAN_MODA} onPilih={onModa} />
      {moda === "rombongan" ? (
        <p className={gabung(teks.bodyS, s.redup)}>{TEKS_ISI.rombonganBantuan}</p>
      ) : (
        <Input
          label={TEKS_ISI.km}
          type="number"
          inputMode="numeric"
          min={1}
          max={BATAS_KM}
          value={km}
          onChange={(e) => onKm(e.target.value)}
          galat={galat}
          bantuan={sub ?? TEKS_ISI.kmBantuan}
        />
      )}
    </>
  );
}

export function IsiKarbon() {
  const router = useRouter();
  const toast = useToast();
  const tersimpan = useIsianKarbon();
  const [draf, setDraf] = useState<Draf | null>(null);
  const [galat, setGalat] = useState<GalatIsian>({});
  // Draf dibuat dari isian tersimpan saat pertama dipakai; sebelum itu tampilkan isian tersimpan apa adanya.
  const d = draf ?? keDraf(tersimpan ?? ISIAN_AWAL);
  const ubah = (sebagian: Partial<Draf>) => setDraf({ ...d, ...sebagian });
  const isian = keIsian(d);
  const total = Math.round(totalSementara(isian));
  const adaGalat = Object.keys(galat).length > 0;

  const simpan = () => {
    const g = periksaIsian(isian);
    setGalat(g);
    if (Object.keys(g).length > 0) return;
    simpanIsian(isian);
    toast(TEKS_ISI.tersimpan(teksKg(hitungKarbon(isian).total)));
    router.push(RUTE_KARBON.utama);
  };

  const pakaiPanitia = () => {
    simpanIsian(null);
    setDraf(null);
    setGalat({});
    toast(TEKS_ISI.dikembalikan, "info");
    router.push(RUTE_KARBON.utama);
  };

  return (
    <div className={s.halaman}>
      <Bilah judul={TEKS_ISI.judul} />
      <p className={gabung(teks.bodyM, s.redup)}>{TEKS_ISI.pengantar}</p>

      <div className={s.perkiraan} aria-live="polite">
        <span className={gabung(teks.kicker, s.redup)}>{TEKS_ISI.perkiraan}</span>
        <span className={teks.numeralS}>{total}</span>
        <span className={gabung(teks.bodyS, s.redup)}>{KARBON_RANI.satuan}</span>
      </div>

      <form className={s.formulir} noValidate onSubmit={(e) => { e.preventDefault(); simpan(); }}>
        {adaGalat ? <Banner jenis="galat">{TEKS_ISI.galat}</Banner> : null}

        <fieldset className={s.grupIsi}>
          <legend className={s.judulGrup}>
            <span className={teks.heading3}>{TEKS_ISI.berangkat}</span>
            <span className={gabung(teks.bodyS, s.redup)}>{TEKS_ISI.berangkatSub}</span>
          </legend>
          <Perjalanan
            judul={TEKS_ISI.berangkat}
            moda={d.berangkat}
            km={d.kmBerangkat}
            galat={galat.kmBerangkat}
            onModa={(m) => ubah({ berangkat: m })}
            onKm={(km) => ubah({ kmBerangkat: km })}
          />
        </fieldset>

        <fieldset className={s.grupIsi}>
          <legend className={s.judulGrup}><span className={teks.heading3}>{TEKS_ISI.pulang}</span></legend>
          <div className={s.barisSwitch}>
            <span className={teks.title} aria-hidden>{TEKS_ISI.pulangSama}</span>
            <Switch nyala={d.pulangSama} label={TEKS_ISI.pulangSama} onUbah={(n) => ubah({ pulangSama: n, pulang: n ? d.pulang : d.berangkat, kmPulang: n ? d.kmPulang : d.kmBerangkat })} />
          </div>
          {d.pulangSama ? null : (
            <Perjalanan
              judul={TEKS_ISI.pulang}
              moda={d.pulang}
              km={d.kmPulang}
              galat={galat.kmPulang}
              onModa={(m) => ubah({ pulang: m })}
              onKm={(km) => ubah({ kmPulang: km })}
            />
          )}
        </fieldset>

        <fieldset className={s.grupIsi}>
          <legend className={s.judulGrup}>
            <span className={teks.heading3}>{TEKS_ISI.kamar}</span>
            <span className={gabung(teks.bodyS, s.redup)}>{TEKS_ISI.kamarSub}</span>
          </legend>
          <Pilihan label={`${TEKS_ISI.kamar}: sekamar dengan`} nilai={d.penghuni} pilihan={PILIHAN_PENGHUNI} onPilih={(p) => ubah({ penghuni: p })} />
        </fieldset>

        <fieldset className={s.grupIsi}>
          <legend className={s.judulGrup}><span className={teks.heading3}>{TEKS_ISI.makan}</span></legend>
          <Input
            label={TEKS_ISI.porsi}
            type="number"
            inputMode="numeric"
            min={0}
            max={BATAS_PORSI}
            value={d.porsi}
            onChange={(e) => ubah({ porsi: e.target.value })}
            galat={galat.porsi}
            bantuan={TEKS_ISI.porsiBantuan}
          />
        </fieldset>

        <p className={gabung(teks.bodyS, s.redup)}>{TEKS_ISI.perangkat}</p>

        <Tombol type="submit" penuh>{TEKS_ISI.simpan}</Tombol>
        {tersimpan ? <Tombol type="button" varian="quiet" penuh onClick={pakaiPanitia}>{TEKS_ISI.pakaiDataPanitia}</Tombol> : null}
      </form>
    </div>
  );
}
