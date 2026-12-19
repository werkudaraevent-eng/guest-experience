"use client";

import { useState } from "react";
import { teks } from "../../../theme/Tema";
import { Chip, TabSegmen } from "../../../ui";
import { DaftarLangkah, SheetLokal } from "./SheetLokal";
import { PERAMBAN, SHEET_PASANG, type IdPerangkat } from "./teks";
import s from "./pengaturan.module.css";

/**
 * Sheet Pasang WAM ke layar utama: tab perangkat, chip peramban, langkah bernomor.
 * [41358] iPhone (Safari), [41545] Android (Chrome); peramban lain dari sheet yang sama di frame Mulai.
 */
export function SheetPasang({ terbuka, onTutup, perangkatAwal = "iphone" }: { terbuka: boolean; onTutup: () => void; perangkatAwal?: IdPerangkat }) {
  const [perangkat, setPerangkat] = useState<IdPerangkat>(perangkatAwal);
  const [pilihan, setPilihan] = useState<Record<IdPerangkat, string>>({ iphone: "safari", android: "chrome", laptop: "chrome" });
  const daftar = PERAMBAN[perangkat];
  const peramban = daftar.find((p) => p.id === pilihan[perangkat]) ?? daftar[0];

  return (
    <SheetLokal terbuka={terbuka} onTutup={onTutup} judul={SHEET_PASANG.judul}>
      <TabSegmen label="Perangkat" pilihan={SHEET_PASANG.perangkat} nilai={perangkat} onPilih={setPerangkat} />
      <div className={s.peramban} role="group" aria-label="Peramban">
        {daftar.map((p) => (
          <Chip key={p.id} nada="netral" terpilih={p.id === peramban.id} onClick={() => setPilihan((v) => ({ ...v, [perangkat]: p.id }))}>
            {p.label}
          </Chip>
        ))}
      </div>
      <h3 className={s.subjudul}>{SHEET_PASANG.subjudul(peramban.nama)}</h3>
      <DaftarLangkah langkah={peramban.langkah} />
      <p className={`${teks.bodyS} ${s.info}`}>{SHEET_PASANG.penutup}</p>
    </SheetLokal>
  );
}
