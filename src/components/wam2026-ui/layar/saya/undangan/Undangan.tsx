"use client";

import { useState } from "react";
import { cariOrang } from "../../../data/orang";
import { RANI_ID } from "../../../data/rani";
import { UNDANGAN_AWARD as U } from "../../../data/saya";
import { teks } from "../../../theme/Tema";
import { IkonTombol, Tombol, useToast } from "../../../ui";
import type { PropsLayar } from "../../tipe";
import { RUTE, app } from "../../rute";
import s from "./undangan.module.css";

/*
 * Undangan Award Night (halaman 06): [1905] amplop tersegel, [1917] kartu terbuka.
 * Dibuka dari notifikasi undangan. Tidak memuat hasil atau peringkat apa pun.
 * Latar 1905 di desain memakai foto KV berisi orang; di sini latar brand-dark dengan scrim, tanpa foto.
 * Tombol tutup di kiri atas tidak ada di desain: jalan kembali ke Notifikasi karena layar ini tanpa tab bar.
 */

export const RUTE_UNDANGAN = `${RUTE.saya}/undangan`;

function Tutup({ terang }: { terang?: boolean }) {
  return (
    <div className={terang ? `${s.tutup} ${s.tutupTerang}` : s.tutup}>
      <IkonTombol ikon="x" label="Tutup undangan" href={app(RUTE.notifikasi)} />
    </div>
  );
}

function Amplop({ onBuka }: { onBuka: () => void }) {
  const nama = cariOrang(RANI_ID).nama;
  return (
    <div className={s.amplopLayar}>
      <Tutup terang />
      <p className={`${teks.kicker} ${s.kicker}`}>{U.kicker}</p>
      <h1 className={s.judulBlok}>
        <span className={s.judulGaris}>{U.judulGaris}</span>
        <span className={s.judulPadat}>{U.judul}</span>
      </h1>
      <div className={s.amplop} aria-hidden>
        <span className={s.lipat} />
        <span className={s.tutupAmplop} />
      </div>
      <button type="button" className={s.segel} onClick={onBuka} aria-label={`${U.petunjuk}, undangan Award Night`}>
        <span className={s.cincin} aria-hidden />
        <span className={s.huruf} aria-hidden>{U.hurufSegel}</span>
      </button>
      <p className={s.petunjuk}>{U.petunjuk}</p>
      <p className={s.untukBaris}>{`${U.untuk} ${nama}  ·  ${U.tanggal}`}</p>
    </div>
  );
}

function Kartu() {
  const toast = useToast();
  const [hadir, setHadir] = useState(false);
  const nama = cariOrang(RANI_ID).nama;
  return (
    <div className={s.kartuLayar}>
      <Tutup />
      <section className={s.kartu} aria-label={`Undangan ${U.acara} untuk ${nama}`}>
        <span className={s.segelKecil} aria-hidden />
        <p className={s.untuk}>{U.untuk}</p>
        <h1 className={s.nama}>{nama}</h1>
        <p className={s.acara}>{U.acara}</p>
        <p className={s.rincian}>{U.rincian}</p>
        <span className={s.garisFoil} aria-hidden />
        <p className={s.pesan}>{U.pesan}</p>
      </section>
      <Tombol
        penuh
        className={s.tombol}
        disabled={hadir}
        onClick={() => { setHadir(true); toast(U.toast); }}
      >
        {hadir ? U.terkonfirmasi : U.konfirmasi}
      </Tombol>
    </div>
  );
}

/** `saya/undangan`: amplop tersegel (1905), ketuk segel membuka kartu (1917). `terbuka` langsung ke kartu. */
export function Undangan({ terbuka = false }: Partial<PropsLayar> & { terbuka?: boolean }) {
  const [buka, setBuka] = useState(terbuka);
  return buka ? <Kartu /> : <Amplop onBuka={() => setBuka(true)} />;
}

export const UndanganTerbuka = (_: PropsLayar) => <Undangan terbuka />;
