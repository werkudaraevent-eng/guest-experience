"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { KUIS_INFO, KUIS_KAMU, KUIS_SKOR_SOAL_7, KUIS_SOAL_CONTOH } from "../../../data/game-kuis";
import { cariKelompok } from "../../../data/orang";
import { teks } from "../../../theme/Tema";
import { RUTE, app } from "../../rute";
import { KUNCI_ALUR } from "./HasilSoal";
import { HeaderGame } from "./KuisBersama";
import { angka } from "./logika";
import { TEKS_KUIS } from "./teks-lokal";
import s from "./papan-skor.module.css";

/** Jeda tiruan sampai kuis selesai (alur demo melompat dari soal 7 ke layar Akhir). */
export const JEDA_AKHIR_MS = 6000;

/*
 * Kuis / Papan skor (16644), setelah soal 7 dari 18. Baris kelompokmu (Paralayang) bersorot.
 * Dibuka dari Hasil soal: berlanjut sendiri ke Akhir. Dibuka dari Akhir atau indeks: tetap diam.
 */
export function PapanSkorKuis() {
  const router = useRouter();
  const idKamu = KUIS_INFO.kelompokContoh ?? "paralayang";
  const kamu = KUIS_SKOR_SOAL_7.find((b) => b.kelompok === idKamu);
  const namaKamu = cariKelompok(idKamu).nama;
  const soal = `soal ${KUIS_SOAL_CONTOH.nomor} dari ${KUIS_SOAL_CONTOH.dari}`;

  useEffect(() => {
    let dariAlur = false;
    try {
      dariAlur = sessionStorage.getItem(KUNCI_ALUR) === "1";
      sessionStorage.removeItem(KUNCI_ALUR);
    } catch { /* abaikan */ }
    if (!dariAlur) return;
    const t = setTimeout(() => router.push(app(`${RUTE.kuis}/akhir`)), JEDA_AKHIR_MS);
    return () => clearTimeout(t);
  }, [router]);

  return (
    <>
      <HeaderGame
        chip={`Skor tim ${angka(KUIS_KAMU.hasilSoal7.skorTim)}`}
        eyebrow={TEKS_KUIS.eyebrowPapan}
        angkaBesar={String(kamu?.peringkat ?? "")}
        ringkas={`${namaKamu} di peringkat ${kamu?.peringkat} setelah ${soal}`}
      />
      <section className={s.daftar} aria-labelledby="kuis-papan-judul">
        <h2 id="kuis-papan-judul" className={`${teks.label} ${s.redup}`}>SETELAH {soal.toUpperCase()}</h2>
        <ol className={s.baris}>
          {KUIS_SKOR_SOAL_7.map((b) => (
            <li key={b.kelompok} className={s.peringkat} data-kamu={b.kelompok === idKamu || undefined} aria-current={b.kelompok === idKamu ? "true" : undefined}>
              <span className={`${teks.heading3} ${s.urut}`}>{b.peringkat}</span>
              <span className={`${teks.title} ${s.nama}`}>{cariKelompok(b.kelompok).nama} · {TEKS_KUIS.anggotaPerKelompok} anggota</span>
              <span className={teks.title}>{angka(b.skor)}</span>
            </li>
          ))}
        </ol>
        <p className={`${teks.bodyS} ${s.redup}`}>{TEKS_KUIS.catatanPapan}</p>
      </section>
    </>
  );
}
