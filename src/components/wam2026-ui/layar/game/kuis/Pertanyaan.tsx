"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { KUIS_KAMU, KUIS_POIN, KUIS_SOAL_CONTOH } from "../../../data/game-kuis";
import { RUTE, app } from "../../rute";
import { BlokSoal, DaftarOpsi, KepalaSoal, Opsi, TopBarKuis } from "./KuisBersama";
import { SISA_AWAL_MS, detikTersisa, isiBilah, nilaiSaatIni, tulisKunci, type Huruf } from "./logika";
import { TEKS_KUIS } from "./teks-lokal";

/** Langkah hitung mundur, ms. */
export const LANGKAH_MS = 100;

/*
 * Kuis / Pertanyaan (16502). Soal dibaca di layar besar; HP menampilkan nilai yang turun
 * dari 440 (14 detik lagi) sampai 300. Ketuk satu opsi: jawaban terkunci dengan nilai saat itu,
 * lalu pindah ke Terjawab. Waktu habis tanpa jawaban: Hasil soal sebagai tidak menjawab.
 */
export function PertanyaanKuis() {
  const router = useRouter();
  const [sisa, setSisa] = useState(SISA_AWAL_MS);
  const selesai = useRef(false);

  useEffect(() => {
    const t = setInterval(() => setSisa((v) => Math.max(0, v - LANGKAH_MS)), LANGKAH_MS);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (sisa > 0 || selesai.current) return;
    selesai.current = true;
    router.push(app(`${RUTE.kuis}/hasil/${tulisKunci(null)}`));
  }, [sisa, router]);

  const pilih = (huruf: Huruf) => {
    if (selesai.current) return;
    selesai.current = true;
    router.push(app(`${RUTE.kuis}/terjawab/${tulisKunci({ huruf, nilai: nilaiSaatIni(sisa) })}`));
  };

  return (
    <>
      <TopBarKuis />
      <KepalaSoal pil={KUIS_SOAL_CONTOH.tingkat} />
      <BlokSoal
        judul={KUIS_SOAL_CONTOH.petunjuk}
        nilai={String(nilaiSaatIni(sisa))}
        satuan={TEKS_KUIS.nilaiSaatIni}
        bilah={isiBilah(sisa)}
        keterangan={`${detikTersisa(sisa)} detik lagi · turun sampai ${KUIS_POIN.benarMin}`}
        skormu={KUIS_KAMU.sebelumSoal7.skormu}
        skorTim={KUIS_KAMU.sebelumSoal7.skorTim}
      />
      <DaftarOpsi label="Pilihan jawaban">
        {KUIS_SOAL_CONTOH.opsi.map((o) => (
          <Opsi key={o.huruf} opsi={o} keadaan="biasa" onPilih={() => pilih(o.huruf)} />
        ))}
      </DaftarOpsi>
    </>
  );
}
