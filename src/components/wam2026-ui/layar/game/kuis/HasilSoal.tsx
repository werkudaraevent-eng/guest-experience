"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { KUIS_SOAL_CONTOH } from "../../../data/game-kuis";
import type { PropsLayar } from "../../tipe";
import { RUTE, app } from "../../rute";
import { BlokSoal, DaftarOpsi, KepalaSoal, Opsi, TopBarKuis } from "./KuisBersama";
import { angka, bacaKunci, hasilSoal } from "./logika";
import { TEKS_KUIS } from "./teks-lokal";

/** Jeda tiruan sampai MC menampilkan papan skor. */
export const JEDA_PAPAN_MS = 6000;
/** Penanda di sessionStorage: papan skor dibuka dari alur soal, jadi berlanjut sendiri ke Akhir. */
export const KUNCI_ALUR = "wam2026-ui-kuis-alur";

/*
 * Kuis / Hasil soal (16598). Jawaban benar (A, Batu) hijau dengan centang, sebaran jawaban di
 * semua opsi. Rute membawa kunci (game/kuis/hasil/a-437); a-437 memberi angka persis desain.
 * Desain hanya menggambar jawaban benar: salah dan tidak menjawab memakai susunan sama dengan +0.
 */
export function HasilSoalKuis({ param }: PropsLayar) {
  const router = useRouter();
  const hasil = hasilSoal(bacaKunci(param.kunci));

  useEffect(() => {
    const t = setTimeout(() => {
      try { sessionStorage.setItem(KUNCI_ALUR, "1"); } catch { /* abaikan */ }
      router.push(app(`${RUTE.kuis}/papan-skor`));
    }, JEDA_PAPAN_MS);
    return () => clearTimeout(t);
  }, [router]);

  return (
    <>
      <TopBarKuis />
      <KepalaSoal pil={TEKS_KUIS.hasil} />
      <BlokSoal
        judul={hasil.judul}
        nilai={`+${angka(hasil.poin)}`}
        satuan={TEKS_KUIS.untukmu}
        bilah={null}
        keterangan={`Timmu menambah ${angka(hasil.tambahTim)} dari soal ini. Sebaran jawaban ada di bawah.`}
        skormu={hasil.skormu}
        skorTim={hasil.skorTim}
      />
      <DaftarOpsi label="Sebaran jawaban">
        {KUIS_SOAL_CONTOH.opsi.map((o) => (
          <Opsi key={o.huruf} opsi={o} keadaan={o.huruf === KUIS_SOAL_CONTOH.jawaban ? "benar" : "redup"} persen />
        ))}
      </DaftarOpsi>
    </>
  );
}
