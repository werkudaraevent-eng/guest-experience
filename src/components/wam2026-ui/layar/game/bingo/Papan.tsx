"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useToast } from "../../../ui";
import { app } from "../../rute";
import { IsiHasilSah } from "./HasilSah";
import { cariKotak, cariMisi, papanTahap, ruteKetuk, RUTE_BINGO, type IdTahap } from "./logika";
import { PapanLatar } from "./PapanLatar";
import { IsiMisi } from "./SheetMisi";
import { SISA_FRAME, TEKS } from "./teks-lokal";

/*
 * Papan Kelompok Paralayang yang bisa diketuk: 76357 P03 (3 kotak sah), 77070 P12 (garis dan keadaan),
 * 114471 P13 (Candid Duo sah, toast). Dipakai juga oleh P09, P10, P11: sheet hasil terbuka di atas papan
 * tahap itu, dan Tutup atau Kembali ke papan memperlihatkan papannya. Ketuk kotak: ruteKetuk di logika.ts.
 */

type Lapis = { jenis: "misi" | "sah"; misi: string } | { jenis: "awal" } | null;

export function LayarPapan({
  tahap,
  sisa,
  toast,
  sheetAwal,
}: {
  tahap: IdTahap;
  sisa: string;
  toast?: string;
  /** Sheet yang terbuka saat layar dibuka (P09, P10, P11). */
  sheetAwal?: (tutup: () => void) => ReactNode;
}) {
  const router = useRouter();
  const tampilToast = useToast();
  const papan = papanTahap(tahap);
  const [lapis, setLapis] = useState<Lapis>(sheetAwal ? { jenis: "awal" } : null);
  const sudah = useRef(false);

  useEffect(() => {
    if (toast && !sudah.current) {
      sudah.current = true;
      tampilToast(toast, "sukses");
    }
  }, [toast, tampilToast]);

  const ketuk = (id: string) => {
    const kotak = cariKotak(papan, id);
    if (!kotak) return;
    const rute = ruteKetuk(tahap, kotak);
    if (rute) router.push(app(rute));
    else if (kotak.status === "sah") setLapis({ jenis: "sah", misi: id });
    else if (kotak.status === "belum") setLapis({ jenis: "misi", misi: id });
  };
  const tutup = useCallback(() => setLapis(null), []);
  const misi = lapis && lapis.jenis !== "awal" ? cariMisi(lapis.misi) : undefined;
  const terbuka = lapis?.jenis === "awal" || Boolean(misi);

  return (
    <PapanLatar papan={papan} sisaAwal={sisa} onKotak={ketuk} tertutup={terbuka}>
      {lapis?.jenis === "awal" && sheetAwal ? sheetAwal(tutup) : null}
      {misi && lapis?.jenis === "misi" ? <IsiMisi misi={misi} papan={papan} onTutup={tutup} onAmbil={() => router.push(app(RUTE_BINGO.kamera(misi.id)))} /> : null}
      {misi && lapis?.jenis === "sah" ? <IsiHasilSah misi={misi} papan={papan} onTutup={tutup} /> : null}
    </PapanLatar>
  );
}

/** 76357 P03 Papan, 3 kotak sah. */
export function PapanAwal() {
  return <LayarPapan tahap="awal" sisa={SISA_FRAME.papanAwal} />;
}

/** 77070 P12 Papan, garis dan keadaan: Baris 1 bergaris, Candid Duo Ditinjau, Speed & Gravity Ulangi. */
export function PapanGaris() {
  return <LayarPapan tahap="garis" sisa={SISA_FRAME.papanGaris} />;
}

/** 114471 P13 Papan, Candid Duo sah sesudah ditinjau panitia, toast Sah. */
export function PapanCandidSah() {
  return <LayarPapan tahap="candid-sah" sisa={SISA_FRAME.papanCandidSah} toast={TEKS.toastSah("Candid Duo", 75)} />;
}
