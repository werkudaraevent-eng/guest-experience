"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { BINGO_GARIS_PARALAYANG, BINGO_PAPAN_PARALAYANG, BINGO_TINJAUAN_PANITIA } from "../../../data/game-bingo";
import { cariOrang } from "../../../data/orang";
import type { IdKelompok } from "../../../data/types";
import { teks } from "../../../theme/Tema";
import { Chip, Ikon, KeadaanGalat, TombolTautan, Tombol, TopBar, useToast } from "../../../ui";
import type { PropsLayar } from "../../tipe";
import { app } from "../../rute";
import { RP } from "../bersama/rute-peran";
import { Dialog } from "./Dialog";
import { cariMisiBingo, fotoMisi, namaKelompok, teksBatalkan } from "./data-lokal";
import s from "./kendali-b.module.css";

/*
 * 22 Night Bingo, panitia. 77553 A02b Detail foto lolos AI dan dialog Batalkan persetujuan.
 * Dibuka dari ubin audit (77458). Contoh desain: Lampion Check Kelompok Paralayang, dikirim Rani 20.04.
 */

const AUDIT = `${RP.tinjauBingo}/audit`;

export function DetailFotoBingo({ param, awal }: PropsLayar & { awal?: "batalkan" }) {
  const router = useRouter();
  const toast = useToast();
  const [dialog, setDialog] = useState(awal === "batalkan");
  const item = BINGO_TINJAUAN_PANITIA.audit.find((a) => a.kelompok === param.kelompok && a.misi === param.misi);
  const misi = item ? cariMisiBingo(item.misi) : undefined;

  if (!item || !misi) {
    return (
      <div className={s.layar}>
        <TopBar judul="Detail foto" kembaliKe={app(AUDIT)} />
        <KeadaanGalat judul="Foto tidak ditemukan" isi="Foto ini sudah tidak ada di daftar lolos AI." aksi={<TombolTautan href={app(AUDIT)} varian="secondary">Kembali ke audit</TombolTautan>} />
      </div>
    );
  }

  const kelompok = item.kelompok as IdKelompok;
  const kotak = kelompok === "paralayang" ? BINGO_PAPAN_PARALAYANG.find((k) => k.misi === misi.id) : undefined;
  const pengirim = kotak?.dikirimOleh ? `dikirim ${cariOrang(kotak.dikirimOleh).panggilan} ${kotak.jamKirim}` : kotak?.jamKirim ? `dikirim ${kotak.jamKirim}` : null;
  const garis = kelompok === "paralayang" ? BINGO_GARIS_PARALAYANG.find((g) => (g.misi as readonly string[]).includes(misi.id)) : undefined;

  const batalkan = () => {
    setDialog(false);
    toast(`Persetujuan ${misi.judul} dibatalkan. Tim menerima pemberitahuan.`, "info");
    router.push(app(AUDIT));
  };

  return (
    <div className={s.layar}>
      <TopBar judul="Detail foto" kembaliKe={app(AUDIT)} />
      <div className={s.isi}>
        <img className={s.fotoBesar} src={fotoMisi(misi.id)} alt={`Foto ${misi.judul} ${namaKelompok(kelompok)}`} width={358} height={268} />
        <div className={s.judulMisi}>
          <h2 className={teks.heading3}>{misi.judul}</h2>
          <Chip>{misi.kategori} · {misi.poin} poin</Chip>
        </div>
        <p className={`${teks.bodyS} ${s.barisIkon}`}><Ikon nama="clock" ukuran={16} />{namaKelompok(kelompok)}{pengirim ? ` · ${pengirim}` : ""}</p>
        <div className={s.chipBaris}><Chip nada="sukses" ikon="check-circle">Lolos AI · {item.ai}%</Chip></div>
        {garis ? <p className={`${teks.bodyS} ${s.barisIkon}`}><Ikon nama="target" ukuran={16} />Bagian dari {garis.nama}</p> : null}
        <button type="button" className={`${s.tolak} ${s.tombolBatal}`} onClick={() => setDialog(true)}>Batalkan persetujuan</button>
      </div>
      <Dialog
        terbuka={dialog}
        onTutup={() => setDialog(false)}
        judul={`Batalkan persetujuan ${misi.judul}`}
        isi={teksBatalkan(misi.id)}
        aksi={
          <>
            <Tombol varian="danger" penuh onClick={batalkan}>Batalkan persetujuan</Tombol>
            <Tombol varian="quiet" penuh onClick={() => setDialog(false)}>Kembali</Tombol>
          </>
        }
      />
    </div>
  );
}

export const DetailFotoBingoBatalkan = (p: PropsLayar) => <DetailFotoBingo {...p} awal="batalkan" />;
