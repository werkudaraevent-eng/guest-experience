"use client";

import { cariOrang, KARAOKE_LAYAR, KARAOKE_LIVE, KARAOKE_PENILAIAN_PENONTON, KARAOKE_URUTAN } from "../../../data";
import { DaftarUrutan, gayaBersama as s, PenghitungSuara, PesanKunci, TopBarGame } from "./bersama";
import { barisUrutan } from "./penilaian";
import { JUDUL_KARAOKE, TEKS_TERKIRIM } from "./teks-lokal";

/* 75541 Karaoke P03b Vote ditutup: penilaian terkunci, suara masuk akhir 48 dari 50. */
export function VoteDitutupKaraoke() {
  const akhir = KARAOKE_URUTAN.find((u) => u.urutan === KARAOKE_LIVE.urutan) ?? KARAOKE_URUTAN[3];
  const kelompokmu = cariOrang(KARAOKE_PENILAIAN_PENONTON.idOrang).kelompok ?? "coban-rondo";
  const baris = barisUrutan(KARAOKE_URUTAN, { dinilaiKe: akhir.urutan, kelompokmu, suaraSekarang: akhir.suaraAkhir, ditutup: true });
  return (
    <div className={s.layar}>
      <TopBarGame judul={JUDUL_KARAOKE} />
      <div className={s.isi}>
        <PesanKunci>{KARAOKE_LAYAR.selesai.judul}</PesanKunci>
        <PenghitungSuara
          eyebrow={TEKS_TERKIRIM.suaraAkhir}
          masuk={akhir.suaraAkhir}
          dari={akhir.penonton}
          satuan={TEKS_TERKIRIM.satuanPenonton(akhir.penonton)}
          bod={TEKS_TERKIRIM.bod}
          catatan={KARAOKE_LAYAR.selesai.teks}
        />
        <DaftarUrutan baris={baris} />
      </div>
    </div>
  );
}
