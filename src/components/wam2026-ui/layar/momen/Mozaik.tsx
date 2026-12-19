"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { ATURAN_MOZAIK, ATURAN_MOZAIK_PEMBUKA, CARA_KERJA_MOZAIK, FOTOKU_DI_MOZAIK, MOZAIK, type AturanMozaik } from "../../data/momen";
import { GERAK, teks } from "../../theme/Tema";
import { Ikon, KeadaanGalat, Skeleton, SkeletonKartu, Tombol, TombolTautan, type IconName } from "../../ui";
import { RUTE, app } from "../rute";
import type { PropsLayar } from "../tipe";
import { IkonLokal, type NamaIkonLokal } from "./ikon-lokal";
import { TEKS_MOMEN, TEKS_MOZAIK as T } from "./teks-momen";
import { kurangiGerak } from "./unggah/bagian";
import s from "./mozaik.module.css";

const gabung = (...k: (string | false | undefined | null)[]) => k.filter(Boolean).join(" ");
const ribuan = (n: number) => n.toLocaleString("id-ID");

/** Bilah atas Mozaik: tombol kembali 44 bergaris, judul Montserrat 22, aksi opsional. */
function Bilah({ judul, kembaliKe, aksi, atas }: { judul: string; kembaliKe: string; aksi?: ReactNode; atas?: boolean }) {
  return (
    <header className={gabung(s.bilah, atas && s.bilahAtas)}>
      <Link href={kembaliKe} className={s.kembali} aria-label="Kembali"><Ikon nama="caret-left" /></Link>
      <h1 className={s.bilahJudul}>{judul}</h1>
      {aksi}
    </header>
  );
}

/** 04 Angka naik: 0 ke nilai, 360 ms, angka tabular. Langsung nilai akhir bila gerak dikurangi atau tanpa matchMedia. */
function useAngkaNaik(nilai: number): number {
  const [n, setN] = useState(nilai);
  useEffect(() => {
    if (typeof window.matchMedia !== "function" || kurangiGerak() || nilai === 0) return;
    let id = 0;
    const mulai = performance.now();
    const langkah = (t: number) => {
      const p = Math.min(1, (t - mulai) / GERAK.lambat);
      setN(Math.round(nilai * (1 - Math.pow(1 - p, 3))));
      if (p < 1) id = requestAnimationFrame(langkah);
    };
    id = requestAnimationFrame(langkah);
    return () => cancelAnimationFrame(id);
  }, [nilai]);
  return n;
}

function Angka({ nilai, label }: { nilai: number; label: string }) {
  const n = useAngkaNaik(nilai);
  return (
    <div>
      <b aria-hidden>{ribuan(n)}</b>
      <span className={gabung(teks.bodyS, s.redup)} aria-hidden>{label}</span>
      <span style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}>{`${ribuan(nilai)} ${label}`}</span>
    </div>
  );
}

/*
 * 04 k3 Kotak Mozaik terisi: 12 kotak terbaru di tepi isian mozaik-70 (kolom, baris pada kisi 30 x 40),
 * urut dari bawah ke atas, jeda 20 ms. Kotak diambil dari gambar yang sama lewat posisi latar.
 */
const KOTAK_BARU: [number, number][] = [
  [1, 11], [3, 11], [9, 11], [12, 11], [15, 11], [16, 11], [22, 11], [24, 11],
  [3, 10], [5, 10], [13, 10], [9, 9],
];

function KotakTerisi({ gambar }: { gambar: string }) {
  return (
    <>
      {KOTAK_BARU.map(([k, b], i) => (
        <span key={`${k}-${b}`} className={s.kotak} aria-hidden style={{ left: `${(k * 36 / 1080) * 100}%`, top: `${(b * 27 / 1080) * 100}%` }}>
          <span style={{
            backgroundImage: `url(${gambar})`,
            backgroundPosition: `${(k * 36 / (1080 - 33)) * 100}% ${(b * 27 / (1080 - 24)) * 100}%`,
            animationDelay: `${i * 20}ms`,
          }} />
        </span>
      ))}
    </>
  );
}

function Penanda() {
  return (
    <>
      {FOTOKU_DI_MOZAIK.map((f, i) => (
        <span key={f.nomor} className={s.penanda} style={{ left: `${f.x * 100}%`, top: `${f.y * 100}%`, animationDelay: `${i * 20}ms` }} aria-hidden>{f.nomor}</span>
      ))}
    </>
  );
}

type Varian = "berjalan" | "belum-ada" | "lengkap";

function LayarMozaik({ varian, ditandaiAwal = false }: { varian: Varian; ditandaiAwal?: boolean }) {
  const [ditandai, setDitandai] = useState(ditandaiAwal);
  const lengkap = varian === "lengkap";
  const fotoku = varian === "belum-ada" ? 0 : MOZAIK.fotoku;
  const gambar = lengkap ? MOZAIK.gambarLengkap : MOZAIK.gambar;
  const altGambar = lengkap
    ? `Mozaik WAM 2026 lengkap dari ${ribuan(MOZAIK.target)} foto, membentuk tulisan Shaping Tomorrow`
    : `Mozaik WAM 2026, ${ribuan(MOZAIK.terkumpul)} dari ${ribuan(MOZAIK.target)} foto. Kotak terisi dari bawah ke atas, membentuk tulisan Shaping Tomorrow`;

  return (
    <div className={s.layar}>
      <Bilah judul={T.judul} kembaliKe={app(RUTE.momen)} atas />
      {lengkap ? (
        <>
          <h2 className={s.judulLengkap}>{MOZAIK.judulLengkap}</h2>
          <div className={s.angkaBesar}>
            <Angka nilai={MOZAIK.target} label={T.fotoTerkumpul} />
            <Angka nilai={fotoku} label={T.fotoku} />
            <Angka nilai={MOZAIK.pesertaIkut} label={T.pesertaIkut} />
          </div>
        </>
      ) : (
        <div className={s.angka}>
          <Angka nilai={MOZAIK.terkumpul} label={T.dariTarget} />
          <Angka nilai={fotoku} label={T.fotoku} />
          <Angka nilai={MOZAIK.pesertaIkut} label={T.pesertaIkut} />
        </div>
      )}

      <div className={gabung(s.bingkai, lengkap && s.bingkaiLengkap)}>
        <img src={gambar} alt={altGambar} width={358} height={358} fetchPriority="high" />
        {!lengkap ? <KotakTerisi gambar={gambar} /> : null}
        {ditandai ? <Penanda /> : null}
      </div>

      <div className={s.aksi}>
        {varian === "belum-ada" ? (
          <TombolTautan href={app("momen/kamera")}>{TEKS_MOMEN.ambilFoto}</TombolTautan>
        ) : (
          <Tombol varian={ditandai ? "primary" : "secondary"} penuh aria-pressed={ditandai} onClick={() => setDitandai((d) => !d)}>
            {ditandai ? T.fotokuDitandai : T.tandaiFotoku}
          </Tombol>
        )}
      </div>

      <div className={s.catatan} aria-live="polite">
        {varian === "belum-ada" ? (
          <>
            <p className={s.catatanJudul}>{MOZAIK.teksFotokuKosong}</p>
            <p className={gabung(teks.bodyS, s.redup)}>{MOZAIK.teksAjakKosong}</p>
          </>
        ) : lengkap && !ditandai ? (
          <p className={gabung(teks.bodyS, s.redup)}>{MOZAIK.teksLengkap}</p>
        ) : lengkap ? (
          <p className={gabung(teks.bodyS, s.redup)}>{MOZAIK.teksFotokuKartu}</p>
        ) : (
          <>
            <p className={s.catatanJudul}>{MOZAIK.teksFotokuKartu}</p>
            <p className={gabung(teks.bodyS, s.redup)}>{MOZAIK.teksKeterangan}</p>
          </>
        )}
      </div>
    </div>
  );
}

/* ---------- Halaman 26 ---------- */

type IkonBaris = { lokal: NamaIkonLokal } | { fondasi: IconName };
const IKON_CARA: IkonBaris[] = [{ lokal: "squares-four" }, { fondasi: "images" }, { lokal: "grid-nine" }, { fondasi: "warning-circle" }];
const IKON_ATURAN: IkonBaris[] = [{ lokal: "squares-four" }, { fondasi: "images" }, { fondasi: "warning-circle" }, { lokal: "shield-check" }];

function DaftarAturan({ butir, ikon }: { butir: AturanMozaik[]; ikon: IkonBaris[] }) {
  // Label DRAF di desain adalah catatan untuk pemilik, tidak tampil di aplikasi.
  return (
    <ul className={s.daftar}>
      {butir.map((b, i) => {
        const ik = ikon[i];
        return (
          <li key={b.judul}>
            <span aria-hidden>{"lokal" in ik ? <IkonLokal nama={ik.lokal} ukuran={20} /> : <Ikon nama={ik.fondasi} ukuran={20} />}</span>
            <div>
              <h2 className={s.daftarJudul}>{b.judul}</h2>
              <p className={gabung(teks.bodyS, s.redup)}>{b.teks}</p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

const Pengaturan = (
  <Link href={app(RUTE.pengaturan)} className={s.bilahAksi} aria-label={T.pengaturan}><Ikon nama="gear-six" /></Link>
);

function Kepala({ judul }: { judul: string }) {
  return (
    <div className={s.kepala}>
      <span className={s.kicker}>{T.kicker}</span>
      <h2 className={s.h1}>{judul}</h2>
    </div>
  );
}

export function MozaikCaraKerja(_: PropsLayar) {
  return (
    <div className={s.layar}>
      <Bilah judul={T.caraKerja} kembaliKe={app(RUTE.mozaik)} aksi={Pengaturan} />
      <Kepala judul={T.caraKerja} />
      <DaftarAturan butir={CARA_KERJA_MOZAIK} ikon={IKON_CARA} />
      <div className={s.bawah}>
        <TombolTautan varian="secondary" penuh href={app("momen/mozaik/aturan")}>{T.aturanMain}</TombolTautan>
      </div>
    </div>
  );
}

export function MozaikAturan(_: PropsLayar) {
  return (
    <div className={gabung(s.layar, s.layarPenuh)}>
      <Bilah judul={T.aturanMain} kembaliKe={app("momen/mozaik/cara-kerja")} aksi={Pengaturan} />
      <Kepala judul={T.aturanMain} />
      <p className={gabung(teks.bodyS, s.redup, s.pembuka)}>{ATURAN_MOZAIK_PEMBUKA}</p>
      <DaftarAturan butir={ATURAN_MOZAIK} ikon={IKON_ATURAN} />
      <div className={s.bawahLekat}>
        <TombolTautan penuh href={app(RUTE.mozaik)}>{T.okeSiap}</TombolTautan>
      </div>
    </div>
  );
}

export function MozaikMemuat(_: PropsLayar) {
  return (
    <div className={s.layar}>
      <Bilah judul={T.judul} kembaliKe={app(RUTE.momen)} aksi={Pengaturan} />
      <div className={s.skelBesar} role="status" aria-label={T.memuat}><Skeleton lebar="100%" tinggi={358} lembut /></div>
      <p className={gabung(teks.bodyS, s.redup, s.teksMemuat)}>{T.memuat}</p>
      <div className={s.skelKartu}><SkeletonKartu label={T.memuat} /></div>
    </div>
  );
}

export function MozaikGalat(_: PropsLayar) {
  const [coba, setCoba] = useState(false);
  if (coba) return <MozaikMemuat param={{}} />;
  return (
    <div className={s.layar}>
      <Bilah judul={T.judul} kembaliKe={app(RUTE.momen)} aksi={Pengaturan} />
      <div className={s.kartuGalat}>
        <KeadaanGalat judul={T.galatJudul} isi={T.galatIsi} aksi={<Tombol onClick={() => setCoba(true)}>{T.cobaLagi}</Tombol>} />
      </div>
    </div>
  );
}

export const MozaikBerjalan = (_: PropsLayar) => <LayarMozaik varian="berjalan" />;
export const MozaikBelumAda = (_: PropsLayar) => <LayarMozaik varian="belum-ada" />;
export const MozaikLengkap = (_: PropsLayar) => <LayarMozaik varian="lengkap" />;
export const MozaikDitandai = (_: PropsLayar) => <LayarMozaik varian="lengkap" ditandaiAwal />;
