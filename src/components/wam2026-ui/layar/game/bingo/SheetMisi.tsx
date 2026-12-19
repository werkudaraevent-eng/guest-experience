"use client";

import { useRouter } from "next/navigation";
import { useCallback } from "react";
import type { KotakBingo, MisiBingo } from "../../../data";
import { teks } from "../../../theme/Tema";
import { Ikon, Tombol } from "../../../ui";
import { app } from "../../rute";
import type { PropsLayar } from "../../tipe";
import { IkonPapan } from "./ikon-lokal";
import { cariMisi, garisYangDilengkapi, papanTahap, RUTE_BINGO } from "./logika";
import { PapanLatar } from "./PapanLatar";
import { SheetBingo } from "./SheetBingo";
import { SISA_FRAME, SYARAT_LOKAL, TEKS } from "./teks-lokal";
import s from "./layar-bingo.module.css";

/** Isi sheet misi yang belum dikerjakan (76647 P04): deskripsi, syarat, petunjuk garis, Ambil foto bukti. */
export function IsiMisi({ misi, papan, onAmbil, onTutup }: { misi: MisiBingo; papan: KotakBingo[]; onAmbil: () => void; onTutup: () => void }) {
  const syarat = SYARAT_LOKAL[misi.id] ?? misi.syarat ?? [];
  const garis = garisYangDilengkapi(papan, misi.id);
  return (
    <SheetBingo misi={misi} onTutup={onTutup} aksi={<Tombol penuh onClick={onAmbil}>{TEKS.ambilFoto}</Tombol>}>
      {misi.deskripsi ? <p className={teks.bodyM}>{misi.deskripsi}</p> : null}
      {syarat.length ? (
        <ul className={s.syarat} aria-label="Syarat">
          {syarat.map((x) => (
            <li key={x} className={teks.bodyS}><span className={s.cek}><Ikon nama="check" ukuran={16} /></span>{x}</li>
          ))}
        </ul>
      ) : null}
      {garis.length ? (
        <p className={`${teks.bodyS} ${s.petunjuk}`}>
          <IkonPapan />
          {TEKS.melengkapi(garis[0].nama, 300)}
        </p>
      ) : null}
    </SheetBingo>
  );
}

/** 76647 P04 Sheet misi, belum: papan 3 kotak sah di belakang, sheet misi terbuka. */
export function LayarMisi({ param }: PropsLayar) {
  const router = useRouter();
  const misi = cariMisi(param.misi ?? "");
  const papan = papanTahap("awal");
  const tutup = useCallback(() => router.push(app(RUTE_BINGO.papan)), [router]);
  return (
    <PapanLatar papan={papan} sisaAwal={SISA_FRAME.misi} tertutup={Boolean(misi)}>
      {misi ? <IsiMisi misi={misi} papan={papan} onTutup={tutup} onAmbil={() => router.push(app(RUTE_BINGO.kamera(misi.id)))} /> : null}
    </PapanLatar>
  );
}
