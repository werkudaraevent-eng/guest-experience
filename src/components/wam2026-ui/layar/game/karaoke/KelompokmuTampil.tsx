"use client";

import { cariKelompok, KARAOKE_LIVE } from "../../../data";
import { teks } from "../../../theme/Tema";
import { LencanaKelompok } from "../../../ui";
import { ChipGame, gabung, gayaBersama as s, IkonLingkar, PenghitungSuara, TopBarGame } from "./bersama";
import { JUDUL_KARAOKE, TEKS_KELOMPOKMU, TEKS_TERKIRIM } from "./teks-lokal";

/*
 * 75352 Karaoke P02b Kelompokmu sedang tampil (penonton anggota Paralayang, mis. Rani).
 * Tidak ada slider: anggota kelompok yang tampil tidak menilai. Penghitung suara masuk tetap tampil.
 */
export function KelompokmuTampil() {
  const k = cariKelompok(KARAOKE_LIVE.kelompok);
  return (
    <div className={s.layar}>
      <TopBarGame judul={JUDUL_KARAOKE} />
      <div className={s.isi}>
        <section className={s.kartu} aria-label={TEKS_KELOMPOKMU.judul}>
          <IkonLingkar nama="users-three" ukuran={48} />
          <h2 className={teks.heading2}>{TEKS_KELOMPOKMU.judul}</h2>
          <p className={gabung(teks.bodyS, s.redup)}>{TEKS_KELOMPOKMU.isi}</p>
          <ChipGame nada="kremRedup" ikon="lock-simple">{TEKS_KELOMPOKMU.chip}</ChipGame>
        </section>
        <div className={s.tim}>
          <LencanaKelompok kelompok={k} />
          <div>
            <p className={teks.title}>Kelompok {k.nama}</p>
            <p className={gabung(teks.bodyS, s.redup)}>{TEKS_KELOMPOKMU.info}</p>
          </div>
        </div>
        <PenghitungSuara
          eyebrow={TEKS_TERKIRIM.suaraMasuk}
          masuk={KARAOKE_LIVE.suara}
          dari={KARAOKE_LIVE.penonton}
          satuan={TEKS_TERKIRIM.satuanPenonton(KARAOKE_LIVE.penonton)}
          bod={TEKS_TERKIRIM.bod}
          catatan={TEKS_KELOMPOKMU.catatan}
        />
      </div>
    </div>
  );
}
