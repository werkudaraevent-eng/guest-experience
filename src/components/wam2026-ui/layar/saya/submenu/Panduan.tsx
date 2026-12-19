"use client";

import Link from "next/link";
import { LAYAR_PANDUAN, PANDUAN, type Panduan as TPanduan } from "../../../data/saya";
import { RANI_KAMAR } from "../../../data/rani";
import { teks } from "../../../theme/Tema";
import { Chip, Ikon, KeadaanKosong, Tombol, TombolTautan, type IconName, useToast } from "../../../ui";
import { RUTE, app } from "../../rute";
import type { PropsLayar } from "../../tipe";
import { BannerIkon, Bilah, KosongKartu } from "./bersama";
import s from "./submenu.module.css";

/*
 * Panduan (desain 15): 36440 Daftar, 36652 Belum ada panduan panitia, 36696 Offline, 36789 Menunggu pembaruan,
 * isi 36519 Denah venue, 36554 Hotel dan fasilitas, 36586 Dress code, 36618 Tata tertib.
 * Jejak karbon (Pelatihan) membuka layar Jejak karbon milik area momen.
 */

export type KeadaanPanduan = "normal" | "belum-ada-panitia" | "offline" | "menunggu";

const IKON: Record<string, IconName> = {
  "jejak-karbon": "graduation-cap",
  "denah-venue": "map-trifold",
  "hotel-fasilitas": "buildings",
  "dress-code": "t-shirt",
  "tata-tertib": "clipboard-text",
};

const hrefPanduan = (p: TPanduan) => (p.id === "jejak-karbon" ? app(RUTE.jejakKarbon) : app(`${RUTE.panduan}/${p.id}`));

function BarisPanduan({ p, offline }: { p: TPanduan; offline: boolean }) {
  return (
    <Link href={hrefPanduan(p)} className={s.barisPanduan}>
      <span className={s.lingkarIkon} aria-hidden><Ikon nama={IKON[p.id] ?? "file-text"} /></span>
      <span className={s.barisPanduanTeks}>
        <span className={teks.title}>{p.judul}</span>
        <span className={`${teks.bodyS} ${s.redup}`}>{p.sub}</span>
        {offline ? <span className={s.chipOffline}><Chip nada="sukses">{LAYAR_PANDUAN.tersediaOffline}</Chip></span> : null}
      </span>
      <Ikon nama="caret-right" className={s.panah} />
    </Link>
  );
}

export function DaftarPanduan({ keadaan = "normal" }: PropsLayar & { keadaan?: KeadaanPanduan }) {
  const pelatihan = PANDUAN.filter((p) => p.kelompok === "pelatihan");
  const panitia = PANDUAN.filter((p) => p.kelompok === "panitia");
  const offline = keadaan === "offline";
  return (
    <div className={s.layar}>
      <Bilah judul={LAYAR_PANDUAN.judul} kembaliKe={app(RUTE.saya)} />
      {offline ? <BannerIkon nada="peringatan" ikon="wifi-slash">Offline. Data terakhir {RANI_KAMAR.dataTerakhir}.</BannerIkon> : null}
      <h2 className={`${teks.kicker} ${s.redup}`}>{LAYAR_PANDUAN.labelPelatihan}</h2>
      <nav className={s.kartuDaftar} aria-label={LAYAR_PANDUAN.labelPelatihan}>
        {pelatihan.map((p) => <BarisPanduan key={p.id} p={p} offline={offline} />)}
      </nav>
      {keadaan === "menunggu" ? (
        <KosongKartu ikon="hourglass-medium" judul={LAYAR_PANDUAN.menungguJudul} isi={LAYAR_PANDUAN.menungguIsi} />
      ) : keadaan === "belum-ada-panitia" ? null : (
        <nav className={s.kartuDaftar} aria-label="Panduan dari panitia">
          {panitia.map((p) => <BarisPanduan key={p.id} p={p} offline={offline} />)}
        </nav>
      )}
    </div>
  );
}

export const PanduanBelumAdaPanitia = (p: PropsLayar) => <DaftarPanduan {...p} keadaan="belum-ada-panitia" />;
export const PanduanOffline = (p: PropsLayar) => <DaftarPanduan {...p} keadaan="offline" />;
export const PanduanMenunggu = (p: PropsLayar) => <DaftarPanduan {...p} keadaan="menunggu" />;

/** Isi satu panduan dari panitia. `param.id` = id di data PANDUAN. */
export function IsiPanduan({ param }: PropsLayar) {
  const toast = useToast();
  const p = PANDUAN.find((x) => x.id === param.id && x.kelompok === "panitia");
  const kembali = app(RUTE.panduan);
  if (!p) {
    return (
      <div className={s.layar}>
        <Bilah judul={LAYAR_PANDUAN.judul} kembaliKe={kembali} />
        <KeadaanKosong
          ikon="file-text"
          judul="Panduan tidak ditemukan"
          isi="Pilih panduan lain dari daftar."
          aksi={<TombolTautan href={kembali} varian="secondary">Ke daftar panduan</TombolTautan>}
        />
      </div>
    );
  }
  return (
    <div className={s.layar}>
      <Bilah judul={LAYAR_PANDUAN.judul} kembaliKe={kembali} />
      <article className={s.paragraf}>
        <h2 className={s.judulPanduan}>{p.judul}</h2>
        {p.id === "denah-venue" ? (
          <div className={s.denah} role="img" aria-label="Tempat denah venue, belum diunggah panitia">
            <Ikon nama="map-trifold" ukuran={40} />
          </div>
        ) : null}
        {(p.isi ?? []).map((t) => <p key={t} className={teks.bodyM}>{t}</p>)}
        {p.tombol ? (
          <Tombol varian="secondary" penuh onClick={() => toast("Berkas tata tertib belum diunggah di versi demo.", "info")}>{p.tombol}</Tombol>
        ) : null}
      </article>
    </div>
  );
}

const IsiDengan = (id: string) => {
  const K = (p: PropsLayar) => <IsiPanduan {...p} param={{ ...p.param, id }} />;
  K.displayName = `IsiPanduan(${id})`;
  return K;
};
export const PanduanDenahVenue = IsiDengan("denah-venue");
export const PanduanHotelFasilitas = IsiDengan("hotel-fasilitas");
export const PanduanDressCode = IsiDengan("dress-code");
export const PanduanTataTertib = IsiDengan("tata-tertib");
