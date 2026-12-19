"use client";

import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { cariOrang, VOTE_GAGAL, VOTE_INFO, VOTE_KOSTUM, VOTE_KOSTUM_KANDIDAT } from "../../../../data";
import { teks } from "../../../../theme/Tema";
import { Tombol } from "../../../../ui";
import { app } from "../../../rute";
import { ChipGame, gabung, gayaBersama as b, TopBarGame } from "../bersama";
import { IkonGame } from "../ikon-lokal";
import { POLA, TEKS_VOTE } from "../teks-lokal";
import s from "./vote.module.css";

/*
 * Vote Kostum terbaik, pilih satu orang (21b). 109196 P03, 109433 P09 Gagal kirim.
 * Pilihan disimpan di sessionStorage: layar Terkirim menampilkan nama yang dipilih, Ubah pilihan membukanya lagi.
 * Awal = pilihan Yoga di desain (Nanda), karena pilihan bisa diubah selama vote dibuka.
 */

export const KUNCI_PILIHAN_VOTE = "wam2026-ui-vote-kostum";

export function bacaPilihanVote(): string {
  try {
    const id = sessionStorage.getItem(KUNCI_PILIHAN_VOTE);
    if (id && VOTE_KOSTUM_KANDIDAT.some((k) => k.idOrang === id && k.bisaDipilih)) return id;
  } catch { /* abaikan */ }
  return VOTE_KOSTUM.pilihanYoga.idOrang;
}

const tanpaLangganan = () => () => {};
const pilihanAwal = () => VOTE_KOSTUM.pilihanYoga.idOrang;

/** Pilihan tersimpan di sessionStorage; render server dan hidrasi memakai pilihan desain. */
export function usePilihanVoteTersimpan(): string {
  return useSyncExternalStore(tanpaLangganan, bacaPilihanVote, pilihanAwal);
}

function PilihSatuOrang({ gagal = false }: { gagal?: boolean }) {
  const router = useRouter();
  const tersimpan = usePilihanVoteTersimpan();
  const [pilihan, setPilih] = useState<string | null>(null);
  const pilih = pilihan ?? tersimpan;

  const kirim = () => {
    try { sessionStorage.setItem(KUNCI_PILIHAN_VOTE, pilih); } catch { /* abaikan */ }
    router.push(app(POLA.voteTerkirim));
  };

  return (
    <div className={b.layar}>
      <TopBarGame judul={VOTE_INFO.judul} />
      <div className={gabung(b.isi, b.isiRapat)}>
        {gagal ? (
          <div className={s.galat} role="alert">
            <IkonGame nama="warning-circle" />
            <p className={teks.bodyS}>{VOTE_GAGAL.kirim.teks}</p>
            <button type="button" className={s.kirimLagi} onClick={kirim}>{VOTE_GAGAL.kirim.tombol}</button>
          </div>
        ) : null}
        <div className={s.keterangan}>
          <ChipGame nada="krem" ikon="clock">Sisa {VOTE_KOSTUM.sisa}</ChipGame>
          <p className={gabung(teks.bodyS, s.redup)}>{TEKS_VOTE.petunjukPilih}</p>
        </div>
        <div className={s.kandidat} role="radiogroup" aria-label={VOTE_INFO.judul}>
          {VOTE_KOSTUM_KANDIDAT.map((k) => {
            const o = cariOrang(k.idOrang);
            const isi = (
              <>
                <span className={s.avatar} aria-hidden>{o.inisial}</span>
                <span className={s.kolom}>
                  <span className={teks.title}>{o.panggilan}</span>
                  <span className={gabung(teks.bodyS, s.redup)}>{k.keterangan}</span>
                </span>
              </>
            );
            if (!k.bisaDipilih) return <div key={k.idOrang} className={s.baris} aria-disabled="true">{isi}</div>;
            const aktif = pilih === k.idOrang;
            return (
              <button key={k.idOrang} type="button" role="radio" aria-checked={aktif} className={s.baris} onClick={() => setPilih(k.idOrang)}>
                {isi}
                <span className={s.radio} data-pilih={aktif} aria-hidden>{aktif ? <IkonGame nama="check-claro" ukuran={16} /> : null}</span>
              </button>
            );
          })}
        </div>
      </div>
      <div className={gabung(b.kaki, b.kakiRapat)}>
        <Tombol penuh onClick={kirim}>{TEKS_VOTE.kirimPilihan}</Tombol>
      </div>
    </div>
  );
}

/** 109196 Vote P03 Pilih satu orang. */
export function PilihKostum() {
  return <PilihSatuOrang />;
}

/** 109433 Vote P09 Gagal kirim: banner galat dengan Kirim lagi. */
export function PilihKostumGagal() {
  return <PilihSatuOrang gagal />;
}
