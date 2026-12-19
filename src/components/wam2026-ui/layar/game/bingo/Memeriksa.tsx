"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { teks } from "../../../theme/Tema";
import { Tombol } from "../../../ui";
import { app } from "../../rute";
import type { PropsLayar } from "../../tipe";
import { cariMisi, fotoMisi, papanTahap, ruteHasil, ruteKetuk, RUTE_BINGO, ubahStatus, cariKotak } from "./logika";
import { PapanLatar } from "./PapanLatar";
import { FotoBukti, SheetBingo } from "./SheetBingo";
import { LAMA_PERIKSA_MS, SISA_FRAME, TEKS } from "./teks-lokal";
import s from "./layar-bingo.module.css";

/*
 * 76948 P07 Memeriksa foto: kotak terkunci (Diperiksa), pita pindai di atas foto. Pemeriksa otomatis tiruan
 * selesai sesudah LAMA_PERIKSA_MS lalu pindah ke hasil sesuai contoh desain (ruteHasil di logika.ts).
 * Lanjut lihat papan menutup sheet; hasil tetap muncul saat pemeriksaan selesai.
 */
export function Memeriksa({ param }: PropsLayar) {
  const router = useRouter();
  const misi = cariMisi(param.misi ?? "") ?? cariMisi("street-food")!;
  const papan = ubahStatus(papanTahap("awal"), misi.id, "diperiksa");
  const [buka, setBuka] = useState(true);

  useEffect(() => {
    const id = window.setTimeout(() => router.push(app(ruteHasil(misi.id))), LAMA_PERIKSA_MS);
    return () => window.clearTimeout(id);
  }, [router, misi.id]);

  const tutup = useCallback(() => setBuka(false), []);
  const ketuk = (id: string) => {
    if (id === misi.id) return setBuka(true);
    const kotak = cariKotak(papan, id);
    const rute = kotak ? ruteKetuk("awal", kotak) : null;
    if (rute) router.push(app(rute));
  };

  return (
    <PapanLatar papan={papan} sisaAwal={SISA_FRAME.memeriksa} onKotak={ketuk} tertutup={buka} kembaliKe={app(RUTE_BINGO.pembuka)}>
      {buka ? (
        <SheetBingo misi={misi} onTutup={tutup} aksi={<Tombol varian="secondary" penuh onClick={tutup}>{TEKS.lanjutPapan}</Tombol>}>
          <FotoBukti src={fotoMisi(misi.id)}>
            <span className={s.pita} aria-hidden />
            <span className={s.garisPindai} aria-hidden />
          </FotoBukti>
          <div className={s.teksPeriksa} role="status">
            <p className={teks.title}>{TEKS.memeriksaJudul}</p>
            <p className={`${teks.bodyS} ${s.redup}`}>{TEKS.memeriksaIsi}</p>
          </div>
        </SheetBingo>
      ) : null}
    </PapanLatar>
  );
}
