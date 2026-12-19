"use client";

import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { teks } from "../../../theme/Tema";
import { Ikon, Tombol } from "../../../ui";
import { app } from "../../rute";
import type { PropsLayar } from "../../tipe";
import { cariMisi, fotoMisi, papanTahap, RUTE_BINGO } from "./logika";
import { PapanLatar } from "./PapanLatar";
import { FotoBukti, SheetBingo } from "./SheetBingo";
import { SISA_FRAME, TANDAI_ANGGOTA, TANDAI_AWAL, TEKS } from "./teks-lokal";
import s from "./layar-bingo.module.css";

/*
 * 76892 P06 Pratinjau dan tandai anggota: foto hasil jepretan, Ambil ulang, chip anggota (ketuk untuk
 * tandai, tanda centang hijau), Kirim bukti pindah ke Memeriksa foto (P07).
 */
export function Pratinjau({ param }: PropsLayar) {
  const router = useRouter();
  const misi = cariMisi(param.misi ?? "") ?? cariMisi("street-food")!;
  const [ditandai, setDitandai] = useState<string[]>(TANDAI_AWAL);
  const tutup = useCallback(() => router.push(app(RUTE_BINGO.papan)), [router]);
  const ubah = (id: string) => setDitandai((d) => (d.includes(id) ? d.filter((x) => x !== id) : [...d, id]));
  return (
    <PapanLatar papan={papanTahap("awal")} sisaAwal={SISA_FRAME.pratinjau} tertutup>
      <SheetBingo
        misi={misi}
        onTutup={tutup}
        aksi={<Tombol penuh onClick={() => router.push(app(RUTE_BINGO.memeriksa(misi.id)))}>{TEKS.kirim}</Tombol>}
      >
        <FotoBukti src={fotoMisi(misi.id)} />
        <Tombol varian="secondary" penuh onClick={() => router.push(app(RUTE_BINGO.kamera(misi.id)))}>{TEKS.ambilUlang}</Tombol>
        <section className={s.anggota} aria-labelledby="bingo-anggota">
          <h3 id="bingo-anggota" className={teks.title}>{TEKS.anggotaJudul}</h3>
          <p className={`${teks.bodyS} ${s.redup}`}>{TEKS.anggotaPetunjuk}</p>
          <div className={s.chipAnggota}>
            {TANDAI_ANGGOTA.map((a) => {
              const pilih = ditandai.includes(a.id);
              return (
                <button key={a.id} type="button" className={s.chip} aria-pressed={pilih} onClick={() => ubah(a.id)}>
                  {pilih ? <Ikon nama="check" /> : null}
                  {a.label}
                </button>
              );
            })}
          </div>
        </section>
      </SheetBingo>
    </PapanLatar>
  );
}
