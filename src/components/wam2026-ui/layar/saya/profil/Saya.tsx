"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ChangeEvent, type ReactNode } from "react";
import { anggotaKelompok, cariKelompok, cariOrang } from "../../../data/orang";
import { RANI_PROFIL } from "../../../data/rani";
import { DIALOG_KELUAR, KEADAAN_SAYA, MENU_SAYA, PROFIL_BOD, SAYA_KEPALA, SHEET_FOTO_PROFIL, type BarisMenu, type PeranSaya } from "../../../data/saya";
import { teks } from "../../../theme/Tema";
import { Banner, Chip, Ikon, IkonTombol, KeadaanGalat, Sheet, Skeleton, Tombol, TombolTautan } from "../../../ui";
import type { PropsLayar } from "../../tipe";
import { RUTE, app } from "../../rute";
import { RP } from "../../peran/bersama/rute-peran";
import { IkonLokal } from "./ikon-lokal";
import { SheetKecil } from "./SheetKecil";
import s from "./profil.module.css";

/*
 * Tab Saya. Sumber: halaman 16 Pengaturan dan Saya.
 * [39934] Peserta (Rani), [40061] Panitia (Galih), [40200] BOD (Pak Surya), [40331] Memuat, [40396] Offline,
 * [40527] Galat, [40561] Sheet Foto profil, [40699] Dialog Keluar.
 * Latar frame sheet dan dialog di desain masih memakai susunan Saya lama (baris Mozaik, Misi, Jejak karbon);
 * di sini sheet dan dialog dibuka di atas susunan Saya terbaru.
 */

export type KeadaanSaya = "normal" | "memuat" | "offline" | "galat" | "foto-profil" | "keluar";

/** Tujuan tiap baris menu. Baris tanpa tujuan (Keluar) membuka dialog. */
const TUJUAN: Record<string, string> = {
  kamar: app(RUTE.kamar),
  perjalanan: app(RUTE.perjalanan),
  panduan: app(RUTE.panduan),
  peta: app(RUTE.peta),
  "kondisi-batu": app(RUTE.kondisiBatu),
  klasemen: app(RUTE.klasemen),
  notifikasi: app(RUTE.notifikasi),
  bantuan: app(RUTE.bantuan),
  "alat-panitia": app(RUTE.panitia),
  kelompok: app(RP.kelompok),
  "data-bod": app(RP.dataBod),
};

type KartuKecil = { label: string; nilai: string; sub: string; href: string };

const subKelompok = (id: Parameters<typeof anggotaKelompok>[0]) => `${anggotaKelompok(id).length} orang`;

type Profil = {
  nama: string;
  inisial: string;
  sub: string;
  lencana?: string;
  /** Dua kartu kecil berdampingan, susunan sama (label, nilai, sub) supaya simetris. */
  kiri: KartuKecil;
  kanan: KartuKecil;
  /** Info baris Kamar, mis. "Lantai 3 · 2 orang". */
  subKamar?: string;
};

function profilUntuk(peran: PeranSaya): Profil {
  if (peran === "bod") {
    const o = cariOrang(PROFIL_BOD.orang);
    // [40200] Kartu DATA BOD dan KEHADIRAN menggantikan Kelompokku dan Teman sekamar.
    return {
      nama: o.nama, inisial: o.inisial, sub: PROFIL_BOD.sub, lencana: PROFIL_BOD.lencana,
      kiri: { label: "DATA BOD", nilai: "Skor game", sub: "Lihat semua skor", href: app(RP.bodSkor) },
      kanan: { label: "KEHADIRAN", nilai: "Per sesi", sub: "Lihat daftar hadir", href: app(RP.bodKehadiran) },
    };
  }
  if (peran === "panitia") {
    // [40061] Koordinator Galih: CARBON, Kamar 318 bersama Reza.
    const o = cariOrang("galih");
    const kamar = o.kamar ?? "";
    return {
      nama: o.nama, inisial: o.inisial, sub: `${o.seksi} · Divisi ${o.departemen}`,
      kiri: { label: SAYA_KEPALA.labelKelompokku, nilai: o.kelompok ? cariKelompok(o.kelompok).nama : "", sub: o.kelompok ? subKelompok(o.kelompok) : "", href: app(RUTE.kelompok) },
      kanan: { label: SAYA_KEPALA.labelTemanSekamar, nilai: `Kamar ${kamar}`, sub: o.temanSekamar ? cariOrang(o.temanSekamar).panggilan : "", href: app(RUTE.kamar) },
      subKamar: `Lantai ${kamar.charAt(0)} · 2 orang`,
    };
  }
  const o = cariOrang(RANI_PROFIL.orang);
  return {
    nama: o.nama, inisial: o.inisial, sub: RANI_PROFIL.jabatanTampil,
    kiri: { label: SAYA_KEPALA.labelKelompokku, nilai: cariKelompok(RANI_PROFIL.kelompok).nama, sub: subKelompok(RANI_PROFIL.kelompok), href: app(RUTE.kelompok) },
    kanan: { label: SAYA_KEPALA.labelTemanSekamar, nilai: `Kamar ${RANI_PROFIL.kamar}`, sub: cariOrang(RANI_PROFIL.temanSekamar).panggilan, href: app(RUTE.kamar) },
  };
}

function KepalaSaya() {
  return (
    <>
      <div className={s.labelKepala}><span className={teks.kicker}>{SAYA_KEPALA.label}</span></div>
      <div className={s.bilah}>
        <h1 className={teks.displayM}>{SAYA_KEPALA.judul}</h1>
        <IkonTombol ikon="gear-six" label="Pengaturan" href={app(RUTE.pengaturan)} />
      </div>
      <div className={s.garisKepala} aria-hidden />
    </>
  );
}

function IsiBaris({ b, subKamar }: { b: BarisMenu; subKamar?: string }) {
  const sub = b.id === "kamar" && subKamar ? subKamar : b.sub;
  return (
    <>
      {b.id === "data-bod" ? <IkonLokal nama="shield-check" /> : <Ikon nama={b.ikon} />}
      <span className={s.barisTeks}>
        <span className={teks.title}>{b.label}</span>
        {sub ? <span className={`${teks.bodyS} ${s.redup}`}>{sub}</span> : null}
      </span>
      {b.bahaya ? null : (
        <span className={s.barisNilai}>
          {b.nilai ? <span className={teks.bodyS}>{b.nilai}</span> : null}
          <Ikon nama="caret-right" className={s.panah} />
        </span>
      )}
    </>
  );
}

function Menu({ peran, subKamar, onKeluar }: { peran: PeranSaya; subKamar?: string; onKeluar: () => void }) {
  return (
    <>
      {MENU_SAYA[peran].map((bagian, i) => {
        const daftar = (
          <div className={s.daftar}>
            {bagian.baris.map((b) =>
              b.bahaya ? (
                <button key={b.id} type="button" className={`${s.baris} ${s.barisBahaya}`} onClick={onKeluar}>
                  <IsiBaris b={b} />
                </button>
              ) : (
                <Link key={b.id} href={TUJUAN[b.id] ?? app(RUTE.saya)} className={s.baris}>
                  <IsiBaris b={b} subKamar={subKamar} />
                </Link>
              ),
            )}
          </div>
        );
        if (!bagian.judul) return <nav key={i} aria-label={bagian.baris.map((b) => b.label).join(", ")}>{daftar}</nav>;
        return (
          <nav key={i} className={s.grup} aria-label={bagian.judul}>
            <p className={`${teks.kicker} ${s.redup}`}>{bagian.judul}</p>
            {daftar}
          </nav>
        );
      })}
    </>
  );
}

function SayaMemuat() {
  return (
    <div className={s.skelDaftar} role="status" aria-label="Memuat profil dan menu">
      {[0, 1].map((i) => (
        <div key={i} className={s.skelKartu}>
          <Skeleton lebar={80} batang />
          <Skeleton lebar={160} tinggi={32} />
          <Skeleton lebar={240} batang />
        </div>
      ))}
      {[0, 1, 2, 3, 4].map((i) => (
        <div key={i} className={s.skelBaris}>
          <Skeleton lebar={40} tinggi={40} bulat />
          <div className={s.skelTeks}>
            <Skeleton lebar={160} batang />
            <Skeleton lebar={100} batang />
          </div>
        </div>
      ))}
    </div>
  );
}

function Kerangka({ children }: { children: ReactNode }) {
  return <div className={s.halaman}>{children}</div>;
}

function Saya({ peran, keadaan = "normal" }: { peran: PeranSaya; keadaan?: KeadaanSaya }) {
  const router = useRouter();
  const [sheetFoto, setSheetFoto] = useState(keadaan === "foto-profil");
  const [dialogKeluar, setDialogKeluar] = useState(keadaan === "keluar");
  const [foto, setFoto] = useState<string | null>(peran === "peserta" ? RANI_PROFIL.fotoProfil : null);
  const kamera = useRef<HTMLInputElement>(null);
  const galeri = useRef<HTMLInputElement>(null);
  const p = profilUntuk(peran);

  useEffect(() => () => { if (foto?.startsWith("blob:")) URL.revokeObjectURL(foto); }, [foto]);

  if (keadaan === "galat") {
    return (
      <div className={s.galat}>
        <div className={s.galatKartu}>
          <KeadaanGalat
            judul={KEADAAN_SAYA.galatJudul}
            isi={KEADAAN_SAYA.galatIsi}
            aksi={<TombolTautan href={app(RUTE.saya)}>{KEADAAN_SAYA.galatCoba}</TombolTautan>}
          />
        </div>
        <TombolTautan href={app(RUTE.beranda)} varian="quiet">{KEADAAN_SAYA.galatBeranda}</TombolTautan>
      </div>
    );
  }

  if (keadaan === "memuat") {
    return (
      <Kerangka>
        <KepalaSaya />
        <SayaMemuat />
      </Kerangka>
    );
  }

  const pilihFoto = (e: ChangeEvent<HTMLInputElement>) => {
    const berkas = e.target.files?.[0];
    if (berkas) setFoto(URL.createObjectURL(berkas));
    e.target.value = "";
    setSheetFoto(false);
  };

  const avatar = (
    <span className={s.avatarBesar} role="img" aria-label={p.nama}>
      {foto ? <img src={foto} alt="" width={64} height={64} /> : p.inisial}
    </span>
  );

  return (
    <Kerangka>
      <KepalaSaya />
      {keadaan === "offline" ? <Banner jenis="offline">{KEADAAN_SAYA.offline}</Banner> : null}

      <section className={s.profil} aria-label="Profil">
        {avatar}
        <div className={s.profilTeks}>
          <h2 className={`${teks.heading1} ${s.profilNama}`}>{p.nama}</h2>
          <p className={`${teks.titleS} ${s.profilSub}`}>{p.sub}</p>
          {p.lencana ? <Chip nada="primary">{p.lencana}</Chip> : null}
        </div>
        <button type="button" className={s.tombolKamera} aria-label="Ganti foto profil" onClick={() => setSheetFoto(true)}>
          <Ikon nama="camera" />
        </button>
      </section>

      <div className={s.pasangan}>
        {[p.kiri, p.kanan].map((k) => (
          <Link key={k.label} href={k.href} className={s.kartuKecil}>
            <span className={`${teks.kicker} ${s.labelMerah}`}>{k.label}</span>
            <span className={teks.heading1}>{k.nilai}</span>
            <span className={`${teks.bodyS} ${s.redup} ${s.subKartuKecil}`}>{k.sub}</span>
          </Link>
        ))}
      </div>

      <Menu peran={peran} subKamar={p.subKamar} onKeluar={() => setDialogKeluar(true)} />

      <input ref={kamera} className={s.berkas} type="file" accept="image/*" capture="user" tabIndex={-1} aria-hidden onChange={pilihFoto} />
      <input ref={galeri} className={s.berkas} type="file" accept="image/*" tabIndex={-1} aria-hidden onChange={pilihFoto} />

      <SheetKecil terbuka={sheetFoto} onTutup={() => setSheetFoto(false)} judul={SHEET_FOTO_PROFIL.judul}>
        <div className={s.sheetProfil}>
          <span className={s.avatarBesar} style={{ width: 44, height: 44 }} aria-hidden>
            {foto ? <img src={foto} alt="" width={44} height={44} /> : p.inisial}
          </span>
          <span className={s.sheetProfilTeks}>
            <span className={teks.title}>{p.nama}</span>
            <span className={`${teks.bodyS} ${s.redup}`}>{p.sub}</span>
          </span>
        </div>
        <div className={s.daftar}>
          <button type="button" className={s.baris} onClick={() => kamera.current?.click()}>
            <Ikon nama="camera" />
            <span className={`${teks.title} ${s.barisTeks}`}>{SHEET_FOTO_PROFIL.pilihan[0]}</span>
          </button>
          <button type="button" className={s.baris} onClick={() => galeri.current?.click()}>
            <Ikon nama="images" />
            <span className={`${teks.title} ${s.barisTeks}`}>{SHEET_FOTO_PROFIL.pilihan[1]}</span>
          </button>
          <button type="button" className={`${s.baris} ${s.barisHapus}`} onClick={() => { setFoto(null); setSheetFoto(false); }}>
            <Ikon nama="trash" />
            <span className={`${teks.title} ${s.barisTeks}`}>{SHEET_FOTO_PROFIL.pilihan[2]}</span>
          </button>
        </div>
      </SheetKecil>

      <Sheet
        terbuka={dialogKeluar}
        onTutup={() => setDialogKeluar(false)}
        judul={DIALOG_KELUAR.judul}
        varian="konfirmasi"
        aksi={
          <>
            <Tombol penuh onClick={() => router.push(app(RUTE.masuk))}>{DIALOG_KELUAR.ya}</Tombol>
            <Tombol penuh varian="quiet" onClick={() => setDialogKeluar(false)}>{DIALOG_KELUAR.batal}</Tombol>
          </>
        }
      >
        <p className={`${teks.bodyM} ${s.redup}`}>{DIALOG_KELUAR.isi}</p>
      </Sheet>
    </Kerangka>
  );
}

/* Satu komponen per entri registri. */
export const SayaPeserta = (_: PropsLayar) => <Saya peran="peserta" />;
export const SayaPanitia = (_: PropsLayar) => <Saya peran="panitia" />;
export const SayaBod = (_: PropsLayar) => <Saya peran="bod" />;
export const SayaMemuatLayar = (_: PropsLayar) => <Saya peran="peserta" keadaan="memuat" />;
export const SayaOffline = (_: PropsLayar) => <Saya peran="peserta" keadaan="offline" />;
export const SayaGalat = (_: PropsLayar) => <Saya peran="peserta" keadaan="galat" />;
export const SayaFotoProfil = (_: PropsLayar) => <Saya peran="peserta" keadaan="foto-profil" />;
export const SayaKeluar = (_: PropsLayar) => <Saya peran="peserta" keadaan="keluar" />;
