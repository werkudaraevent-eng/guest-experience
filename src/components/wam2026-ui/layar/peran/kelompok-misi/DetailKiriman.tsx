"use client";

import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { ALASAN_TOLAK, ANTREAN_PERSETUJUAN, CONTOH_CATATAN_TOLAK, DETAIL_KIRIMAN_CONTOH, MISI_KELOMPOK, STATUS_MISI_PER_KELOMPOK } from "../../../data/misi";
import { KELOMPOK, cariOrang } from "../../../data/orang";
import type { IdKelompok } from "../../../data/types";
import { teks } from "../../../theme/Tema";
import { Chip, LencanaKelompok, Tombol, TopBar } from "../../../ui";
import type { PropsLayar } from "../../tipe";
import { app } from "../../rute";
import { RP } from "../bersama/rute-peran";
import { SheetTutup } from "./bersama";
import { FOTO_KIRIMAN } from "./data-lokal";
import { selesaikanKiriman, tampilToast, useToko } from "./toko";
import s from "./km.module.css";

/* Panitia · Detail kiriman (24016) dan Tolak kiriman (24073), halaman 19. */

export function DetailKiriman({ param, awal }: PropsLayar & { awal?: "tolak" }) {
  const router = useRouter();
  const toko = useToko();
  const kiriman =
    ANTREAN_PERSETUJUAN.find((a) => a.kelompok === param.kelompok && a.misi === param.misi) ?? ANTREAN_PERSETUJUAN[0];
  const misi = MISI_KELOMPOK.find((m) => m.id === kiriman.misi)!;
  const k = KELOMPOK.find((x) => x.id === kiriman.kelompok)!;
  const namaK = toko.nama[k.id as IdKelompok];
  const pengirim = cariOrang(kiriman.dikirimOleh).panggilan;
  const percobaan = STATUS_MISI_PER_KELOMPOK[k.id]?.find((x) => x.misi === misi.id)?.percobaan ?? 1;
  const menunggu = toko.antrean.some((a) => a.kelompok === kiriman.kelompok && a.misi === kiriman.misi);

  const [tolak, setTolak] = useState(awal === "tolak");
  const [alasan, setAlasan] = useState(ALASAN_TOLAK[0]);
  const [catatan, setCatatan] = useState("");

  const setuju = () => {
    const batal = selesaikanKiriman(kiriman);
    tampilToast(`Disetujui. +${misi.poin} poin untuk ${namaK}.`, batal);
    router.push(app(RP.misi));
  };
  const kirimTolak = () => {
    const batal = selesaikanKiriman(kiriman);
    tampilToast(`Ditolak. ${namaK} bisa kirim ulang.`, batal);
    setTolak(false);
    router.push(app(RP.misi));
  };

  const baris: [string, ReactNode][] = [
    ["Kelompok", <><LencanaKelompok kelompok={{ ...k, nama: namaK }} ukuran={28} />{namaK}</>],
    ["Dikirim oleh", `${pengirim}, ${kiriman.jam}`],
    ["Poin untuk kelompok", `+${misi.poin}`],
    ["Anggota ditandai", DETAIL_KIRIMAN_CONTOH.anggotaDitandai],
    ["Pemeriksaan otomatis", DETAIL_KIRIMAN_CONTOH.pemeriksaanOtomatis],
    ["Percobaan kelompok", `${percobaan} dari ${misi.maksKirim ?? 1}`],
  ];

  return (
    <>
      <TopBar judul="Kiriman misi" kembaliKe={app(RP.misi)} />
      <div className={s.isi}>
        <img className={s.foto} src={FOTO_KIRIMAN} alt={`Foto kiriman ${misi.judul} dari ${namaK}`} width={358} height={220} fetchPriority="high" />
        <div className={s.judulKiriman}>
          <h2 className={teks.heading2}>{misi.judul}</h2>
          {menunggu ? <Chip nada="peringatan">Menunggu</Chip> : null}
        </div>
        <dl className={s.info}>
          {baris.map(([label, nilai]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{nilai}</dd>
            </div>
          ))}
        </dl>
        <div className={s.aksi}>
          <Tombol penuh onClick={setuju} disabled={!menunggu}>Setuju untuk {namaK}</Tombol>
          <Tombol varian="secondary" penuh onClick={() => setTolak(true)} disabled={!menunggu}>Tolak</Tombol>
        </div>
        <p className={`${teks.bodyS} ${s.redup}`}>
          Poin +{misi.poin} masuk ke {namaK}, bukan ke {pengirim}. Anggota lain tidak perlu mengirim lagi.
        </p>
      </div>
      <SheetTutup
        terbuka={tolak}
        onTutup={() => setTolak(false)}
        judul="Tolak kiriman"
        aksi={
          <>
            <Tombol varian="danger" penuh onClick={kirimTolak}>Tolak untuk {namaK}</Tombol>
            <Tombol varian="quiet" penuh onClick={() => setTolak(false)}>Batal</Tombol>
          </>
        }
      >
        <p className={s.sheetKet}>Pilih alasan. Kelompok membacanya dan bisa kirim ulang.</p>
        <div className={s.chipBaris} role="radiogroup" aria-label="Alasan menolak">
          {ALASAN_TOLAK.map((a) => (
            <button key={a} type="button" role="radio" aria-checked={alasan === a} className={s.chipAlasan} onClick={() => setAlasan(a)}>{a}</button>
          ))}
        </div>
        <label className={s.label} htmlFor="catatan-tolak">Catatan untuk {namaK}</label>
        <input id="catatan-tolak" className={s.catatan} value={catatan} onChange={(e) => setCatatan(e.target.value)} placeholder={CONTOH_CATATAN_TOLAK} autoComplete="off" />
      </SheetTutup>
    </>
  );
}

export const DetailKirimanTolak = (p: PropsLayar) => <DetailKiriman {...p} awal="tolak" />;
