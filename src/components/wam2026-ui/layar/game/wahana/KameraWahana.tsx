"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { cariOrang } from "../../../data/orang";
import { WAHANA_TEKS_SHEET } from "../../../data/game-wahana";
import { teks } from "../../../theme/Tema";
import { Ikon } from "../../../ui";
import { app } from "../../rute";
import type { PropsLayar } from "../../tipe";
import { FOTO_BUKTI } from "./DaftarWahana";
import { cariWahana } from "./logika";
import { RUTE_WAHANA } from "./rute-wahana";
import { TEKS } from "./teks-lokal";
import { bacaWahana } from "./toko";
import s from "./kamera-wahana.module.css";

/**
 * P05a Kamera bukti (78307) dan P05b Kamera untuk teman (117353). Kamera tiruan: bidikan memakai foto
 * contoh desain, tombol rana langsung lanjut ke pratinjau (P06) di daftar wahana.
 */
export function KameraWahana({ wahana, teman }: { wahana: string; teman?: string }) {
  const router = useRouter();
  const [zoom, setZoom] = useState<1 | 2>(1);
  const w = cariWahana(wahana);
  const judul = teman ? TEKS.untuk(w.nama, cariOrang(teman).panggilan) : w.nama;
  return (
    <div className={s.layar}>
      <div className={s.atas}>
        <button type="button" className={s.kembali} aria-label="Kembali ke daftar wahana" onClick={() => router.push(app(RUTE_WAHANA.daftar))}>
          <Ikon nama="caret-left" />
        </button>
        <h1 className={`${teks.title} ${s.judul}`}>{judul}</h1>
      </div>
      <div className={s.pesan} role="note">
        <Ikon nama="warning-circle" className={s.pesanIkon} />
        <p className={teks.bodyS}>{WAHANA_TEKS_SHEET.kamera}</p>
      </div>
      <div className={s.bidik}>
        <img src={FOTO_BUKTI} alt="Bidikan kamera" width={358} height={496} data-zoom={zoom} />
        <div className={s.zoom} role="group" aria-label="Perbesaran">
          {([1, 2] as const).map((z) => (
            <button key={z} type="button" className={`${teks.titleS} ${s.zoomItem}`} aria-pressed={zoom === z} onClick={() => setZoom(z)}>
              {z}x
            </button>
          ))}
        </div>
        <span className={`${teks.label} ${s.lokasi}`}>
          <span className={s.titik} aria-hidden />
          {TEKS.diArea}
        </span>
      </div>
      <div className={s.baris}>
        <button type="button" className={s.rana} aria-label="Ambil foto" onClick={() => router.push(app(RUTE_WAHANA.bukti(wahana)))}>
          <span aria-hidden />
        </button>
      </div>
    </div>
  );
}

function idSah(id: string | undefined): string {
  return id && bacaWahana().urutan.includes(id) ? id : "flying-tornado";
}

export function KameraBuktiLayar({ param }: PropsLayar) {
  return <KameraWahana wahana={idSah(param.wahana)} />;
}

export function KameraTemanLayar({ param }: PropsLayar) {
  const wahana = param.wahana && bacaWahana().urutan.includes(param.wahana) ? param.wahana : WAHANA_TEKS_SHEET.fotokanTeman.wahana;
  const teman = param.teman && bacaWahana().slot[wahana]?.memegang === param.teman ? param.teman : WAHANA_TEKS_SHEET.fotokanTeman.teman;
  return <KameraWahana wahana={wahana} teman={teman} />;
}
