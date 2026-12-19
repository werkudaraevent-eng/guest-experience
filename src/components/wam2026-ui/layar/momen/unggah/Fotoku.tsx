"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { FOTOKU_STATUS, type StatusFotoku } from "../../../data";
import { Ikon } from "../../../ui";
import type { PropsLayar } from "../../tipe";
import { RUTE, app } from "../../rute";
import { KartuMozaik } from "../Mozaik";
import s from "./unggah.module.css";

/*
 * Fotoku, status foto (45235): banner menunggu sinyal, kisi 2 x 2 dengan status Antre, Gagal, Ditinjau, Disembunyikan.
 * Pilih masuk ke mode pilih (lencana cek scale 0,6 ke 1); ketuk Gagal mengirim ulang (status jadi Antre).
 * Revisi pemilik 19 Des: layar ini jadi Galeri, dibuka dari kepala Momen; satu-satunya pintu masuk Mozaik ada di sini.
 */

export function Fotoku(_: PropsLayar) {
  const router = useRouter();
  const [daftar, setDaftar] = useState(FOTOKU_STATUS);
  const [pilih, setPilih] = useState(false);
  const [terpilih, setTerpilih] = useState<string[]>([]);

  const kirimUlang = (foto: string) => setDaftar((d) => d.map((x) => (x.foto === foto ? { ...x, status: "Antre" as StatusFotoku } : x)));
  const ubahPilih = (foto: string) => setTerpilih((t) => (t.includes(foto) ? t.filter((x) => x !== foto) : [...t, foto]));

  return (
    <div className={s.terang} data-versi="14">
      <div className={s.bilah}>
        <button type="button" className={s.tombolBulat} aria-label="Kembali ke Momen" onClick={() => router.push(app(RUTE.momen))}>
          <Ikon nama="caret-left" />
        </button>
        <h1 className={`${s.judul26} ${s.bilahJudul}`}>Galeri</h1>
        <button type="button" className={s.tautanTeks} onClick={() => { setPilih((p) => !p); setTerpilih([]); }}>
          {pilih ? "Batal" : "Pilih"}
        </button>
      </div>

      <KartuMozaik />

      <h2 className={s.judulBagian}>Fotoku</h2>
      <div className={s.banner} role="status">
        <Ikon nama="info" />
        <span>Menunggu sinyal. Terkirim sendiri saat online.</span>
      </div>

      <ul className={s.grid} aria-label="Fotoku">
        {daftar.map((f, i) => {
          const ada = terpilih.includes(f.foto);
          return (
            <li key={f.foto}>
              <img src={f.foto} alt={`Fotoku ${i + 1}, ${f.status}`} width={175} height={175} />
              {pilih ? (
                <button type="button" className={s.fotoPilih} aria-pressed={ada} aria-label={`Pilih fotoku ${i + 1}`} onClick={() => ubahPilih(f.foto)}>
                  {ada ? <span className={s.cek} aria-hidden><Ikon nama="check" ukuran={16} /></span> : null}
                </button>
              ) : null}
              {f.status === "Gagal" && !pilih ? (
                <button type="button" className={`${s.statusFoto} ${s["status-Gagal"]}`} onClick={() => kirimUlang(f.foto)} aria-label="Gagal, ketuk untuk kirim ulang">
                  <Ikon nama="warning" />
                  Gagal
                </button>
              ) : (
                <span className={`${s.statusFoto} ${s[`status-${f.status}`]}`}>
                  {f.status === "Gagal" ? <Ikon nama="warning" /> : null}
                  {f.status}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
