"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { teks } from "../../../theme/Tema";
import { IkonTombol } from "../../../ui";
import { app } from "../../rute";
import type { PropsLayar } from "../../tipe";
import { cariMisi, fotoMisi, RUTE_BINGO } from "./logika";
import { LOKASI_KAMERA, TEKS } from "./teks-lokal";
import s from "./kamera.module.css";

/*
 * 76869 P05 Kamera layar penuh. Kamera tiruan: bidikan memakai foto dummy, tanpa akses kamera asli.
 * Tombol jepret pindah ke pratinjau (P06). Kilat dan Balik adalah saklar (Balik membalik bidikan).
 */
export function Kamera({ param }: PropsLayar) {
  const router = useRouter();
  const misi = cariMisi(param.misi ?? "") ?? cariMisi("street-food")!;
  const [kilat, setKilat] = useState(false);
  const [balik, setBalik] = useState(false);
  return (
    <div className={s.kamera}>
      <div className={s.atas}>
        <IkonTombol ikon="caret-left" label="Kembali" href={app(RUTE_BINGO.misi(misi.id))} />
        <h1 className={`${teks.title} ${s.judul}`}>{misi.judul} · {misi.poin} pt</h1>
      </div>
      <div className={s.area}>
        <div className={s.bidik}>
          <img className={s.foto} data-balik={balik || undefined} src={fotoMisi(misi.id)} alt="Bidikan kamera" width={358} height={560} fetchPriority="high" />
          {misi.deskripsi ? <p className={`${teks.bodyS} ${s.petunjuk}`}>{misi.deskripsi}</p> : null}
          <p className={`${teks.label} ${s.lokasi}`}><span className={s.titik} aria-hidden />{LOKASI_KAMERA}</p>
        </div>
      </div>
      <div className={s.rana}>
        <button type="button" className={`${teks.label} ${s.bulat}`} aria-pressed={kilat} onClick={() => setKilat((k) => !k)}>{TEKS.kilat}</button>
        <button type="button" className={s.jepret} aria-label="Ambil foto" onClick={() => router.push(app(RUTE_BINGO.pratinjau(misi.id)))}>
          <span aria-hidden />
        </button>
        <button type="button" className={`${teks.label} ${s.bulat}`} aria-pressed={balik} onClick={() => setBalik((b) => !b)}>{TEKS.balik}</button>
      </div>
    </div>
  );
}
