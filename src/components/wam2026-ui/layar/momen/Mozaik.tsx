"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent as KeyboardEventReact, type PointerEvent as PointerEventReact, type ReactNode } from "react";
import { ATURAN_MOZAIK, ATURAN_MOZAIK_PEMBUKA, CARA_KERJA_MOZAIK, FOTOKU_DI_MOZAIK, MOZAIK, type AturanMozaik } from "../../data/momen";
import { cariOrang } from "../../data/orang";
import { GERAK, teks } from "../../theme/Tema";
import { Ikon, KeadaanGalat, Skeleton, SkeletonKartu, Tombol, TombolTautan, useToast, type IconName } from "../../ui";
import { RUTE, app } from "../rute";
import type { PropsLayar } from "../tipe";
import { IkonLokal, type NamaIkonLokal } from "./ikon-lokal";
import { LembarMomen } from "./lembar";
import { SKALA_MAKS, TAMPILAN_AWAL, batasi, cubit, fotoKotak, kotakDiTitik, kotakTerisi, zoomDi, type FotoKotak, type Tampilan, type Titik } from "./mozaik-zoom";
import { RUTE_GALERI, TEKS_MOMEN, TEKS_MOZAIK as T } from "./teks-momen";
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

/** Kartu Mozaik [122822]: pintu masuk Mozaik, sekarang hanya di layar Galeri (revisi pemilik 19 Des). */
export function KartuMozaik() {
  return (
    <Link href={app(RUTE.mozaik)} className={s.kartuMozaik}>
      <img src={MOZAIK.gambarMini} alt="" width={56} height={56} />
      <span className={s.kartuMozaikTeks}>
        <span className={teks.title}>{MOZAIK.judul}</span>
        <span className={gabung(teks.bodyS, s.redup)}>{MOZAIK.teksFotokuKartu}</span>
      </span>
      <Ikon nama="caret-right" />
    </Link>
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

/*
 * Penampil Mozaik (revisi pemilik 19 Des): cubit dua jari untuk memperbesar, geser satu jari saat diperbesar,
 * ketuk satu kotak untuk membuka fotonya. touch-action none + gesturestart dicegah supaya halaman tidak ikut membesar.
 * Tombol + dan - serta tombol panah papan ketik untuk yang tidak memakai sentuhan.
 */
function PenampilMozaik({ bingkaiKelas, children, onKotak }: {
  bingkaiKelas: string; children: ReactNode; onKotak: (kotak: { kolom: number; baris: number } | null) => void;
}) {
  const bingkai = useRef<HTMLDivElement>(null);
  const [t, setT] = useState<Tampilan>(TAMPILAN_AWAL);
  const tRef = useRef<Tampilan>(TAMPILAN_AWAL);
  const jari = useRef(new Map<number, Titik>());
  const awalCubit = useRef<{ t: Tampilan; jarak: number; tengah: Titik } | null>(null);
  const awalGeser = useRef<{ t: Tampilan; p: Titik } | null>(null);
  const ketuk = useRef<{ p: Titik; batal: boolean } | null>(null);

  const ukuran = () => {
    const r = bingkai.current?.getBoundingClientRect();
    return { lebar: r?.width || 1, tinggi: r?.height || 1, kiri: r?.left ?? 0, atas: r?.top ?? 0 };
  };
  const terapkan = (baru: Tampilan) => { tRef.current = baru; setT(baru); };
  const lokal = (e: { clientX: number; clientY: number }): Titik => {
    const u = ukuran();
    return { x: e.clientX - u.kiri, y: e.clientY - u.atas };
  };
  const duaJari = () => {
    const [a, b] = [...jari.current.values()];
    return { jarak: Math.hypot(a.x - b.x, a.y - b.y), tengah: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } };
  };

  // Safari iOS: cegah zoom halaman lewat gesture; trackpad: ctrl + gulir memperbesar mozaik, bukan halaman.
  useEffect(() => {
    const el = bingkai.current;
    if (!el) return;
    const cegah = (e: Event) => e.preventDefault();
    const gulir = (e: WheelEvent) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      const u = ukuran();
      terapkan(zoomDi(tRef.current, tRef.current.s * Math.exp(-e.deltaY / 200), { x: e.clientX - u.kiri, y: e.clientY - u.atas }, u.lebar, u.tinggi));
    };
    el.addEventListener("gesturestart", cegah);
    el.addEventListener("gesturechange", cegah);
    el.addEventListener("wheel", gulir, { passive: false });
    return () => {
      el.removeEventListener("gesturestart", cegah);
      el.removeEventListener("gesturechange", cegah);
      el.removeEventListener("wheel", gulir);
    };
  }, []);

  const turun = (e: PointerEventReact<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const p = lokal(e);
    jari.current.set(e.pointerId, p);
    if (jari.current.size === 1) {
      ketuk.current = { p, batal: false };
      awalGeser.current = { t: tRef.current, p };
    } else if (jari.current.size === 2) {
      if (ketuk.current) ketuk.current.batal = true;
      awalCubit.current = { t: tRef.current, ...duaJari() };
    }
  };
  const gerak = (e: PointerEventReact<HTMLDivElement>) => {
    if (!jari.current.has(e.pointerId)) return;
    const p = lokal(e);
    jari.current.set(e.pointerId, p);
    const u = ukuran();
    if (jari.current.size >= 2 && awalCubit.current) {
      const d = duaJari();
      terapkan(cubit(awalCubit.current, d.jarak, d.tengah, u.lebar, u.tinggi));
      return;
    }
    const g = awalGeser.current;
    if (!g) return;
    const dx = p.x - g.p.x;
    const dy = p.y - g.p.y;
    if (ketuk.current && Math.hypot(dx, dy) > 8) ketuk.current.batal = true;
    if (g.t.s > 1) terapkan(batasi({ s: g.t.s, x: g.t.x + dx, y: g.t.y + dy }, u.lebar, u.tinggi));
  };
  const lepas = (e: PointerEventReact<HTMLDivElement>, batal: boolean) => {
    if (!jari.current.has(e.pointerId)) return;
    jari.current.delete(e.pointerId);
    if (jari.current.size === 1) {
      // Satu jari tersisa sesudah mencubit: lanjut geser dari posisi sekarang.
      awalCubit.current = null;
      awalGeser.current = { t: tRef.current, p: [...jari.current.values()][0] };
      return;
    }
    if (jari.current.size > 0) return;
    const k = ketuk.current;
    ketuk.current = null;
    awalGeser.current = null;
    awalCubit.current = null;
    if (batal || !k || k.batal) return;
    const u = ukuran();
    onKotak(kotakDiTitik(k.p, tRef.current, u.lebar, u.tinggi));
  };

  const zoomTengah = (faktor: number) => {
    const u = ukuran();
    terapkan(zoomDi(tRef.current, tRef.current.s * faktor, { x: u.lebar / 2, y: u.tinggi / 2 }, u.lebar, u.tinggi));
  };
  const tekan = (e: KeyboardEventReact<HTMLDivElement>) => {
    const u = ukuran();
    const langkah = 48;
    const geser: Record<string, [number, number]> = { ArrowLeft: [langkah, 0], ArrowRight: [-langkah, 0], ArrowUp: [0, langkah], ArrowDown: [0, -langkah] };
    if (geser[e.key] && tRef.current.s > 1) {
      e.preventDefault();
      const [dx, dy] = geser[e.key];
      terapkan(batasi({ ...tRef.current, x: tRef.current.x + dx, y: tRef.current.y + dy }, u.lebar, u.tinggi));
    } else if (e.key === "+" || e.key === "=") {
      e.preventDefault();
      zoomTengah(1.5);
    } else if (e.key === "-") {
      e.preventDefault();
      zoomTengah(1 / 1.5);
    }
  };

  const persen = Math.round(t.s * 100);
  return (
    <>
      <div
        ref={bingkai} className={gabung(s.bingkai, bingkaiKelas)} tabIndex={0} role="group" aria-roledescription="mozaik"
        aria-label={`${T.labelPenampil}. ${T.ukuran(persen)}`}
        onPointerDown={turun} onPointerMove={gerak} onPointerUp={(e) => lepas(e, false)} onPointerCancel={(e) => lepas(e, true)} onKeyDown={tekan}
      >
        <div className={s.lapisZoom} style={{ transform: `translate(${t.x}px, ${t.y}px) scale(${t.s})`, "--balik": 1 / t.s } as CSSProperties}>
          {children}
        </div>
      </div>
      <div className={s.kendali}>
        <p className={gabung(teks.bodyS, s.redup)}>{T.petunjukZoom}</p>
        <div className={s.tombolZoom} role="group" aria-label={T.ukuranMozaik}>
          <button type="button" aria-label={T.perkecil} disabled={t.s <= 1} onClick={() => zoomTengah(1 / 1.5)}><Ikon nama="minus" /></button>
          <button type="button" aria-label={T.perbesar} disabled={t.s >= SKALA_MAKS} onClick={() => zoomTengah(1.5)}><Ikon nama="plus" /></button>
        </div>
      </div>
    </>
  );
}

/** Lembar satu foto mozaik: dibuka dari ketukan kotak. */
function LembarFotoKotak({ foto, onTutup }: { foto: FotoKotak; onTutup: () => void }) {
  const nama = cariOrang(foto.penulis).panggilan;
  return (
    <LembarMomen terbuka onTutup={onTutup} judul={foto.fotoku ? T.fotomuDiMozaik : T.fotoDari(nama)}>
      <div className={s.lembarFoto}>
        <img src={foto.foto} alt={T.fotoDari(nama)} width={358} height={268} />
        <p className={gabung(teks.bodyS, s.redup)}>{foto.waktu ? `${nama} · ${foto.waktu}` : nama}</p>
        {foto.pos ? <TombolTautan varian="secondary" penuh href={app(RUTE.pos(foto.pos))}>{T.bukaDiMomen}</TombolTautan> : null}
      </div>
    </LembarMomen>
  );
}

type Varian = "berjalan" | "belum-ada" | "lengkap";

function LayarMozaik({ varian, ditandaiAwal = false }: { varian: Varian; ditandaiAwal?: boolean }) {
  const [ditandai, setDitandai] = useState(ditandaiAwal);
  const [dibuka, setDibuka] = useState<FotoKotak | null>(null);
  const toast = useToast();
  const lengkap = varian === "lengkap";
  const bukaKotak = (k: { kolom: number; baris: number } | null) => {
    if (!k) return;
    if (!kotakTerisi(k.kolom, k.baris, lengkap)) { toast(T.kotakKosong, "info"); return; }
    setDibuka(fotoKotak(k.kolom, k.baris));
  };
  const fotoku = varian === "belum-ada" ? 0 : MOZAIK.fotoku;
  const gambar = lengkap ? MOZAIK.gambarLengkap : MOZAIK.gambar;
  const altGambar = lengkap
    ? `Mozaik WAM 2026 lengkap dari ${ribuan(MOZAIK.target)} foto, membentuk tulisan Shaping Tomorrow`
    : `Mozaik WAM 2026, ${ribuan(MOZAIK.terkumpul)} dari ${ribuan(MOZAIK.target)} foto. Kotak terisi dari bawah ke atas, membentuk tulisan Shaping Tomorrow`;

  return (
    <div className={s.layar}>
      <Bilah judul={T.judul} kembaliKe={app(RUTE_GALERI)} atas />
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

      <PenampilMozaik bingkaiKelas={lengkap ? s.bingkaiLengkap : ""} onKotak={bukaKotak}>
        <img src={gambar} alt={altGambar} width={358} height={358} fetchPriority="high" draggable={false} />
        {!lengkap ? <KotakTerisi gambar={gambar} /> : null}
        {ditandai ? <Penanda /> : null}
      </PenampilMozaik>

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
      {dibuka ? <LembarFotoKotak foto={dibuka} onTutup={() => setDibuka(null)} /> : null}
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
      <Bilah judul={T.judul} kembaliKe={app(RUTE_GALERI)} aksi={Pengaturan} />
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
      <Bilah judul={T.judul} kembaliKe={app(RUTE_GALERI)} aksi={Pengaturan} />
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
