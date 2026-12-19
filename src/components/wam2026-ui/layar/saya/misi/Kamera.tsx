"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ATURAN_MAIN } from "../../../data";
import { teks } from "../../../theme/Tema";
import { Ikon, Sheet, Tombol } from "../../../ui";
import { RUTE, app } from "../../rute";
import type { PropsLayar } from "../../tipe";
import { BarisSyarat, gabung } from "./bersama";
import { FOTO_KV, PISAH, cariMisi, modeTandai } from "./data-lokal";
import s from "./misi.module.css";

const KUNCI_SHEET = "wam2026-ui:misi-kenyamanan";
const IKON_KENYAMANAN = ["check-circle", "user-focus", "warning", "tag"] as const;

/**
 * Kamera tiruan [24504]: tanpa akses kamera sungguhan, bidik memakai foto KV dari desain. Rana membuka Tandai anggota
 * (langkah 2) atau langsung Periksa bila misi tanpa tag kelompok. Sheet Soal foto dan kenyamanan [34578] tampil
 * sekali per sesi saat kamera pertama dibuka, atau selalu dengan `kenyamanan`.
 */
export function Kamera({ param, idMisi, kenyamanan }: PropsLayar & { idMisi?: string; kenyamanan?: boolean }) {
  const router = useRouter();
  const id = idMisi ?? param.id;
  const misi = cariMisi(id);
  const [sheet, setSheet] = useState(Boolean(kenyamanan));
  useEffect(() => {
    if (kenyamanan) return;
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- penanda sheet di sessionStorage baru terbaca sesudah mount (hidrasi)
      if (!sessionStorage.getItem(KUNCI_SHEET)) setSheet(true);
    } catch {
      /* sessionStorage tidak tersedia: sheet tidak ditampilkan */
    }
  }, [kenyamanan]);
  const tutupSheet = () => {
    setSheet(false);
    try { sessionStorage.setItem(KUNCI_SHEET, "1"); } catch { /* abaikan */ }
  };
  if (!misi) return null;
  const lanjut = modeTandai(misi) ? `${RUTE.detailMisi(id)}/tandai` : `${RUTE.detailMisi(id)}/periksa`;
  const butir = ATURAN_MAIN.bagian[1].butir;

  return (
    <div className={s.kamera}>
      <div className={s.kameraAtas}>
        <Link href={app(RUTE.detailMisi(id))} aria-label="Tutup kamera" className={s.tutupKamera}><Ikon nama="x" /></Link>
        <h1 className={gabung(teks.title, s.kameraJudul)}>{misi.judul}</h1>
        <span className={gabung(teks.heading3, s.kameraPoin)}>+{misi.poin}</span>
      </div>
      <div className={s.bidik}>
        <img src={FOTO_KV} alt="Pratinjau kamera" width={390} height={440} />
      </div>
      <div className={s.kameraStatus}>
        <span className={gabung(teks.label, s.chipLokasi)}>Lokasi aktif</span>
        <span className={teks.bodyS}>{`Kamera langsung${PISAH}tanpa galeri`}</span>
      </div>
      <div className={s.rana}>
        <button type="button" className={s.ranaTombol} aria-label="Ambil foto" onClick={() => router.push(app(lanjut))}><span /></button>
        <span className={teks.label} aria-hidden>Ambil foto</span>
      </div>
      <Sheet terbuka={sheet} onTutup={tutupSheet} varian="konfirmasi" judul="Soal foto dan kenyamanan" aksi={<Tombol penuh onClick={tutupSheet}>Oke, siap</Tombol>}>
        <ul className={s.daftarSyarat}>
          {butir.map((b, i) => <BarisSyarat key={b.judul} ikon={IKON_KENYAMANAN[i]} judul={b.judul} isi={b.isi} />)}
        </ul>
      </Sheet>
    </div>
  );
}
