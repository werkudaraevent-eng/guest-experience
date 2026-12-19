"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { KUIS_KAMU, KUIS_SOAL_CONTOH } from "../../../data/game-kuis";
import { Banner } from "../../../ui";
import { RUTE, app } from "../../rute";
import { BlokSoal, DaftarOpsi, KepalaSoal, Opsi, TopBarKuis } from "./KuisBersama";
import { SISA_AWAL_MS, isiBilah, nilaiSaatIni, tulisKunci } from "./logika";
import { TEKS_KUIS } from "./teks-lokal";
import s from "./terputus.module.css";

/** Jeda tiruan sampai koneksi pulih. */
export const JEDA_SAMBUNG_MS = 5000;

/*
 * Kuis / Terputus (16826). Banner Offline, nilai berhenti di 440, jawaban A tetap terkunci.
 * Desain tidak memberi tombol: aplikasi mencoba lagi sendiri, lalu membuka Hasil soal
 * dengan jawaban yang sudah terkunci (A, 437 dari data).
 */
export function TerputusKuis() {
  const router = useRouter();

  useEffect(() => {
    const kunci = tulisKunci({ huruf: KUIS_SOAL_CONTOH.jawaban, nilai: KUIS_SOAL_CONTOH.terkunci });
    const t = setTimeout(() => router.push(app(`${RUTE.kuis}/hasil/${kunci}`)), JEDA_SAMBUNG_MS);
    return () => clearTimeout(t);
  }, [router]);

  return (
    <>
      <TopBarKuis />
      <div className={s.banner}>
        <Banner jenis="offline">{TEKS_KUIS.terputus}</Banner>
      </div>
      <KepalaSoal pil={KUIS_SOAL_CONTOH.tingkat} />
      <BlokSoal
        judul={KUIS_SOAL_CONTOH.petunjuk}
        nilai={String(nilaiSaatIni(SISA_AWAL_MS))}
        satuan={TEKS_KUIS.nilaiSaatIni}
        bilah={isiBilah(SISA_AWAL_MS)}
        keterangan={TEKS_KUIS.menyambung}
        skormu={KUIS_KAMU.sebelumSoal7.skormu}
        skorTim={KUIS_KAMU.sebelumSoal7.skorTim}
      />
      <DaftarOpsi label="Pilihan jawaban">
        {KUIS_SOAL_CONTOH.opsi.map((o) => (
          <Opsi key={o.huruf} opsi={o} keadaan={o.huruf === KUIS_SOAL_CONTOH.jawaban ? "terpilih" : "redup"} />
        ))}
      </DaftarOpsi>
    </>
  );
}
