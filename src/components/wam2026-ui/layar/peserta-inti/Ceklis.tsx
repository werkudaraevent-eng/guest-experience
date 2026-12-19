"use client";

import { forwardRef, useState } from "react";
import type { ButirCeklis } from "../../data/types";
import { teks } from "../../theme/Tema";
import { Ikon, Tombol } from "../../ui";
import s from "./ceklis.module.css";

/*
 * Blok ceklis di sheet Detail sesi. Sumber: halaman desain 10 (10385 persiapan 2 dari 5,
 * 10569 semua tercentang, 10716 offline) dan 09 (10100 Detail sesi dengan ceklis).
 * Centang hanya state lokal, tidak disimpan.
 */

export const TEKS_CEKLIS = {
  info: "Pengingat dari panitia, tidak wajib dicentang.",
  setujuSemua: "Setuju semua",
  semuaSiap: "Semua siap",
} as const;

export const CeklisBlok = forwardRef<HTMLElement, { butir: ButirCeklis[]; semuaAwal?: boolean }>(function CeklisBlok({ butir, semuaAwal }, ref) {
  const [centang, setCentang] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(butir.map((b) => [b.id, semuaAwal ? true : b.tercentang])),
  );
  const jumlah = butir.filter((b) => centang[b.id]).length;
  const semua = jumlah === butir.length;
  const ubah = (id: string) => setCentang((c) => ({ ...c, [id]: !c[id] }));
  const setujuSemua = () => setCentang(Object.fromEntries(butir.map((b) => [b.id, true])));

  return (
    <section ref={ref} className={s.blok} aria-label="Ceklis" tabIndex={-1}>
      <div className={s.kepala}>
        <p className={`${teks.kicker} ${s.kicker}`} aria-live="polite">{`CEKLIS · ${jumlah} DARI ${butir.length}`}</p>
        {semua ? (
          <span className={`${teks.titleS} ${s.siap}`}>{TEKS_CEKLIS.semuaSiap}</span>
        ) : (
          <Tombol varian="quiet" onClick={setujuSemua}>{TEKS_CEKLIS.setujuSemua}</Tombol>
        )}
      </div>
      <div className={s.jalur} aria-hidden><span style={{ width: `${butir.length ? (jumlah / butir.length) * 100 : 0}%` }} /></div>
      <ul className={s.daftar}>
        {butir.map((b) => (
          <li key={b.id}>
            <button type="button" role="checkbox" aria-checked={!!centang[b.id]} className={s.butir} onClick={() => ubah(b.id)}>
              <span className={s.lingkar} data-centang={centang[b.id] || undefined} aria-hidden>
                {centang[b.id] ? <Ikon nama="check" ukuran={16} /> : null}
              </span>
              <span className={`${teks.bodyM} ${s.teks}`} data-centang={centang[b.id] || undefined}>{b.teks}</span>
            </button>
          </li>
        ))}
      </ul>
      <p className={s.info}>
        <Ikon nama="info" ukuran={16} />
        <span className={teks.bodyS}>{TEKS_CEKLIS.info}</span>
      </p>
    </section>
  );
});
