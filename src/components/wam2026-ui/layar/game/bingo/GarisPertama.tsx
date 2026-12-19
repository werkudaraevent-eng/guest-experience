"use client";

import { BINGO_GARIS_PERTAMA, BINGO_MISI } from "../../../data";
import { teks } from "../../../theme/Tema";
import { Tombol } from "../../../ui";
import { cariMisi, kotakGaris, papanTahap, poinTim } from "./logika";
import { LayarPapan } from "./Papan";
import { KartuPoin, SheetBingo } from "./SheetBingo";
import { SISA_FRAME, TEKS } from "./teks-lokal";
import s from "./layar-bingo.module.css";

/*
 * 76983 P09 Garis Bingo pertama: Street Food sah melengkapi Baris 1. Papan mini 4 x 4 menandai garisnya,
 * kartu poin: kotak +75, bonus garis lurus +300, poin tim sekarang 750. Kembali ke papan menutup sheet.
 */
export function GarisPertama() {
  const papan = papanTahap("garis-baru");
  const garis = kotakGaris(papan);
  const misi = cariMisi("street-food")!;
  const g = BINGO_GARIS_PERTAMA;
  return (
    <LayarPapan
      tahap="garis-baru"
      sisa={SISA_FRAME.garisPertama}
      sheetAwal={(tutup) => (
        <SheetBingo misi={misi} onTutup={tutup} aksi={<Tombol penuh onClick={tutup}>{TEKS.kembaliPapan}</Tombol>}>
          <div className={s.papanMini} role="img" aria-label="Papan 4 x 4, Baris 1 jadi garis">
            {BINGO_MISI.map((m) => <span key={m.id} data-garis={garis.has(m.id) || undefined} />)}
          </div>
          <div className={s.judulGaris}>
            <h3 className={teks.heading1}>{g.judul}</h3>
            <p className={`${teks.bodyM} ${s.redup}`}>{g.teks}</p>
          </div>
          <KartuPoin
            didapat={g.didapat}
            rincian={[[`Kotak ${misi.judul}`, g.kotak], [TEKS.bonusGaris, g.bonusGaris]]}
            sekarang={poinTim(papan)}
          />
        </SheetBingo>
      )}
    />
  );
}
