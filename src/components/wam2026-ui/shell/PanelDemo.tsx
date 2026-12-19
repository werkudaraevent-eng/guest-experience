"use client";

import Link from "next/link";
import { useState } from "react";
import { DAFTAR_KEADAAN, DAFTAR_PERAN } from "../data/keadaan";
import { DAFTAR_LAYAR } from "../layar/rute";
import { Ikon } from "../ui/Ikon";
import { useDemo } from "./Demo";
import s from "./shell.module.css";

/** Panel kecil pengalih peran dan keadaan hari. Bisa disembunyikan; bukan bagian desain. */
export function PanelDemo({ tanpaPeran }: { tanpaPeran?: boolean }) {
  const { peran, keadaan, setPeran, setKeadaan } = useDemo();
  const [buka, setBuka] = useState(false);
  return (
    <aside className={s.panel} aria-label="Pengalih demo">
      {buka ? (
        <div className={s.panelIsi} id="panel-demo">
          {tanpaPeran ? null : (
            <fieldset className={s.panelGrup}>
              <legend>Peran</legend>
              {DAFTAR_PERAN.map((p) => (
                <button key={p.id} type="button" aria-pressed={peran === p.id} onClick={() => setPeran(p.id)}>{p.label}</button>
              ))}
            </fieldset>
          )}
          <fieldset className={s.panelGrup}>
            <legend>Keadaan hari</legend>
            {DAFTAR_KEADAAN.map((k) => (
              <button key={k.id} type="button" aria-pressed={keadaan === k.id} onClick={() => setKeadaan(k.id)}>{k.label}</button>
            ))}
          </fieldset>
          <Link className={s.panelTautan} href={DAFTAR_LAYAR}>Daftar layar</Link>
        </div>
      ) : null}
      <button type="button" className={s.panelPemicu} aria-expanded={buka} aria-controls="panel-demo" onClick={() => setBuka((b) => !b)}>
        <Ikon nama={buka ? "x" : "sliders-horizontal"} ukuran={20} />
        <span>{buka ? "Tutup" : `Demo · ${DAFTAR_PERAN.find((p) => p.id === peran)?.label} · ${DAFTAR_KEADAAN.find((k) => k.id === keadaan)?.label}`}</span>
      </button>
    </aside>
  );
}
