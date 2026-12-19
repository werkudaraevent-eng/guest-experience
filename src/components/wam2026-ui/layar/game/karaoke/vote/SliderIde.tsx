"use client";

import { useState } from "react";
import { VOTE_IDE_TERBAIK, VOTE_SESI } from "../../../../data";
import { useToast } from "../../../../ui";
import { gayaBersama as b, KakiKirim, KartuKriteria, KartuPenampilan, TopBarGame } from "../bersama";
import { rataRata, type NilaiKriteria } from "../penilaian";
import { TEKS_PENILAIAN, TEKS_VOTE } from "../teks-lokal";

/*
 * 108811 Vote P05 Slider kriteria, pemilih BOD (contoh Ide terbaik). Dua kriteria 0 sampai 100, awal sesuai desain (82, 88).
 * Ikon info di Top bar desain tidak diberi isi sheet untuk Vote, jadi tidak dipasang. Kirim memberi toast (tidak ada frame terkirim).
 */
const KRITERIA = VOTE_IDE_TERBAIK.kriteria.map((k) => ({ ...k, penanda: [50, 70, 85, 100] }));
const ID = KRITERIA.map((k) => k.id);

export function SliderIde() {
  const toast = useToast();
  const judul = VOTE_SESI.find((v) => v.id === "ide-terbaik")?.judul ?? "Ide terbaik";
  const [nilai, setNilai] = useState<NilaiKriteria>(() => Object.fromEntries(KRITERIA.map((k) => [k.id, k.nilai])));
  const rata = rataRata(nilai, ID);
  return (
    <div className={b.layar}>
      <TopBarGame judul={judul} />
      <div className={b.isi}>
        <KartuPenampilan chip={TEKS_VOTE.ideChip} kelompok={VOTE_IDE_TERBAIK.kelompok} nama={TEKS_VOTE.ideJudul} info={TEKS_VOTE.ideInfo} />
        {KRITERIA.map((k) => (
          <KartuKriteria key={k.id} kriteria={k} nilai={nilai[k.id]} onUbah={(n) => setNilai((v) => ({ ...v, [k.id]: n }))} />
        ))}
      </div>
      <KakiKirim
        rata={rata}
        label={rata === null ? TEKS_PENILAIAN.rataBelum : TEKS_PENILAIAN.rataAda}
        tombol={TEKS_PENILAIAN.kirim}
        aktif={rata !== null}
        onKirim={() => toast(TEKS_VOTE.toastPenilaian)}
      />
    </div>
  );
}
