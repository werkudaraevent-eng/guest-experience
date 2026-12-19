"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { FOTO_ANTRE_OFFLINE } from "../../../data";
import { GERAK, teks } from "../../../theme/Tema";
import { Ikon, Tombol, TombolTautan } from "../../../ui";
import type { PropsLayar } from "../../tipe";
import { RUTE, app } from "../../rute";
import { PillGaleri, sesudah } from "./bagian";
import { simpanPilihan, usePilihFoto } from "./pilihan";
import s from "./unggah.module.css";

/*
 * Kamera Momen baru. Kamera HP tidak dipakai di pratinjau: jendela bidik memakai foto contoh dari desain.
 * m03 13660 siap (Galeri HP mati), m04 13682 Galeri HP aktif, m05 13704 kamera ditolak,
 * 45438 foto dibatalkan, 45505 offline (halaman 14: judul 26, rana terisi).
 * Gerak k1: kilat putih 0 ke 0,8 ke 0 dan rana scale 1 ke 0,94 ke 1, 120 ms; lalu ke Foto baru.
 * Revisi 19 Des: "Pilih dari galeri" membuka pemilih foto HP sungguhan (HEIC iPhone ikut), foto diperkecil lalu ke editor.
 */

export type VarianKamera = "siap" | "galeri" | "ditolak" | "dibatalkan" | "offline";

const BIDIK = "/dev/wam2026-ui/foto-bidik-lampion.jpg";

function LayarKamera({ varian }: { varian: VarianKamera }) {
  const router = useRouter();
  const versi = varian === "dibatalkan" || varian === "offline" ? "14" : "13";
  const [galeri, setGaleri] = useState(varian === "galeri");
  const [cermin, setCermin] = useState(false);
  const [jepret, setJepret] = useState(false);
  const [antre, setAntre] = useState(FOTO_ANTRE_OFFLINE);
  const [toast, setToast] = useState<string | null>(varian === "dibatalkan" ? "Foto dibatalkan" : varian === "offline" ? "Akan terkirim saat online" : null);
  const ditolak = varian === "ditolak";
  const galeriHp = usePilihFoto((foto) => {
    simpanPilihan(foto);
    router.push(app("momen/editor"));
  });
  const pesan = galeriHp.memproses ? "Menyiapkan foto" : toast;

  const ambil = () => {
    setJepret(true);
    sesudah(GERAK.cepat, () => {
      setJepret(false);
      if (varian === "offline") {
        setAntre((n) => n + 1);
        setToast("Akan terkirim saat online");
        return;
      }
      router.push(app(galeri ? "momen/foto-baru" : "momen/foto-baru/galeri-android"));
    });
  };

  return (
    <div className={`${s.gelap} ${ditolak ? s.ditolakLatar : ""}`} data-versi={versi}>
      {ditolak ? null : <img className={s.bidik} src={BIDIK} alt="Jendela bidik kamera" width={390} height={844} data-cermin={cermin} fetchPriority="high" />}
      {ditolak ? null : <span className={s.scrimAtas} aria-hidden />}
      {ditolak ? null : <span className={s.scrimBawah} aria-hidden />}
      <span className={s.kilat} data-nyala={jepret} aria-hidden />

      <header className={s.kepalaGelap}>
        <Link href={app(RUTE.momen)} className={s.tombolBulat} aria-label="Tutup kamera"><Ikon nama="x" /></Link>
        <div className={s.kepalaTeks}>
          <p className={`${teks.kicker} ${s.kickerGelap}`}>Bagikan ke Momen</p>
          <h1 className={s.judulGelap}>Momen baru</h1>
        </div>
        {versi === "13" ? <PillGaleri nyala={galeri} onKetuk={() => setGaleri((g) => !g)} /> : null}
      </header>

      {varian === "offline" ? (
        <div className={s.bannerKamera} role="status">
          <Ikon nama="wifi-slash" />
          <span>Offline · {antre} foto antre</span>
        </div>
      ) : null}

      {ditolak ? (
        <div className={s.ditolak}>
          <span className={s.lingkarIkon} aria-hidden><Ikon nama="camera-slash" /></span>
          <h2 className={teks.heading1}>Kamera belum diizinkan</h2>
          <p className={teks.bodyM}>Atau pilih foto dari galeri.</p>
          <div className={s.ditolakAksi}>
            <TombolTautan href={app("momen/kamera")} penuh className={s.tombolKirim}>Izinkan</TombolTautan>
            <Tombol varian="secondary" penuh className={s.tombolKirim} onClick={galeriHp.buka} memuat={galeriHp.memproses}>Pilih dari galeri</Tombol>
          </div>
          <p className={s.ditolakCatatan}>Foto dari kamera HP dan galeri tetap bisa dikirim tanpa izin ini.</p>
        </div>
      ) : (
        <div className={s.spasi} />
      )}

      {pesan ? (
        <div className={`${s.toastLokal} ${s.toastInfo} ${s.toastKamera}`} role="status">
          <Ikon nama="info" />
          <span>{pesan}</span>
        </div>
      ) : null}
      {ditolak ? null : <p className={s.catatanKamera}>Ambil foto, langsung terkirim ke semua peserta.</p>}

      <div className={s.bilahBawah}>
        <button type="button" className={s.galeriMini} aria-label="Pilih dari galeri" onClick={galeriHp.buka} aria-busy={galeriHp.memproses}>
          <img src={versi === "14" ? "/dev/wam2026-ui/foto-terakhir.jpg" : "/dev/wam2026-ui/foto-galeri-mini.jpg"} alt="" width={56} height={56} />
        </button>
        {galeriHp.masukan}
        <button type="button" className={s.rana} data-jepret={jepret} onClick={ambil} disabled={ditolak} aria-label="Ambil foto" />
        <button type="button" className={s.tombolBulat} aria-label="Balik kamera" aria-pressed={cermin} onClick={() => setCermin((c) => !c)}>
          <Ikon nama="arrow-clockwise" />
        </button>
      </div>
    </div>
  );
}

export const KameraSiap = (_: PropsLayar) => <LayarKamera varian="siap" />;
export const KameraGaleri = (_: PropsLayar) => <LayarKamera varian="galeri" />;
export const KameraDitolak = (_: PropsLayar) => <LayarKamera varian="ditolak" />;
export const KameraDibatalkan = (_: PropsLayar) => <LayarKamera varian="dibatalkan" />;
export const KameraOffline = (_: PropsLayar) => <LayarKamera varian="offline" />;
