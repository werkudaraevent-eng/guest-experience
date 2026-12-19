"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { cariKelompok, KARAOKE_KRITERIA, KARAOKE_LIVE, KARAOKE_PENILAIAN_PENONTON } from "../../../data";
import { app } from "../../rute";
import { gayaBersama as s, KakiKirim, KartuKriteria, KartuPenampilan, SheetCaraPenilaian, TopBarGame } from "./bersama";
import { rataRata, semuaTerisi, type NilaiKriteria } from "./penilaian";
import { JUDUL_KARAOKE, POLA, TEKS_PENILAIAN } from "./teks-lokal";

/*
 * Karaoke Battle, penilaian penonton 3 slider (desain 21).
 * 75080 P02a awal kosong, 75181 P02a terisi, 75283 P02c sheet Cara penilaian.
 * Kirim menyimpan nilai di sessionStorage (supaya Ubah penilaian membuka nilai terakhir) lalu pindah ke P03 Terkirim.
 */

export const KUNCI_NILAI_KARAOKE = "wam2026-ui-karaoke-nilai";
const ID = KARAOKE_KRITERIA.map((k) => k.id);
const KOSONG: NilaiKriteria = Object.fromEntries(ID.map((id) => [id, null]));

function PenilaianKaraoke({ awal, sheetAwal = false }: { awal: "kosong" | "terisi"; sheetAwal?: boolean }) {
  const router = useRouter();
  const [nilai, setNilai] = useState<NilaiKriteria>(() => (awal === "terisi" ? { ...KARAOKE_PENILAIAN_PENONTON.nilai } : KOSONG));
  const [sheet, setSheet] = useState(sheetAwal);
  const tutup = useCallback(() => setSheet(false), []);

  // Ubah penilaian: buka nilai yang terakhir dikirim, bila ada.
  useEffect(() => {
    if (awal !== "terisi") return;
    try {
      const simpan = JSON.parse(sessionStorage.getItem(KUNCI_NILAI_KARAOKE) ?? "null") as NilaiKriteria | null;
      // eslint-disable-next-line react-hooks/set-state-in-effect -- nilai terakhir dari sessionStorage baru terbaca sesudah mount (hidrasi), lalu tetap bisa diubah
      if (simpan && semuaTerisi(simpan, ID)) setNilai(simpan);
    } catch { /* pakai nilai desain */ }
  }, [awal]);

  const rata = rataRata(nilai, ID);
  const kirim = () => {
    try { sessionStorage.setItem(KUNCI_NILAI_KARAOKE, JSON.stringify(nilai)); } catch { /* abaikan */ }
    router.push(app(POLA.karaokeTerkirim));
  };

  return (
    <div className={s.layar}>
      <TopBarGame judul={JUDUL_KARAOKE} onInfo={() => setSheet(true)} />
      <div className={s.isi}>
        <KartuPenampilan chip={TEKS_PENILAIAN.chip} kelompok={KARAOKE_LIVE.kelompok} nama={`Kelompok ${cariKelompok(KARAOKE_LIVE.kelompok).nama}`} info={TEKS_PENILAIAN.info} />
        {KARAOKE_KRITERIA.map((k) => (
          <KartuKriteria key={k.id} kriteria={k} nilai={nilai[k.id]} onUbah={(n) => setNilai((v) => ({ ...v, [k.id]: n }))} />
        ))}
      </div>
      <KakiKirim rata={rata} label={rata === null ? TEKS_PENILAIAN.rataBelum : TEKS_PENILAIAN.rataAda} tombol={TEKS_PENILAIAN.kirim} aktif={rata !== null} onKirim={kirim} />
      <SheetCaraPenilaian terbuka={sheet} onTutup={tutup} />
    </div>
  );
}

/** 75080 P02a Penilaian 3 slider, awal kosong. */
export function PenilaianKaraokeKosong() {
  return <PenilaianKaraoke awal="kosong" />;
}

/** 75181 P02a Penilaian 3 slider, terisi (juga tujuan Ubah penilaian). */
export function PenilaianKaraokeTerisi() {
  return <PenilaianKaraoke awal="terisi" />;
}

/** 75283 P02c Sheet cara penilaian terbuka di atas P02a. */
export function PenilaianKaraokeCara() {
  return <PenilaianKaraoke awal="kosong" sheetAwal />;
}
