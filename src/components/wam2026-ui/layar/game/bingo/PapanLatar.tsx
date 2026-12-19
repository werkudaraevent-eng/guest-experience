"use client";

import type { ReactNode } from "react";
import { BINGO_KATEGORI, type KategoriBingo, type KotakBingo } from "../../../data";
import { teks } from "../../../theme/Tema";
import { Ikon, IkonTombol } from "../../../ui";
import { app } from "../../rute";
import { cariMisi, kotakGaris, ringkasPapan, ukuranNama, RUTE_BINGO } from "./logika";
import { TEKS } from "./teks-lokal";
import { useSisa } from "./useSisa";
import s from "./papan.module.css";

/*
 * Papan Kelompok Paralayang (frame 76357, 77070, 114471, dan latar semua sheet P04 sampai P11):
 * kepala (Kembali, NIGHT BINGO, nama kelompok, sisa waktu), tiga angka tim, papan 4 x 4, keterangan.
 * Garis jadi diberi bingkai merah 3 px; kotak sah memakai foto tim dengan lapis gelap.
 */

/** Warna garis kategori (token desain). */
export const WARNA_KATEGORI: Record<KategoriBingo, string> = {
  Rides: "var(--w-sunset-orange)",
  Arcade: "var(--w-honorable-blue)",
  Landmark: "var(--w-success-accent)",
  Chill: "var(--w-electric-magenta)",
};

const LABEL_STATUS = { sah: "Sah", ditinjau: "Ditinjau", ditolak: "Ulangi", diperiksa: "Diperiksa" } as const;

function Tanda({ status }: { status: "sah" | "ditinjau" | "ditolak" }) {
  const ikon = status === "sah" ? "check" : status === "ditinjau" ? "hourglass-medium" : "warning-circle";
  return (
    <span className={s.tanda} data-status={status} aria-hidden>
      <Ikon nama={ikon} ukuran={16} />
    </span>
  );
}

function Kotak({ kotak, garis, onKetuk }: { kotak: KotakBingo; garis: boolean; onKetuk?: (misi: string) => void }) {
  const misi = cariMisi(kotak.misi)!;
  const st = kotak.status;
  const foto = st === "sah" ? misi.foto : undefined;
  const bawah = st === "belum" ? `${misi.poin} pt` : LABEL_STATUS[st];
  const label = `${misi.judul}, ${misi.kategori} ${misi.poin} poin, ${st === "belum" ? "belum" : LABEL_STATUS[st]}${garis ? ", bagian garis" : ""}`;
  return (
    <button
      type="button"
      className={s.kotak}
      data-status={st}
      data-garis={garis || undefined}
      style={{ ["--kategori" as string]: WARNA_KATEGORI[misi.kategori] }}
      onClick={() => onKetuk?.(kotak.misi)}
      aria-label={label}
    >
      {st === "sah" ? (
        foto ? <img className={s.foto} src={foto} alt="" width={87} height={84} loading="lazy" /> : <span className={s.fotoKosong} aria-hidden />
      ) : null}
      <span className={s.isiKotak} aria-hidden>
        <span className={s.nama} style={{ fontSize: ukuranNama(misi.judul) }}>{misi.judul}</span>
        <span className={s.bawah}>
          <span className={s.keadaan}>{bawah}</span>
          {st === "sah" || st === "ditinjau" || st === "ditolak" ? <Tanda status={st} /> : null}
        </span>
      </span>
    </button>
  );
}

/** Kepala papan: Kembali, NIGHT BINGO, Kelompok Paralayang, chip sisa waktu. */
export function KepalaPapan({ sisaAwal, kembaliKe = app(RUTE_BINGO.pembuka) }: { sisaAwal: string; kembaliKe?: string }) {
  const sisa = useSisa(sisaAwal);
  return (
    <div className={s.barisAtas}>
      <IkonTombol ikon="caret-left" label="Kembali" href={kembaliKe} />
      <div className={s.judul}>
        <p className={`${teks.kicker} ${s.redup}`}>{TEKS.kicker}</p>
        <h1 className={teks.heading3}>{TEKS.kelompok}</h1>
      </div>
      <span className={s.sisa} role="timer" aria-label={`Sisa waktu ${sisa}`}>
        <Ikon nama="timer" />
        <span className={teks.label}>Sisa {sisa}</span>
      </span>
    </div>
  );
}

export function PapanLatar({
  papan,
  sisaAwal,
  onKotak,
  tertutup,
  kembaliKe,
  children,
}: {
  papan: KotakBingo[];
  sisaAwal: string;
  onKotak?: (misi: string) => void;
  /** Sheet terbuka: papan tidak bisa difokus atau diketuk. */
  tertutup?: boolean;
  kembaliKe?: string;
  /** Sheet di atas papan. */
  children?: ReactNode;
}) {
  const r = ringkasPapan(papan);
  const garis = kotakGaris(papan);
  const baris = [0, 1, 2, 3].map((b) => papan.slice(b * 4, b * 4 + 4));
  return (
    <>
      <div className={s.layar} inert={tertutup || undefined} aria-hidden={tertutup || undefined}>
        <header className={s.kepala}>
          <KepalaPapan sisaAwal={sisaAwal} kembaliKe={kembaliKe} />
          <dl className={s.angka}>
            <div className={s.angkaKartu}>
              <dt className={`${teks.bodyS} ${s.redup}`}>Poin tim</dt>
              <dd className={teks.numeralTile}>{r.poin}</dd>
            </div>
            <div className={s.angkaKartu}>
              <dt className={`${teks.bodyS} ${s.redup}`}>Garis</dt>
              <dd className={teks.numeralTile}>{r.garis}</dd>
            </div>
            <div className={s.angkaKartu}>
              <dt className={`${teks.bodyS} ${s.redup}`}>Kotak sah</dt>
              <dd className={teks.numeralTile}>{r.sah}/{r.total}</dd>
            </div>
          </dl>
        </header>
        <div className={s.isi}>
          <div className={s.papan} role="group" aria-label="Papan 4 x 4">
            {baris.flat().map((k) => (
              <Kotak key={k.misi} kotak={k} garis={garis.has(k.misi)} onKetuk={onKotak} />
            ))}
          </div>
          <div className={s.keterangan}>
            <ul className={s.legenda} aria-label="Kategori">
              {BINGO_KATEGORI.map((k) => (
                <li key={k.kategori}>
                  <span className={s.titik} style={{ background: WARNA_KATEGORI[k.kategori] }} aria-hidden />
                  <span className={teks.label}>{k.kategori} {k.poin}</span>
                </li>
              ))}
            </ul>
            <ul className={s.legenda} aria-label="Tanda">
              <li><span className={s.ikonSah}><Ikon nama="check-circle" ukuran={16} /></span><span className={teks.label}>Sah</span></li>
              <li><span className={s.ikonTinjau}><Ikon nama="hourglass-medium" ukuran={16} /></span><span className={teks.label}>Ditinjau</span></li>
              <li><span className={s.ikonUlangi}><Ikon nama="warning-circle" ukuran={16} /></span><span className={teks.label}>Ulangi</span></li>
              <li className={s.legendaBaris}><span className={s.bingkai} aria-hidden /><span className={teks.label}>{TEKS.legendaBingkai}</span></li>
            </ul>
          </div>
        </div>
      </div>
      {children}
    </>
  );
}
