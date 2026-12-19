"use client";

import Link from "next/link";
import { useEffect } from "react";
import { MISI_KELOMPOK } from "../../../data/misi";
import { KELOMPOK, cariOrang } from "../../../data/orang";
import { teks } from "../../../theme/Tema";
import { Chip, Ikon, KeadaanKosong, LencanaKelompok, TopBar } from "../../../ui";
import { app } from "../../rute";
import { RP } from "../bersama/rute-peran";
import { ToastBatalkan } from "./bersama";
import { selesaikanKiriman, tampilToast, useToko } from "./toko";
import s from "./km.module.css";

/* Panitia · Persetujuan Misi: Antrean per kelompok (23911) dan Disetujui, toast Batalkan (24159), halaman 19. */

export const judulMisi = (id: string) => MISI_KELOMPOK.find((m) => m.id === id)?.judul ?? id;
export const poinMisi = (id: string) => MISI_KELOMPOK.find((m) => m.id === id)?.poin ?? 0;

export function PersetujuanMisi({ awal }: { awal?: "disetujui" }) {
  const toko = useToko();
  const blok = KELOMPOK.map((k) => ({ k, kiriman: toko.antrean.filter((a) => a.kelompok === k.id) })).filter((b) => b.kiriman.length);

  // Frame 24159: kiriman Sate pertama di Batu dari Paralayang baru disetujui.
  useEffect(() => {
    if (awal !== "disetujui") return;
    const ada = toko.antrean.some((a) => a.kelompok === "paralayang" && a.misi === "sate-pertama");
    if (!ada) return;
    const batal = selesaikanKiriman({ kelompok: "paralayang", misi: "sate-pertama" });
    tampilToast(`Disetujui. +${poinMisi("sate-pertama")} poin untuk ${toko.nama.paralayang}.`, batal);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [awal]);

  return (
    <>
      <TopBar judul="Persetujuan Misi" kembaliKe={app(`${RP.misi}/menu`)} />
      <div className={s.isi}>
        {blok.length ? (
          <>
            <p className={`${teks.bodyM} ${s.redup}`}>
              {toko.antrean.length} kiriman dari {blok.length} kelompok. Poin masuk ke kelompok, bukan ke pengirim.
            </p>
            {blok.map(({ k, kiriman }) => (
              <section key={k.id} className={s.blok} aria-label={toko.nama[k.id]}>
                <div className={s.blokKepala}>
                  <LencanaKelompok kelompok={{ ...k, nama: toko.nama[k.id] }} ukuran={32} />
                  <h2 className={`${teks.title} ${s.teks}`}>{toko.nama[k.id]}</h2>
                  <Chip nada="peringatan">{kiriman.length} menunggu</Chip>
                </div>
                <ul className={s.blokDaftar}>
                  {kiriman.map((a) => (
                    <li key={a.misi}>
                      <Link href={app(`${RP.misi}/${a.kelompok}/${a.misi}`)} className={s.kiriman}>
                        <span className={s.teks}>
                          <span className={s.kirimanJudul}>{judulMisi(a.misi)}</span>
                          <span className={`${teks.bodyS} ${s.redup}`}>Dikirim oleh {cariOrang(a.dikirimOleh).panggilan}</span>
                        </span>
                        <span className={`${teks.bodyS} ${s.redup}`}>{a.jam}</span>
                        <Ikon nama="caret-right" className={s.panah} />
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </>
        ) : (
          <KeadaanKosong ikon="check-circle" judul="Antrean kosong" isi="Semua kiriman misi sudah dicek." />
        )}
      </div>
      <ToastBatalkan />
    </>
  );
}

export const PersetujuanDisetujui = () => <PersetujuanMisi awal="disetujui" />;
