"use client";

import { useState } from "react";
import { cariKelompok, VOTE_FOTO_TERBAIK, VOTE_SESI, type IdKelompok } from "../../../../data";
import { teks } from "../../../../theme/Tema";
import { Tombol, useToast } from "../../../../ui";
import { gabung, gayaBersama as b, TopBarGame } from "../bersama";
import { IkonGame } from "../ikon-lokal";
import { TEKS_VOTE } from "../teks-lokal";
import s from "./vote.module.css";

/*
 * 109265 Vote P04 Skala 1 sampai 5 (contoh Foto terbaik). Ketuk angka untuk menilai tiap foto.
 * Foto di desain masih kotak isian (ikon images), jadi tidak memakai foto. Desain tidak punya layar terkirim
 * untuk Foto terbaik: Kirim nilai memberi toast.
 */
export function SkalaFoto() {
  const toast = useToast();
  const judul = VOTE_SESI.find((v) => v.id === "foto-terbaik")?.judul ?? "Foto terbaik";
  const [nilai, setNilai] = useState<Record<string, number | null>>(() => Object.fromEntries(VOTE_FOTO_TERBAIK.foto.map((f) => [f.kelompok, f.nilai])));
  const sudah = Object.values(nilai).filter((n) => n !== null).length;
  const ubah = (k: IdKelompok, n: number) => setNilai((v) => ({ ...v, [k]: n }));

  return (
    <div className={b.layar}>
      <TopBarGame judul={judul} />
      <div className={gabung(b.isi, b.isiRapat)}>
        <p className={gabung(teks.bodyS, s.redup)}>{VOTE_FOTO_TERBAIK.petunjuk}</p>
        {VOTE_FOTO_TERBAIK.foto.map((f) => {
          const nama = TEKS_VOTE.fotoJudul(cariKelompok(f.kelompok).nama);
          const n = nilai[f.kelompok];
          return (
            <section key={f.kelompok} className={b.kartu} aria-label={nama}>
              <div className={s.foto} role="img" aria-label={`${nama}, belum ada foto`}><IkonGame nama="images" /></div>
              <h2 className={teks.title}>{nama}</h2>
              <div className={b.suaraMasuk}>
                <div className={s.skala} role="radiogroup" aria-label={`Nilai ${nama}`}>
                  {[1, 2, 3, 4, 5].map((i) => (
                    <button key={i} type="button" role="radio" aria-checked={n === i} aria-label={`${i} dari 5`} data-isi={n !== null && i <= n} onClick={() => ubah(f.kelompok, i)}>{i}</button>
                  ))}
                </div>
                <p className={gabung(teks.titleS, s.nilaiKet)}>{n === null ? TEKS_VOTE.belumDinilai : TEKS_VOTE.nilaimu(n)}</p>
              </div>
            </section>
          );
        })}
      </div>
      <div className={gabung(b.kaki, b.kakiRapat)}>
        <p className={gabung(teks.bodyS, s.redup)}>{TEKS_VOTE.sudahMenilai(sudah, TEKS_VOTE.jumlahFoto)}</p>
        <Tombol penuh disabled={sudah === 0} onClick={() => toast(TEKS_VOTE.toastNilai)}>{TEKS_VOTE.kirimNilai}</Tombol>
      </div>
    </div>
  );
}
