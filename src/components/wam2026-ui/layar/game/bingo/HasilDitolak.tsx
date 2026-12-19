"use client";

import { useRouter } from "next/navigation";
import { teks } from "../../../theme/Tema";
import { Ikon, Tombol, useToast } from "../../../ui";
import { app } from "../../rute";
import { cariKotak, cariMisi, fotoMisi, papanTahap, RUTE_BINGO } from "./logika";
import { LayarPapan } from "./Papan";
import { FotoBukti, SheetBingo } from "./SheetBingo";
import { SISA_FRAME, TEKS } from "./teks-lokal";
import s from "./layar-bingo.module.css";

/*
 * 76756 P11 Hasil ditolak: Speed & Gravity, alasan tolak dan sisa kesempatan kirim ulang.
 * Foto ulang membuka kamera; Minta cek panitia memberi toast lalu menutup sheet.
 */
export function HasilDitolak() {
  const router = useRouter();
  const toast = useToast();
  const papan = papanTahap("garis");
  const misi = cariMisi("speed-gravity")!;
  const kotak = cariKotak(papan, misi.id)!;
  return (
    <LayarPapan
      tahap="garis"
      sisa={SISA_FRAME.ditolak}
      sheetAwal={(tutup) => (
        <SheetBingo
          misi={misi}
          onTutup={tutup}
          aksi={
            <>
              <Tombol penuh onClick={() => router.push(app(RUTE_BINGO.kamera(misi.id)))}>{TEKS.fotoUlang}</Tombol>
              <Tombol varian="secondary" penuh onClick={() => { toast(TEKS.mintaCekTerkirim, "sukses"); tutup(); }}>{TEKS.mintaCek}</Tombol>
            </>
          }
        >
          <FotoBukti src={fotoMisi(misi.id)} />
          {kotak.alasanTolak ? (
            <p className={`${teks.bodyS} ${s.alasan}`}>
              <span><Ikon nama="warning-circle" ukuran={20} /></span>
              <span>{kotak.alasanTolak}</span>
            </p>
          ) : null}
          {kotak.kirimUlang ? <p className={`${teks.bodyS} ${s.redup}`}>{TEKS.kesempatan(kotak.kirimUlang)}</p> : null}
        </SheetBingo>
      )}
    />
  );
}
