"use client";

import { SEMUA_ORANG, cariKelompok, cariOrang } from "../../../data/orang";
import { HUB_PANITIA, KEHADIRAN_PER_SESI_BOD, PROFIL_SARI_BOD } from "../../../data/peran";
import { teks } from "../../../theme/Tema";
import { Avatar, KeadaanGalat, TombolTautan } from "../../../ui";
import type { PropsLayar } from "../../tipe";
import { app } from "../../rute";
import { RP } from "../bersama/rute-peran";
import { BarisIkon, ChipBod, ChipHanyaBod, KepalaBod } from "./bersama";
import { mbtiOrang } from "./mbti";
import s from "./bod.module.css";

/*
 * 85453 BOD · Profil satu peserta (contoh Sari). Kartu tokoh dan jawaban kuesioner hanya ada untuk Sari di data;
 * peserta lain menampilkan bagian yang datanya ada. Chip jabatan ikut orang.ts (desain menulis Leader untuk Sari).
 */
export function ProfilSatu({ param }: PropsLayar) {
  const o = SEMUA_ORANG.find((x) => x.id === param.id && x.kelompok);
  const kembali = app(RP.bodProfil);
  if (!o || !o.kelompok) {
    const g = HUB_PANITIA.bukanPanitia;
    return (
      <div className={s.halaman}>
        <KepalaBod judul="Profil peserta" kembaliKe={kembali} />
        <KeadaanGalat judul={g.judul} isi={g.teks} aksi={<TombolTautan href={kembali} varian="secondary">Kembali ke Profil peserta</TombolTautan>} />
      </div>
    );
  }
  const k = cariKelompok(o.kelompok);
  const mbti = mbtiOrang(o.id);
  const sari = o.id === PROFIL_SARI_BOD.orang ? PROFIL_SARI_BOD : null;
  const sesi = KEHADIRAN_PER_SESI_BOD.sesi[0];
  const belum = (sesi.belumTercatat as readonly string[]).includes(o.id);
  const kamar = sari?.kamar ?? (o.kamar ? {
    judul: `Kamar ${o.kamar}`,
    keterangan: `Lantai ${o.kamar.charAt(0)}${o.temanSekamar ? ` · sekamar ${cariOrang(o.temanSekamar).panggilan}` : ""}`,
  } : null);

  return (
    <div className={s.halaman}>
      <KepalaBod judul="Profil peserta" kembaliKe={kembali} />
      <div className={s.orangKepala}>
        <Avatar inisial={o.inisial} nama={o.panggilan} ukuran={56} />
        <div className={s.barisTeks}>
          <h2 className={s.namaOrang}>{o.panggilan}</h2>
          <p className={`${teks.bodyS} ${s.redup}`}>{[o.departemen, `Kelompok ${k.nama}`].filter(Boolean).join(" · ")}</p>
        </div>
      </div>
      <div className={s.chips}>
        <ChipHanyaBod />
        {o.jabatan ? <ChipBod ikon="graduation-cap" nada="primary">{o.jabatan}</ChipBod> : null}
        {mbti ? <ChipBod ikon="user-focus" nada="primary">{mbti}</ChipBod> : null}
      </div>

      {sari ? (
        <section className={s.kartu} style={{ gap: 4 }} aria-label="Kartu tokoh">
          <h3 className={`${s.kicker} ${s.kickerMerah}`}>KARTU TOKOH</h3>
          <p className={s.namaOrang}>{sari.kartuTokoh.nama}</p>
          <p className={`${teks.bodyS} ${s.redup}`}>{sari.kartuTokoh.keterangan}</p>
        </section>
      ) : null}

      <h3 className={s.kicker}>DATA PRIBADI</h3>
      <div className={s.daftar}>
        {kamar ? <BarisIkon ikon="buildings" judul={kamar.judul} sub={kamar.keterangan} /> : null}
        <BarisIkon ikon="calendar-check" judul="Kehadiran" sub={belum ? `Belum tercatat di sesi absen: ${sesi.judul}` : `Hadir di sesi absen: ${sesi.judul}`} />
      </div>

      {sari ? (
        <>
          <h3 className={s.kicker}>JAWABAN KUESIONER</h3>
          <section className={s.kartu} aria-label="Jawaban kuesioner">
            {sari.jawaban.map((j) => (
              <div key={j.tanya} className={s.jawaban}>
                <p className={`${teks.bodyS} ${s.redup}`}>{j.tanya}</p>
                <p className={teks.title}>{j.jawab}</p>
              </div>
            ))}
            <p className={`${teks.bodyS} ${s.redup}`}>{sari.catatan}</p>
          </section>
        </>
      ) : null}
    </div>
  );
}
