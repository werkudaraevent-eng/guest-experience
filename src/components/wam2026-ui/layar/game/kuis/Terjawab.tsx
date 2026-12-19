"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { KUIS_KAMU, KUIS_SOAL_CONTOH } from "../../../data/game-kuis";
import type { PropsLayar } from "../../tipe";
import { RUTE, app } from "../../rute";
import { BlokSoal, DaftarOpsi, KepalaSoal, Opsi, TopBarKuis } from "./KuisBersama";
import { SISA_AWAL_MS, bacaKunci, isiBilah, teksTerkunci, tulisKunci } from "./logika";
import { TEKS_KUIS } from "./teks-lokal";

/** Jeda tiruan sampai waktu soal habis dan MC membuka hasil. */
export const JEDA_HASIL_MS = 5000;

/*
 * Kuis / Terjawab (16552). Pilihan terkunci (gembok), opsi lain redup. Rute membawa kunci,
 * mis. game/kuis/terjawab/a-437. Sesudah waktu habis, Hasil soal terbuka sendiri.
 */
export function TerjawabKuis({ param }: PropsLayar) {
  const router = useRouter();
  const kunci = bacaKunci(param.kunci) ?? { huruf: KUIS_SOAL_CONTOH.jawaban, nilai: KUIS_SOAL_CONTOH.terkunci };

  const rute = app(`${RUTE.kuis}/hasil/${tulisKunci(kunci)}`);

  useEffect(() => {
    const t = setTimeout(() => router.push(rute), JEDA_HASIL_MS);
    return () => clearTimeout(t);
  }, [router, rute]);

  return (
    <>
      <TopBarKuis />
      <KepalaSoal pil={KUIS_SOAL_CONTOH.tingkat} />
      <BlokSoal
        judul={KUIS_SOAL_CONTOH.petunjuk}
        nilai={String(kunci.nilai)}
        satuan={TEKS_KUIS.nilaiSaatIni}
        bilah={isiBilah(SISA_AWAL_MS)}
        keterangan={teksTerkunci(kunci)}
        skormu={KUIS_KAMU.sebelumSoal7.skormu}
        skorTim={KUIS_KAMU.sebelumSoal7.skorTim}
      />
      <DaftarOpsi label="Pilihan jawaban">
        {KUIS_SOAL_CONTOH.opsi.map((o) => (
          <Opsi key={o.huruf} opsi={o} keadaan={o.huruf === kunci.huruf ? "terpilih" : "redup"} />
        ))}
      </DaftarOpsi>
    </>
  );
}
