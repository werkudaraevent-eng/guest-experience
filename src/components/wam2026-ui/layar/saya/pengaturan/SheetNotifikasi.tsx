"use client";

import { useEffect, useState } from "react";
import { LAYAR_PENGATURAN } from "../../../data/saya";
import { teks } from "../../../theme/Tema";
import { Chip, Ikon, Switch, Tombol } from "../../../ui";
import { DaftarLangkah, SheetLokal } from "./SheetLokal";
import { SHEET_NOTIFIKASI as T } from "./teks";
import s from "./pengaturan.module.css";

/**
 * Keadaan sheet Notifikasi di HP:
 * belum-aktif [37690], aktif [37848], terkirim [38012], gagal [38180], hitung [38348], muncul [38513],
 * belum-dipasang [38859], ios-lama [39021], ditolak [41726].
 */
export type KeadaanNotif = "belum-aktif" | "aktif" | "terkirim" | "gagal" | "hitung" | "muncul" | "belum-dipasang" | "ios-lama" | "ditolak";

type Props = {
  terbuka: boolean;
  onTutup: () => void;
  keadaan: KeadaanNotif;
  onUbah: (k: KeadaanNotif) => void;
  /** Buka sheet Pasang ke layar utama. */
  onCaraPasang: () => void;
};

const BAGIAN_TES: KeadaanNotif[] = ["aktif", "terkirim", "gagal", "hitung", "muncul"];

export function SheetNotifikasi({ terbuka, onTutup, keadaan, onUbah, onCaraPasang }: Props) {
  const [detik, setDetik] = useState<number>(T.hitungDetik);

  // Tes dengan aplikasi ditutup: hitung mundur 8 detik, lalu tanya "Sudah muncul?".
  useEffect(() => {
    if (!terbuka || keadaan !== "hitung") return;
    let sisa: number = T.hitungDetik;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- hitung mundur tes dimulai ulang bersama timer-nya
    setDetik(sisa);
    const id = window.setInterval(() => {
      sisa -= 1;
      setDetik(sisa);
      if (sisa <= 0) {
        window.clearInterval(id);
        onUbah("muncul");
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [terbuka, keadaan, onUbah]);

  const perangkat = keadaan === "ios-lama" ? T.perangkatLama : LAYAR_PENGATURAN.perangkatContoh;

  return (
    <SheetLokal terbuka={terbuka} onTutup={onTutup} judul={T.judul}>
      <p className={`${s.perangkat} ${teks.bodyS}`}>
        <Ikon nama="device-mobile" />
        <span>{perangkat}</span>
      </p>

      {keadaan === "belum-aktif" ? (
        <>
          <Tombol penuh onClick={() => onUbah("aktif")}>{T.aktifkan}</Tombol>
          <p className={`${teks.bodyS} ${s.info}`}>{T.izinPetunjuk}</p>
          <Tombol varian="secondary" penuh onClick={onCaraPasang}>{T.caraPasang}</Tombol>
          <p className={`${teks.bodyS} ${s.info}`}>{T.senyap}</p>
        </>
      ) : null}

      {BAGIAN_TES.includes(keadaan) ? (
        <>
          <div className={s.kartuSaklar}>
            <span className={s.barisTeks}>
              <span className={teks.title}>{T.saklarJudul}</span>
              <span className={`${teks.bodyS} ${s.info}`}>{T.saklarInfo}</span>
            </span>
            <Switch nyala label={T.saklarJudul} onUbah={(n) => { if (!n) onUbah("belum-aktif"); }} />
          </div>
          <p className={`${teks.kicker} ${s.caption}`}>{T.labelTes}</p>

          {keadaan === "terkirim" ? (
            <div className={s.hasil} role="status"><Ikon nama="check" />{T.terkirim}</div>
          ) : null}
          {keadaan === "gagal" ? (
            <div className={`${s.hasil} ${s.hasilGagal}`} role="alert"><Ikon nama="warning" />{T.gagal}</div>
          ) : null}

          {keadaan === "hitung" ? (
            <div className={s.kotakKrem} role="timer" aria-live="polite">
              <p className={teks.bodyM}>{T.hitungPetunjuk}</p>
              <p className={s.hitung}>
                <span className={`${teks.numeralM} ${s.angkaDetik}`}>{detik}</span>
                <span className={`${teks.bodyS} ${s.info}`}>{T.satuanDetik}</span>
              </p>
            </div>
          ) : keadaan === "muncul" ? (
            <div className={s.kotakKrem}>
              <p className={teks.title}>{T.sudahMuncul}</p>
              <Tombol penuh onClick={() => onUbah("aktif")}>{T.yaMuncul}</Tombol>
              <Tombol varian="secondary" penuh onClick={() => onUbah("ditolak")}>{T.tidakMuncul}</Tombol>
            </div>
          ) : (
            <div className={s.aksi}>
              <Tombol varian="secondary" penuh onClick={() => onUbah("terkirim")}>{T.kirimTes}</Tombol>
              <Tombol varian="secondary" penuh onClick={() => onUbah("hitung")}>{T.tesDitutup}</Tombol>
            </div>
          )}
          <p className={`${teks.bodyS} ${s.info}`}>{T.senyap}</p>
        </>
      ) : null}

      {keadaan === "belum-dipasang" ? (
        <>
          <div className={s.kotakInfo}>
            <Ikon nama="info" />
            <p className={teks.bodyS}>{T.iphoneInfo}</p>
          </div>
          <div className={s.status}>
            <span className={teks.title}>{T.saklarJudul}</span>
            <Chip nada="peringatan">{T.pasangDulu}</Chip>
          </div>
          <Tombol penuh onClick={onCaraPasang}>{T.caraPasang}</Tombol>
        </>
      ) : null}

      {keadaan === "ios-lama" ? (
        <>
          <div className={s.kotakPeringatan}>
            <Ikon nama="warning-circle" />
            <p className={teks.bodyS}>{T.iosLamaInfo}</p>
          </div>
          <div className={s.status}>
            <span className={teks.title}>{T.saklarJudul}</span>
            <Chip nada="peringatan">{T.perluDiperbarui}</Chip>
          </div>
        </>
      ) : null}

      {keadaan === "ditolak" ? (
        <>
          <div className={s.kotakPeringatan} role="alert">
            <Ikon nama="warning-circle" />
            <p className={teks.bodyS}>{T.diblokir}</p>
          </div>
          <p className={teks.bodyM}>{T.ditolakIsi}</p>
          <p className={`${teks.kicker} ${s.caption}`}>{T.labelCaraBuka}</p>
          <DaftarLangkah langkah={T.caraBuka} />
          <Tombol varian="secondary" penuh onClick={() => onUbah("aktif")}>{T.cobaLagi}</Tombol>
        </>
      ) : null}
    </SheetLokal>
  );
}
