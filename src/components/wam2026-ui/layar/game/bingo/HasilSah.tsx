"use client";

import { useRouter } from "next/navigation";
import { useCallback } from "react";
import type { KotakBingo, MisiBingo } from "../../../data";
import { teks } from "../../../theme/Tema";
import { Ikon, Tombol } from "../../../ui";
import { app } from "../../rute";
import type { PropsLayar } from "../../tipe";
import { cariKotak, cariMisi, fotoMisi, papanTahap, poinTim, RUTE_BINGO, teksDisetujui, ubahStatus } from "./logika";
import { PapanLatar } from "./PapanLatar";
import { ChipHasil, FotoBukti, KartuPoin, SheetBingo } from "./SheetBingo";
import { SISA_FRAME, TEKS } from "./teks-lokal";
import s from "./layar-bingo.module.css";

/** Isi sheet hasil Sah (76815 P08): foto bukti, chip Sah + jam, kartu poin, Kembali ke papan. */
export function IsiHasilSah({ misi, papan, onTutup }: { misi: MisiBingo; papan: KotakBingo[]; onTutup: () => void }) {
  const kotak = cariKotak(papan, misi.id);
  return (
    <SheetBingo misi={misi} onTutup={onTutup} aksi={<Tombol penuh onClick={onTutup}>{TEKS.kembaliPapan}</Tombol>}>
      <FotoBukti src={fotoMisi(misi.id)} />
      <div className={s.status}>
        <ChipHasil nada="sukses" ikon={<Ikon nama="check-circle" />}>Sah</ChipHasil>
        <p className={`${teks.bodyS} ${s.redup}`}>{teksDisetujui(kotak)}</p>
      </div>
      <KartuPoin didapat={misi.poin} rincian={[[`Kotak ${misi.judul}`, misi.poin]]} sekarang={poinTim(papan)} />
    </SheetBingo>
  );
}

/**
 * 76815 P08 Hasil sah (contoh Sharpshooter). Misi lain yang dikirim lewat kamera juga berakhir di sini
 * sebagai Sah otomatis; kotaknya ditandai sah di papan latar.
 */
export function LayarHasilSah({ param }: PropsLayar) {
  const router = useRouter();
  const misi = cariMisi(param.misi ?? "");
  const papan = misi ? ubahStatus(papanTahap("awal"), misi.id, "sah") : papanTahap("awal");
  const tutup = useCallback(() => router.push(app(RUTE_BINGO.papan)), [router]);
  return (
    <PapanLatar papan={papan} sisaAwal={SISA_FRAME.hasilSah} tertutup={Boolean(misi)}>
      {misi ? <IsiHasilSah misi={misi} papan={papan} onTutup={tutup} /> : null}
    </PapanLatar>
  );
}
