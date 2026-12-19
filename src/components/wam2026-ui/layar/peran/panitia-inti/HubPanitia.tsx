"use client";

import Link from "next/link";
import { HUB_PANITIA } from "../../../data/peran";
import { sesiSekarang } from "../../../data/keadaan";
import { useDemo } from "../../../shell/Demo";
import { Banner, Ikon, Skeleton, TombolTautan, type IconName } from "../../../ui";
import { RUTE, app } from "../../rute";
import { RP } from "../bersama/rute-peran";
import { BarisTautan, Bilah, IkonBulat } from "./Bagian";
import s from "./panitia-inti.module.css";

/*
 * Frame 47681 "Panitia · Hub" dan variannya: 47802 sepi (tanpa yang berjalan), 47883 memuat, 47922 offline,
 * 48047 bukan panitia (halaman tidak ditemukan). Peserta yang membuka /panitia mendapat layar 48047.
 */

export type KeadaanHub = "biasa" | "sepi" | "memuat" | "offline";

const MENU: Record<string, { ikon: IconName; href: string }> = {
  "Rundown live": { ikon: "calendar-blank", href: RP.rundown },
  Absen: { ikon: "user-focus", href: RP.absen },
  Pengumuman: { ikon: "megaphone", href: RP.pengumuman },
  Moderasi: { ikon: "warning", href: RP.moderasi },
  Kelompok: { ikon: "users-three", href: RP.kelompok },
  "Jejak karbon": { ikon: "leaf", href: RP.karbon },
  "Game dan misi": { ikon: "trophy", href: RP.gameMisi },
};

const PERHATIAN: { ikon: IconName; href: string }[] = [
  { ikon: "warning", href: RP.moderasi },
  { ikon: "check-circle", href: RP.absen },
];

function KartuKelola() {
  return (
    <section className={s.kartu} aria-labelledby="judul-kelola">
      <h2 id="judul-kelola" className={s.kepalaKartu}>Kelola</h2>
      <div className={s.pintasan}>
        {HUB_PANITIA.menu.map((m) => {
          const tujuan = MENU[m.judul];
          return (
            <Link key={m.judul} href={app(tujuan.href)} className={s.ubin} data-lebar={m.judul === "Game dan misi" ? "penuh" : undefined}>
              <span className={s.ubinAtas}>
                <IkonBulat ikon={tujuan.ikon} nada="primary" />
                {m.lencana ? <span className={s.lencana} aria-label={`${m.lencana} perlu ditangani`}>{m.lencana}</span> : null}
              </span>
              <span className={s.teksJudul}>{m.judul}</span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

function HubMemuat() {
  return (
    <section className={s.kartu} role="status" aria-label="Memuat Alat panitia" data-isi="memuat">
      <Skeleton lebar={110} tinggi={16} batang lembut />
      <div className={s.pintasanMemuat}>
        {[0, 1, 2, 3].map((i) => <Skeleton key={i} tinggi={88} lembut />)}
      </div>
    </section>
  );
}

/** Frame 48047: orang tanpa peran panitia membuka Alat panitia. */
export function BukanPanitia() {
  const t = HUB_PANITIA.bukanPanitia;
  return (
    <div className={s.layar}>
      <Bilah judul="WAM" />
      <section className={s.kosong} data-jarak="lega">
        <span className={s.kosongIkon} aria-hidden><Ikon nama="magnifying-glass" ukuran={28} /></span>
        <h2 className={s.kosongJudul}>{t.judul}</h2>
        <p className={s.kosongIsi}>{t.teks}</p>
      </section>
      <TombolTautan href={app(RUTE.beranda)} varian="secondary" penuh>{t.aksi}</TombolTautan>
    </div>
  );
}

export function HubPanitia({ awal = "biasa" }: { awal?: KeadaanHub }) {
  const { peran, keadaan } = useDemo();
  if (peran === "peserta") return <BukanPanitia />;
  const h = HUB_PANITIA;
  const sekarang = awal === "sepi" ? undefined : sesiSekarang(keadaan);
  const sedang =
    sekarang && sekarang.id === h.sedangBerjalan.sesi
      ? h.sedangBerjalan
      : sekarang
        ? { sesi: sekarang.id, judul: sekarang.judul, keterangan: `${sekarang.mulai}${sekarang.selesai ? `-${sekarang.selesai}` : ""} · ${sekarang.tempat}` }
        : undefined;

  return (
    <div className={s.layar}>
      <Bilah judul={h.judul} />
      {awal === "memuat" ? (
        <HubMemuat />
      ) : (
        <>
          {awal === "offline" ? <Banner jenis="offline">{h.offline}</Banner> : null}
          {sedang ? (
            <section className={s.kartu} aria-labelledby="judul-berjalan">
              <div className={s.kepalaKartu}>
                <h2 id="judul-berjalan">Sedang berjalan</h2>
                <span className={s.titikJalan} aria-label="Sedang berlangsung" role="img" />
              </div>
              <BarisTautan href={app(RP.rundown)} ikon="clock" judul={sedang.judul} keterangan={sedang.keterangan} />
            </section>
          ) : null}
          {awal !== "sepi" ? (
            <section className={s.kartu} aria-labelledby="judul-perhatian">
              <h2 id="judul-perhatian" className={s.kepalaKartu}>Perlu perhatian</h2>
              <div className={s.daftar}>
                {h.perluPerhatian.map((p, i) => (
                  <BarisTautan key={p.judul} href={app(PERHATIAN[i].href)} ikon={PERHATIAN[i].ikon} nada="peringatan" judul={p.judul} keterangan={p.keterangan} />
                ))}
              </div>
            </section>
          ) : null}
          <KartuKelola />
        </>
      )}
    </div>
  );
}

export const Hub = () => <HubPanitia />;
export const HubSepi = () => <HubPanitia awal="sepi" />;
export const HubMemuatLayar = () => <HubPanitia awal="memuat" />;
export const HubOffline = () => <HubPanitia awal="offline" />;
