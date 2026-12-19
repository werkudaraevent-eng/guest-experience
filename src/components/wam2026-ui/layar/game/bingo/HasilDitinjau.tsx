"use client";

import { useRouter } from "next/navigation";
import { cariOrang } from "../../../data";
import { teks } from "../../../theme/Tema";
import { Ikon, Tombol } from "../../../ui";
import { app } from "../../rute";
import { cariKotak, cariMisi, fotoMisi, papanTahap, RUTE_BINGO } from "./logika";
import { LayarPapan } from "./Papan";
import { ChipHasil, FotoBukti, SheetBingo } from "./SheetBingo";
import { SISA_FRAME, TEKS } from "./teks-lokal";
import s from "./layar-bingo.module.css";

/*
 * 76701 P10 Hasil ditinjau: Candid Duo menunggu panitia (pemeriksa otomatis belum yakin).
 * Tarik kiriman membuka lagi sheet misi Candid Duo supaya bisa foto ulang.
 */
export function HasilDitinjau() {
  const router = useRouter();
  const papan = papanTahap("ditinjau");
  const misi = cariMisi("candid-duo")!;
  const kotak = cariKotak(papan, misi.id)!;
  const pengirim = kotak.dikirimOleh ? cariOrang(kotak.dikirimOleh).panggilan : "";
  return (
    <LayarPapan
      tahap="ditinjau"
      sisa={SISA_FRAME.ditinjau}
      sheetAwal={(tutup) => (
        <SheetBingo
          misi={misi}
          onTutup={tutup}
          aksi={<Tombol varian="secondary" penuh onClick={() => router.push(app(RUTE_BINGO.misi(misi.id)))}>{TEKS.tarik}</Tombol>}
        >
          <FotoBukti src={fotoMisi(misi.id)} />
          <div className={s.status}>
            <ChipHasil nada="peringatan" ikon={<Ikon nama="hourglass-medium" />}>{TEKS.menungguPanitia}</ChipHasil>
            <p className={`${teks.bodyS} ${s.redup}`}>Dikirim {pengirim} · {kotak.jamKirim}</p>
          </div>
          {kotak.catatan ? <p className={teks.bodyM}>{kotak.catatan}</p> : null}
          <p className={`${teks.bodyS} ${s.redup}`}>{TEKS.notifPanitia}</p>
        </SheetBingo>
      )}
    />
  );
}
