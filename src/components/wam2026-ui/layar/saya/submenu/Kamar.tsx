"use client";

import { useCallback, useEffect, useState } from "react";
import { cariOrang } from "../../../data/orang";
import { PROFIL_TEMAN_SEKAMAR, RANI_ID, RANI_KAMAR } from "../../../data/rani";
import { KONTAK, LAYAR_KAMAR, NOMOR_BELUM_ADA } from "../../../data/saya";
import { teks } from "../../../theme/Tema";
import { Avatar, Ikon, KeadaanKosong, Tombol } from "../../../ui";
import { RUTE, app } from "../../rute";
import type { PropsLayar } from "../../tipe";
import { BannerIkon, Bilah, IsiKontak, Memuat, OrangRingkas, SheetTutup, SkelBaris, SkelKartu } from "./bersama";
import s from "./submenu.module.css";

/*
 * Kamar (desain 15): 34958 Normal, 35029 Belum diterbitkan, 35068 Memuat, 35119 Offline,
 * sheet Profil teman sekamar 35194 Terisi, 35299 Memuat, 35399 Gagal, 35490 Belum mengisi,
 * sheet Bantuan kamar 35582 dan 35680 Nomor belum ada.
 */

export type KeadaanKamar = "normal" | "belum" | "memuat" | "offline";
export type KeadaanProfil = "terisi" | "memuat" | "gagal" | "belum";
type Sheet = null | "profil" | "bantuan";

type Props = PropsLayar & {
  keadaan?: KeadaanKamar;
  sheetAwal?: Sheet;
  profilAwal?: KeadaanProfil;
  nomorAda?: boolean;
};

function IsiProfil({ keadaan, onCoba }: { keadaan: KeadaanProfil; onCoba: () => void }) {
  const teman = cariOrang(PROFIL_TEMAN_SEKAMAR.orang);
  const info = teman.departemen ?? "";
  return (
    <>
      <OrangRingkas id={teman.id} info={info} />
      {keadaan === "memuat" ? (
        <Memuat label="Memuat profil teman sekamar">
          <SkelKartu />
          <SkelBaris />
          <SkelBaris />
        </Memuat>
      ) : keadaan === "gagal" ? (
        <BannerIkon nada="galat" ikon="warning-circle">
          <span className={s.bannerAksi}>
            <span>{LAYAR_KAMAR.profilGagal}</span>
            <button type="button" className={s.tautanAksi} onClick={onCoba}>Coba lagi</button>
          </span>
        </BannerIkon>
      ) : keadaan === "belum" ? (
        <section className={s.kosongKartu}>
          <span className={s.lingkar72} aria-hidden><Ikon nama="user" ukuran={32} /></span>
          <h3 className={s.kosongJudul}>{LAYAR_KAMAR.profilBelumJudul}</h3>
          <p className={`${teks.bodyS} ${s.redup}`}>{LAYAR_KAMAR.profilBelumIsi}</p>
        </section>
      ) : (
        <>
          <section className={s.kartuTokoh}>
            <p className={`${teks.kicker} ${s.kicker}`}>{LAYAR_KAMAR.labelKartuTokoh}</p>
            <p className={teks.heading2}>{PROFIL_TEMAN_SEKAMAR.kartuTokoh.nama}</p>
            <p className={`${teks.bodyS} ${s.redup}`}>{PROFIL_TEMAN_SEKAMAR.kartuTokoh.sub}</p>
          </section>
          <section className={s.kenalan} aria-label="Kenalan">
            <p className={`${teks.kicker} ${s.redup}`}>{LAYAR_KAMAR.labelKenalan}</p>
            {PROFIL_TEMAN_SEKAMAR.kenalan.map((k) => (
              <div key={k.tanya} className={s.tanyaJawab}>
                <p className={`${teks.bodyS} ${s.redup}`}>{k.tanya}</p>
                <p className={`${teks.title} ${s.jawaban}`}>
                  {k.jawab.split(" / ").map((j) => <span key={j}>{j}</span>)}
                </p>
              </div>
            ))}
            <p className={`${teks.bodyS} ${s.redup}`}>{PROFIL_TEMAN_SEKAMAR.catatan}</p>
          </section>
        </>
      )}
    </>
  );
}

export function Kamar({ keadaan = "normal", sheetAwal = null, profilAwal = "terisi", nomorAda = true }: Props) {
  const [sheet, setSheet] = useState<Sheet>(sheetAwal);
  const [profil, setProfil] = useState<KeadaanProfil>(profilAwal);
  const tutup = useCallback(() => setSheet(null), []);

  // Coba lagi: profil dimuat ulang (data dummy selalu berhasil pada percobaan kedua).
  useEffect(() => {
    if (profil !== "memuat" || profilAwal === "memuat") return;
    const t = window.setTimeout(() => setProfil("terisi"), 700);
    return () => window.clearTimeout(t);
  }, [profil, profilAwal]);

  const kembali = app(RUTE.saya);

  if (keadaan === "belum") {
    return (
      <div className={s.layar}>
        <Bilah judul={LAYAR_KAMAR.judul} kembaliKe={kembali} />
        <KeadaanKosong ikon="key" judul={LAYAR_KAMAR.kosongJudul} isi={LAYAR_KAMAR.kosongIsi} />
      </div>
    );
  }

  if (keadaan === "memuat") {
    return (
      <div className={s.layar}>
        <Bilah judul={LAYAR_KAMAR.judul} kembaliKe={kembali} />
        <Memuat label="Memuat kamar">
          <SkelKartu />
          <SkelKartu />
          <SkelBaris />
          <SkelBaris />
          <SkelBaris />
        </Memuat>
      </div>
    );
  }

  const [idSaya, idTeman] = RANI_KAMAR.penghuni;
  const saya = cariOrang(idSaya);
  const teman = cariOrang(idTeman);

  return (
    <div className={s.layar}>
      <Bilah judul={LAYAR_KAMAR.judul} kembaliKe={kembali} />
      {keadaan === "offline" ? (
        <BannerIkon nada="peringatan" ikon="wifi-slash">Offline. Data terakhir {RANI_KAMAR.dataTerakhir}.</BannerIkon>
      ) : null}

      <section className={s.kartu} aria-label={RANI_KAMAR.judul}>
        <div className={s.judulKamar}>
          <div className={s.judulKamarTeks}>
            <h2 className={teks.heading1}>{RANI_KAMAR.judul}</h2>
            <p className={`${teks.bodyS} ${s.redup}`}>{RANI_KAMAR.sub}</p>
          </div>
          <span className={s.kotakIkon} aria-hidden><Ikon nama="key" /></span>
        </div>
      </section>

      <h2 className={`${teks.kicker} ${s.caption}`}>{LAYAR_KAMAR.labelPenghuni}</h2>
      <div className={s.kartuDaftar}>
        <div className={s.orang}>
          <Avatar inisial={saya.inisial} nama={saya.nama} ukuran={40} />
          <span className={s.orangTeks}>
            <span className={teks.title}>{saya.id === RANI_ID ? `${saya.nama} ${LAYAR_KAMAR.akhiranKamu}` : saya.nama}</span>
            <span className={`${teks.bodyS} ${s.redup}`}>{saya.departemen}</span>
          </span>
        </div>
        <button type="button" className={s.orang} onClick={() => setSheet("profil")} aria-haspopup="dialog" aria-label={`${teman.panggilan}, ${teman.departemen}. Buka ${LAYAR_KAMAR.judulProfilTeman.toLowerCase()}`}>
          <Avatar inisial={teman.inisial} nama={teman.panggilan} ukuran={40} />
          <span className={s.orangTeks}>
            <span className={teks.title}>{teman.panggilan}</span>
            <span className={`${teks.bodyS} ${s.redup}`}>{teman.departemen}</span>
          </span>
          <Ikon nama="caret-right" className={s.panah} />
        </button>
      </div>

      <div className={s.duaKolom}>
        <section className={s.kartuKecil}>
          <h2 className={`${teks.kicker} ${s.kicker}`}>{LAYAR_KAMAR.labelCheckIn}</h2>
          <p className={teks.title}>{RANI_KAMAR.checkIn}</p>
        </section>
        <section className={s.kartuKecil}>
          <h2 className={`${teks.kicker} ${s.kicker}`}>{LAYAR_KAMAR.labelCheckOut}</h2>
          <p className={teks.title}>{RANI_KAMAR.checkOut}</p>
        </section>
      </div>

      <Tombol varian="secondary" penuh onClick={() => setSheet("bantuan")} aria-haspopup="dialog">{LAYAR_KAMAR.tombolBantuan}</Tombol>

      <SheetTutup terbuka={sheet === "profil"} onTutup={tutup} judul={LAYAR_KAMAR.judulProfilTeman}>
        <IsiProfil keadaan={profil} onCoba={() => setProfil("memuat")} />
      </SheetTutup>
      <SheetTutup terbuka={sheet === "bantuan"} onTutup={tutup} judul={LAYAR_KAMAR.tombolBantuan}>
        <IsiKontak kontak={KONTAK.bantuanKamar} nomorAda={nomorAda} pesanNomorBelumAda={NOMOR_BELUM_ADA} />
      </SheetTutup>
    </div>
  );
}

export const KamarBelum = (p: PropsLayar) => <Kamar {...p} keadaan="belum" />;
export const KamarMemuat = (p: PropsLayar) => <Kamar {...p} keadaan="memuat" />;
export const KamarOffline = (p: PropsLayar) => <Kamar {...p} keadaan="offline" />;
export const KamarProfil = (p: PropsLayar) => <Kamar {...p} sheetAwal="profil" />;
export const KamarProfilMemuat = (p: PropsLayar) => <Kamar {...p} sheetAwal="profil" profilAwal="memuat" />;
export const KamarProfilGagal = (p: PropsLayar) => <Kamar {...p} sheetAwal="profil" profilAwal="gagal" />;
export const KamarProfilBelum = (p: PropsLayar) => <Kamar {...p} sheetAwal="profil" profilAwal="belum" />;
export const KamarBantuan = (p: PropsLayar) => <Kamar {...p} sheetAwal="bantuan" />;
export const KamarBantuanTanpaNomor = (p: PropsLayar) => <Kamar {...p} sheetAwal="bantuan" nomorAda={false} />;
