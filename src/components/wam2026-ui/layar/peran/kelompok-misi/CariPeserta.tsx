"use client";

import Link from "next/link";
import { useState } from "react";
import { KELOMPOK, PESERTA } from "../../../data/orang";
import { teks } from "../../../theme/Tema";
import { Ikon, LencanaKelompok, TopBar } from "../../../ui";
import { app } from "../../rute";
import { RP } from "../bersama/rute-peran";
import { AvatarInisial } from "./bersama";
import { namaTampil } from "./data-lokal";
import { useToko } from "./toko";
import s from "./km.module.css";

/*
 * Panitia · Cari peserta (20886), halaman 18. Contoh desain membuka dengan kata "ra".
 * Hasil dan kelompok ikut orang.ts (15 orang cocok), bukan 6 di desain yang salah kelompok untuk Rangga, Putra, Indra.
 */

export function CariPeserta({ awal = "" }: { awal?: string }) {
  const toko = useToko();
  const [q, setQ] = useState(awal);
  const kunci = q.trim().toLowerCase();
  const hasil = kunci
    ? KELOMPOK.flatMap((k) =>
        toko.anggota[k.id]
          .map((id) => PESERTA.find((o) => o.id === id)!)
          .filter((o) => o.nama.toLowerCase().includes(kunci) || o.panggilan.toLowerCase().includes(kunci))
          .map((o) => ({ o, k })),
      )
    : [];

  return (
    <>
      <TopBar judul="Cari peserta" kembaliKe={app(RP.kelompok)} />
      <div className={s.isi}>
        <div className={`${s.cari} ${s.cariAktif}`}>
          <Ikon nama="magnifying-glass" />
          <input
            className={s.cariInput}
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Cari peserta di semua kelompok"
            aria-label="Cari peserta di semua kelompok"
            autoComplete="off"
          />
          {q ? (
            <button type="button" className={s.hapus} aria-label="Hapus pencarian" onClick={() => setQ("")}>
              <Ikon nama="x" />
            </button>
          ) : null}
        </div>
        {kunci ? (
          <p className={`${teks.bodyS} ${s.redup}`} role="status">{hasil.length} orang cocok dengan {q.trim()}.</p>
        ) : null}
        {hasil.length ? (
          <ul className={s.tabel}>
            {hasil.map(({ o, k }) => (
              <li key={o.id}>
                <Link href={app(`${RP.kelompok}/${k.id}`)} className={`${s.anggota} ${s.tautanBaris}`}>
                  <AvatarInisial orang={o} />
                  <span className={s.teks}>
                    <span className={teks.title}>{namaTampil(o)}</span>
                    <span className={`${teks.bodyS} ${s.redup}`}>{o.departemen}</span>
                  </span>
                  <span className={s.kelompokKanan}>
                    <LencanaKelompok kelompok={{ ...k, nama: toko.nama[k.id] }} ukuran={28} />
                    <span className={teks.titleS}>{toko.nama[k.id]}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </>
  );
}

export const CariPesertaContoh = () => <CariPeserta awal="ra" />;
