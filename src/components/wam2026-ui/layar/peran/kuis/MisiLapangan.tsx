"use client";

import { useState } from "react";
import { SEMUA_MISI } from "../../../data/misi";
import { teks } from "../../../theme/Tema";
import { Ikon, IkonTombol, Tombol, useToast } from "../../../ui";
import type { PropsLayar } from "../../tipe";
import { RUTE, app } from "../../rute";
import { BANNER_LOKASI, DETAIL_LAPANGAN, ID_MISI_LAPANGAN, KAMERA_TEKS, type TahapMisi } from "./data-lokal";
import s from "./kuis.module.css";

/*
 * Misi kelompok di lapangan (halaman 28, 44761 sampai 44898): layar Kerjakan misi saat lokasi atau kamera
 * belum siap, dan Detail misi saat misi ditutup atau batas kirim tercapai. Tanpa kamera dan lokasi asli:
 * Cek lagi dan Aktifkan lokasi memindahkan ke keadaan Lokasi aktif.
 */

type Props = PropsLayar & { awal?: TahapMisi };

export function MisiLapangan({ awal = "luar-area" }: Props) {
  const toast = useToast();
  const [tahap, setTahap] = useState<TahapMisi>(awal);
  const [memeriksa, setMemeriksa] = useState(false);
  const misi = SEMUA_MISI.find((m) => m.id === ID_MISI_LAPANGAN)!;
  const detail = tahap === "ditutup" || tahap === "batas";

  function periksaLokasi() {
    setMemeriksa(true);
    window.setTimeout(() => {
      setMemeriksa(false);
      setTahap("kamera-belum");
    }, 600);
  }

  return (
    <div className={s.layarHp} data-penuh="true">
      <header className={s.bilah}>
        <IkonTombol
          ikon="caret-left"
          label="Kembali"
          href={detail ? app(RUTE.misi) : app(RUTE.detailMisi(misi.id))}
        />
        <h1 className={s.judulBilah}>{detail ? "Detail misi" : "Kerjakan misi"}</h1>
      </header>

      <div className={s.isiMisi}>
        <div className={s.kepalaMisi}>
          <p className={`${teks.kicker} ${s.poin}`}>+{misi.poin} POIN</p>
          <h2 className={teks.heading1}>{misi.judul}</h2>
          {detail ? <p className={`${teks.bodyM} ${s.redup}`}>{misi.keterangan}</p> : null}
        </div>

        {detail ? <IsiDetail tahap={tahap} /> : (
          <>
            <BannerLokasi tahap={tahap} memeriksa={memeriksa} onAksi={periksaLokasi} />
            {tahap === "kamera-belum" ? (
              <div className={s.bidik}>
                <span className={s.bidikIkon} aria-hidden><Ikon nama="camera-slash" ukuran={40} /></span>
                <h3 className={teks.heading1}>{KAMERA_TEKS.belumJudul}</h3>
                <p className={`${teks.bodyM} ${s.redup}`}>{KAMERA_TEKS.belumIsi}</p>
                <Tombol penuh onClick={() => toast("Buka pengaturan HP, lalu izinkan kamera untuk WAM.", "info")}>{KAMERA_TEKS.izinkan}</Tombol>
              </div>
            ) : (
              <div className={s.bidik}>
                <Ikon nama="lock-simple" ukuran={40} className={s.redup} />
                <p className={teks.title}>{KAMERA_TEKS.terkunci}</p>
                <span className={s.chipNetral}>{KAMERA_TEKS.chip}</span>
              </div>
            )}
          </>
        )}
      </div>

      <div className={s.kaki}>
        <Tombol penuh disabled>
          {tahap === "ditutup" ? DETAIL_LAPANGAN.tombolDitutup : tahap === "batas" ? DETAIL_LAPANGAN.tombolBatas : KAMERA_TEKS.ambil}
        </Tombol>
      </div>
    </div>
  );
}

function BannerLokasi({ tahap, memeriksa, onAksi }: { tahap: Exclude<TahapMisi, "ditutup" | "batas">; memeriksa: boolean; onAksi: () => void }) {
  const b = BANNER_LOKASI[tahap];
  return (
    <div className={s.bannerLokasi} data-aktif={b.aktif ? "true" : undefined} role="status">
      <Ikon nama="map-pin" className={s.bannerIkon} />
      <div className={s.bannerTeks}>
        <p className={teks.title}>{b.judul}</p>
        <p className={teks.bodyS}>{b.isi}</p>
        {b.aksi ? (
          <button type="button" className={s.tautanAksi} onClick={onAksi} disabled={memeriksa} aria-busy={memeriksa || undefined}>
            {b.aksi}
          </button>
        ) : null}
      </div>
    </div>
  );
}

function IsiDetail({ tahap }: { tahap: "ditutup" | "batas" }) {
  return (
    <>
      <div className={s.chipBaris}>
        {tahap === "ditutup" ? (
          <span className={s.chipNetral}>Sudah ditutup</span>
        ) : (
          <>
            <span className={s.chipBahaya}><Ikon nama="warning" ukuran={24} />Ditolak</span>
            <span className={s.chipNetral}>{DETAIL_LAPANGAN.percobaan}</span>
          </>
        )}
      </div>
      {tahap === "ditutup" ? (
        <div className={s.barisBerlaku}>
          <Ikon nama="clock" />
          <span className={teks.bodyM}>{DETAIL_LAPANGAN.berlaku}</span>
        </div>
      ) : (
        <div className={s.peringatan}>
          <Ikon nama="warning-circle" className={s.ikonPeringatan} />
          <span className={teks.bodyS}>{DETAIL_LAPANGAN.alasan}</span>
        </div>
      )}
      <p className={`${teks.kicker} ${s.redup}`}>SYARAT DAPAT POIN</p>
      <ul className={s.syarat}>
        {DETAIL_LAPANGAN.syarat.map((r) => (
          <li key={r.judul} className={s.syaratBaris}>
            <Ikon nama={r.ikon} />
            <div>
              <p className={teks.title}>{r.judul}</p>
              <p className={`${teks.bodyS} ${s.redup}`}>{r.isi}</p>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}

export const MisiLapanganIzinDitolak = (p: PropsLayar) => <MisiLapangan {...p} awal="izin-ditolak" />;
export const MisiLapanganLokasiMati = (p: PropsLayar) => <MisiLapangan {...p} awal="lokasi-mati" />;
export const MisiLapanganKameraBelum = (p: PropsLayar) => <MisiLapangan {...p} awal="kamera-belum" />;
export const MisiLapanganDitutup = (p: PropsLayar) => <MisiLapangan {...p} awal="ditutup" />;
export const MisiLapanganBatas = (p: PropsLayar) => <MisiLapangan {...p} awal="batas" />;
