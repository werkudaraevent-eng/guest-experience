"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { EVENT, HARI, cariHari, sesiHari } from "../../data/agenda";
import { nomorHari, statusSesi } from "../../data/keadaan";
import type { NomorHari, Sesi, StatusSesi } from "../../data/types";
import { useDemo } from "../../shell/Demo";
import { teks } from "../../theme/Tema";
import { Banner, ChipJenis, ChipStatus, Ikon, Skeleton, TombolTautan } from "../../ui";
import { RUTE, app } from "../rute";
import { IKON_AGENDA, type NamaIkonAgenda } from "./ikon-agenda";
import s from "./agenda.module.css";

/*
 * Agenda peserta. Sumber: halaman desain 08 Agenda.
 * 8387 tab H-3, 8150 Hari 1, 8240 Hari 2, 8289 Hari 3, 8338 Hari 4, 8436 hari tanpa sesi,
 * 8485 belum terbit, 8534 memuat, 8583 offline, 8632 jadwal berubah, 8681 sesi dibatalkan,
 * dan 10860 ceklis kosong (tab H-3, halaman 10).
 * Tab hari bisa diketuk; tab bawaan = hari demo dari useDemo(). Status sesi dari statusSesi().
 */

export type TampilAgenda = "memuat" | "offline" | "belum-terbit" | "tanpa-sesi" | "jadwal-berubah" | "dibatalkan" | "ceklis-kosong";

/** Hari yang tampil di sampel desain tiap keadaan. */
const HARI_KEADAAN: Record<TampilAgenda, NomorHari> = {
  memuat: 1, offline: 1, "belum-terbit": 1, "tanpa-sesi": 4, "jadwal-berubah": 2, dibatalkan: 2, "ceklis-kosong": 0,
};

/** Keadaan yang berlaku untuk seluruh agenda; sisanya hanya untuk hari sampelnya. */
const KEADAAN_GLOBAL: TampilAgenda[] = ["memuat", "offline", "belum-terbit"];

/** Baris di luar Kota Batu: desain tidak menampilkan cuaca Batu di baris ini. */
export const LUAR_BATU = new Set(["h1-kumpul", "h1-kereta", "h1-tiba", "h4-malang", "h4-pulang", "h4-kereta"]);

/** Rute layar game per id game (tombol "Buka game" dan kartu game di Detail sesi). */
export const RUTE_GAME: Record<string, string> = {
  "guess-the-spot": RUTE.guessTheSpot,
  "night-bingo": RUTE.nightBingo,
  "karaoke-battle": RUTE.karaoke,
  wahana: RUTE.wahana,
};

/** Perubahan jadwal pada sampel 8632 (Hari 2) dan 9773. */
export const JADWAL_BERUBAH: Record<string, { jam?: string; jamLama?: string; tempat?: string; chip: string }> = {
  "h2-sesi-kelompok": { jam: "14.30", jamLama: "14.00", chip: "Jam berubah" },
  "h2-rehat": { tempat: "Teras lantai 2 · tadinya Lobi timur", chip: "Tempat berubah" },
};

/** Sesi yang dibatalkan pada sampel 8681 dan 9882. */
export const SESI_DIBATALKAN = new Set(["h2-sesi-kelompok"]);

export const TEKS_AGENDA = {
  offline: "Offline. Data terakhir 07.38.",
  pembaruan: "Ada pembaruan jadwal",
  belumTerbit: { judul: "Agenda belum terbit", isi: "Kamu akan diberi kabar." },
  tanpaSesi: { judul: "Belum ada sesi hari ini", isi: "Panitia belum menambah sesi untuk hari ini. Cek lagi nanti." },
  ceklisKosong: { judul: "Belum ada ceklis", isi: "Panitia akan menambahkan butir persiapan sebelum acara." },
} as const;

/** Ikon lokal (ikon-agenda.ts) dengan ukuran dan warna seperti Ikon fondasi. */
export function IkonAgenda({ nama, ukuran = 24 }: { nama: NamaIkonAgenda; ukuran?: number }) {
  return (
    <svg width={ukuran} height={ukuran} viewBox="0 0 256 256" fill="currentColor" aria-hidden focusable="false">
      <path d={IKON_AGENDA[nama]} />
    </svg>
  );
}

/** Empty state Agenda: ikon 64 di lingkaran krem 140, judul Montserrat 22, satu kalimat (desain 8436, 8485, 10860). */
export function KosongAgenda({ ikon, judul, isi }: { ikon: "calendar-blank" | NamaIkonAgenda; judul: string; isi: string }) {
  return (
    <div className={s.kosong}>
      <div className={s.kosongLingkar} aria-hidden>
        {ikon === "calendar-blank" ? <Ikon nama="calendar-blank" ukuran={64} /> : <IkonAgenda nama={ikon} ukuran={64} />}
      </div>
      <h2 className={`${teks.mont22} ${s.kosongJudul}`}>{judul}</h2>
      <p className={`${teks.bodyS} ${s.kosongIsi}`}>{isi}</p>
    </div>
  );
}

function KartuCuaca({ nomor }: { nomor: NomorHari }) {
  const cuaca = cariHari(nomor).cuaca;
  if (!cuaca) return null;
  return (
    <Link href={app(RUTE.kondisiBatu)} className={s.cuacaKartu} aria-label={`Perkiraan cuaca: ${cuaca.kondisi}. Buka Kondisi Batu`}>
      <span className={s.cuacaIkon} aria-hidden><Ikon nama={cuaca.ikon} /></span>
      <span className={s.cuacaTeks}>
        <span className={teks.titleS}>{cuaca.kondisi}</span>
        <span className={`${teks.bodyS} ${s.redup} ${s.pre}`}>{cuaca.suhu}</span>
        <span className={`${teks.bodyS} ${s.redup}`}>{cuaca.catatan}</span>
      </span>
      <span className={s.redup}><Ikon nama="caret-right" /></span>
    </Link>
  );
}

function SkeletonAgenda() {
  return (
    <div className={s.daftarSkeleton} role="status" aria-label="Memuat agenda">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className={s.skeletonKartu}>
          <Skeleton lebar={80} batang />
          <Skeleton lebar={160} tinggi={32} />
          <Skeleton lebar={240} batang />
        </div>
      ))}
    </div>
  );
}

type Ubah = { jam?: string; jamLama?: string; tempat?: string; chip: string; batal?: boolean };

function BarisSesi({ sesi, status, ubah }: { sesi: Sesi; status: StatusSesi; ubah?: Ubah }) {
  const h3 = sesi.hari === 0;
  const batal = ubah?.batal;
  const cuacaTampil = !h3 && sesi.jenis !== "Game" && sesi.jenis !== "Persiapan" && !LUAR_BATU.has(sesi.id);
  const ruteGame = sesi.game ? RUTE_GAME[sesi.game] : undefined;
  const redup = batal || status === "selesai";
  const ceklisSelesai = sesi.ceklis?.filter((b) => b.tercentang).length ?? 0;
  return (
    <li className={s.baris}>
      <div className={s.waktu}>
        <span className={s.jam} data-redup={redup || undefined} data-coret={batal || undefined}>{ubah?.jam ?? sesi.mulai}</span>
        {ubah?.jamLama ? <span className={`${teks.label} ${s.jamLama}`}><span className={s.sr}>tadinya </span>{ubah.jamLama}</span> : null}
        {cuacaTampil ? (
          <span className={s.cuacaBaris}>
            <Ikon nama={sesi.cuaca.ikon} />
            <span className={`${teks.bodyS} ${s.redup}`}>{sesi.cuaca.suhu}°C</span>
          </span>
        ) : null}
      </div>
      <div className={s.kartu} data-status={batal ? "batal" : status}>
        <Link href={app(RUTE.sesi(sesi.id))} className={s.kartuTautan}>
          <span className={s.kartuIsi}>
            <span className={`${teks.title} ${s.kartuJudul}`} data-redup={redup || undefined} data-coret={batal || undefined}>{sesi.judul}</span>
            <span className={`${teks.bodyS} ${s.redup}`}>{ubah?.tempat ?? sesi.tempat}</span>
            <span className={s.chips}>
              {ubah ? <span className={s.chipUbah} data-batal={batal || undefined}>{ubah.chip}</span> : h3 ? null : <ChipStatus status={status} />}
              <ChipJenis>{sesi.jenis}</ChipJenis>
              {sesi.ceklis ? <ChipJenis>{`Ceklis ${ceklisSelesai}/${sesi.ceklis.length}`}</ChipJenis> : null}
            </span>
          </span>
          <span className={s.panah} aria-hidden><Ikon nama="caret-right" ukuran={20} /></span>
        </Link>
        {ruteGame && !batal ? (
          <TombolTautan varian="secondary" penuh href={app(ruteGame)} className={s.tombolGame}>Buka game</TombolTautan>
        ) : null}
      </div>
    </li>
  );
}

/** Layar Agenda. `tampil` memilih keadaan sampel desain; `hariPaksa` dipakai Detail sesi untuk tab di belakang sheet. */
export function Agenda({ tampil, hariPaksa }: { tampil?: TampilAgenda; hariPaksa?: NomorHari }) {
  const { keadaan } = useDemo();
  const hariAwal: NomorHari = hariPaksa ?? (tampil ? HARI_KEADAAN[tampil] : nomorHari(keadaan));
  const [pilihan, setPilihan] = useState<NomorHari | null>(null);
  useEffect(() => setPilihan(null), [keadaan, hariAwal]);
  const hari = pilihan ?? hariAwal;

  const berlaku = tampil && (KEADAAN_GLOBAL.includes(tampil) || HARI_KEADAAN[tampil] === hari) ? tampil : undefined;
  const sesi = sesiHari(hari);

  let isi;
  if (berlaku === "memuat") {
    isi = <SkeletonAgenda />;
  } else if (berlaku === "belum-terbit") {
    isi = <KosongAgenda ikon="calendar-blank" {...TEKS_AGENDA.belumTerbit} />;
  } else if (berlaku === "ceklis-kosong") {
    isi = <KosongAgenda ikon="list-checks" {...TEKS_AGENDA.ceklisKosong} />;
  } else {
    const kosong = berlaku === "tanpa-sesi" || sesi.length === 0;
    const ubahUntuk = (x: Sesi): Ubah | undefined => {
      if (berlaku === "jadwal-berubah") return JADWAL_BERUBAH[x.id];
      if (berlaku === "dibatalkan" && SESI_DIBATALKAN.has(x.id)) return { chip: "Dibatalkan", batal: true };
      return undefined;
    };
    isi = (
      <>
        {berlaku === "offline" ? <Banner jenis="offline">{TEKS_AGENDA.offline}</Banner> : null}
        {berlaku === "jadwal-berubah" || berlaku === "dibatalkan" ? <Banner jenis="info">{TEKS_AGENDA.pembaruan}</Banner> : null}
        <KartuCuaca nomor={hari} />
        {kosong ? (
          <KosongAgenda ikon="calendar-blank" {...TEKS_AGENDA.tanpaSesi} />
        ) : (
          <ol className={s.daftarSesi} aria-label={`Sesi ${cariHari(hari).tanggal}`}>
            {sesi.map((x) => <BarisSesi key={x.id} sesi={x} status={statusSesi(x, keadaan)} ubah={ubahUntuk(x)} />)}
          </ol>
        )}
      </>
    );
  }

  return (
    <div className={s.layar}>
      <header className={s.header}>
        <h1 className={s.sr}>Agenda</h1>
        <p className={`${teks.kicker} ${s.eyebrow}`}>{`${EVENT.headerLabel}  ·  AGENDA`}</p>
        <div className={s.tabHari} role="group" aria-label="Pilih hari">
          {HARI.map((h) => (
            <button
              key={h.nomor}
              type="button"
              className={s.tab}
              aria-pressed={h.nomor === hari}
              aria-label={h.nomor === 0 ? "H-3, 2 Jan" : `${h.tanggal}, Hari ${h.nomor}`}
              onClick={() => setPilihan(h.nomor)}
            >
              <span className={s.tabLabel}>{h.tab}</span>
              <span className={`${teks.label} ${s.tabSub}`}>{h.subTab}</span>
            </button>
          ))}
        </div>
      </header>
      <div className={s.daftar}>{isi}</div>
    </div>
  );
}

/* Varian rute (registri-agenda.ts). */
export const AgendaLayar = () => <Agenda />;
export const AgendaMemuat = () => <Agenda tampil="memuat" />;
export const AgendaOffline = () => <Agenda tampil="offline" />;
export const AgendaBelumTerbit = () => <Agenda tampil="belum-terbit" />;
export const AgendaTanpaSesi = () => <Agenda tampil="tanpa-sesi" />;
export const AgendaJadwalBerubah = () => <Agenda tampil="jadwal-berubah" />;
export const AgendaDibatalkan = () => <Agenda tampil="dibatalkan" />;
export const AgendaCeklisKosong = () => <Agenda tampil="ceklis-kosong" />;
