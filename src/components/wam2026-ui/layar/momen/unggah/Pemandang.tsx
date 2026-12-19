"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { cariOrang, cariPos } from "../../../data";
import { teks } from "../../../theme/Tema";
import { Ikon, Tombol } from "../../../ui";
import type { PropsLayar } from "../../tipe";
import { RUTE, app } from "../../rute";
import s from "./unggah.module.css";

/*
 * Pemandang foto: m25 14892 simpan satu foto (toast "Foto disimpan ke HP-mu"),
 * 45296 memuat, 45311 gagal dimuat. Pos dicari dari data/momen.ts; pos yang tidak ada tampil sebagai gagal dimuat.
 */

type Keadaan = "siap" | "memuat" | "gagal";

function LayarPemandang({ idPos, keadaan }: { idPos: string; keadaan: Keadaan }) {
  const pos = cariPos(idPos);
  const nyata: Keadaan = pos ? keadaan : "gagal";
  const kicker = pos ? `${cariOrang(pos.penulis).panggilan} · ${pos.waktu}` : "Sari · 10.02";
  const [tersimpan, setTersimpan] = useState(false);

  useEffect(() => {
    if (!tersimpan) return;
    const t = window.setTimeout(() => setTersimpan(false), 3200);
    return () => window.clearTimeout(t);
  }, [tersimpan]);

  return (
    <div className={s.gelap} data-versi={nyata === "siap" ? "13" : "14"}>
      {nyata === "siap" && pos ? (
        <>
          <img className={s.pemandangFoto} src={pos.foto[0]} alt={pos.keterangan || `Foto dari ${cariOrang(pos.penulis).panggilan}`} width={390} height={844} fetchPriority="high" />
          <span className={s.scrimAtas} aria-hidden />
          <span className={s.scrimBawah} aria-hidden />
        </>
      ) : null}

      <header className={s.kepalaGelap}>
        <Link href={app(RUTE.momen)} className={s.tombolBulat} aria-label="Tutup foto"><Ikon nama="x" /></Link>
        <div className={s.kepalaTeks}>
          <p className={`${teks.kicker} ${s.kickerGelap}`}>{kicker}</p>
          <h1 className={s.judulGelap}>Foto</h1>
        </div>
      </header>

      {nyata === "siap" ? (
        <div className={s.spasi} />
      ) : (
        <div className={s.pemandangTengah} role={nyata === "gagal" ? "alert" : "status"}>
          <span className={s.lingkarKrem} aria-hidden><Ikon nama={nyata === "memuat" ? "hourglass-medium" : "warning-circle"} /></span>
          <p className={s.judulTengah}>{nyata === "memuat" ? "Memuat" : "Foto belum bisa dimuat"}</p>
        </div>
      )}

      {tersimpan ? (
        <div className={`${s.toastLokal} ${s.toastPemandang}`} role="status">
          <Ikon nama="check" />
          <span>Foto disimpan ke HP-mu</span>
        </div>
      ) : null}

      {nyata === "siap" ? (
        <Tombol varian="secondary" className={s.simpan} onClick={() => setTersimpan(true)}>Simpan foto</Tombol>
      ) : (
        <button type="button" className={s.simpanMati} disabled>Simpan foto</button>
      )}
    </div>
  );
}

/** m25: `momen/foto/:id` dan `momen/:id` (RUTE.pos). */
export function PemandangFoto({ param }: PropsLayar) {
  return <LayarPemandang idPos={param.id ?? ""} keadaan="siap" />;
}
export const PemandangMemuat = (_: PropsLayar) => <LayarPemandang idPos="sari-pemandang" keadaan="memuat" />;
export const PemandangGagal = (_: PropsLayar) => <LayarPemandang idPos="sari-pemandang" keadaan="gagal" />;
