"use client";

import { useState } from "react";
import { teks } from "../../../theme/Tema";
import { WRAPPED_ADMIN } from "../../../data/wrapped";
import { Tombol, TombolTautan } from "../../../ui/dasar";
import { admin } from "../../rute";
import type { PropsLayar } from "../../tipe";
import { Dialog, HalamanKelola, KartuAdmin, TAB_MODUL_ACARA, gayaAdmin, simpanTiruan, useKeadaanDemo, useTos } from "../bersama/Kerangka";
import { BannerLokal, StatusIkon } from "./BersamaLokal";
import { BARIS_WLM, TEKS_WLM } from "./data-lokal";
import s from "./poin-wlm.module.css";

/*
 * Admin Kirim poin ke WLM (34b): 98453 Siap dikirim, 98595 Konfirmasi kirim, 98747 Terkirim,
 * 98889 Konfirmasi urungkan, 99041 Gagal terkirim, 99188 Belum bisa dikirim.
 * Kirim dan urungkan hanya mengubah state lokal. Tidak ada yang dikirim ke mana pun.
 */

const gabung = (...x: (string | false | undefined | null)[]) => x.filter(Boolean).join(" ");
const angka = (n: number) => n.toLocaleString("id-ID");
const KETERANGAN =
  "Poin tiap orang adalah poin pribadinya ditambah bagian bonus kelompok, lalu masuk ke WLM sebagai poin dari admin. Hanya admin yang bisa mengirim.";

type Status = "siap" | "terkirim" | "gagal" | "belum-bisa";

export function PoinWlm(_: PropsLayar) {
  const keadaan = useKeadaanDemo();
  const [tos, tampilkanTos] = useTos();
  const [status, setStatus] = useState<Status>("siap");
  const [dialog, setDialog] = useState<"kirim" | "urungkan" | null>(null);
  const [memuat, setMemuat] = useState(false);
  /** Keadaan gagal: kiriman pertama gagal, kiriman berikutnya berhasil. */
  const [akanGagal, setAkanGagal] = useState(false);

  const [keadaanLalu, setKeadaanLalu] = useState<string | null>(null);
  if (keadaan !== keadaanLalu) {
    setKeadaanLalu(keadaan);
    if (keadaan === "konfirmasi-kirim") setDialog("kirim");
    else if (keadaan === "terkirim") setStatus("terkirim");
    else if (keadaan === "konfirmasi-urungkan") { setStatus("terkirim"); setDialog("urungkan"); }
    else if (keadaan === "gagal") setStatus("gagal");
    else if (keadaan === "belum-bisa") setStatus("belum-bisa");
    else if (keadaan === "akan-gagal") setAkanGagal(true);
  }

  const kirim = async () => {
    setMemuat(true);
    try {
      await simpanTiruan(akanGagal);
      setStatus("terkirim");
      tampilkanTos("Poin terkirim ke WLM 60 orang");
    } catch {
      setStatus("gagal");
      setAkanGagal(false);
    } finally {
      setMemuat(false);
      setDialog(null);
    }
  };

  const urungkan = async () => {
    setMemuat(true);
    await simpanTiruan();
    setMemuat(false);
    setDialog(null);
    setStatus("siap");
    tampilkanTos("Kiriman diurungkan");
  };

  const aksi =
    status === "terkirim" ? <Tombol varian="secondary" onClick={() => setDialog("urungkan")}>Urungkan kiriman</Tombol>
    : status === "gagal" ? <Tombol onClick={() => setDialog("kirim")}>Coba kirim lagi</Tombol>
    : <Tombol disabled={status === "belum-bisa"} onClick={() => setDialog("kirim")}>Kirim ke WLM</Tombol>;

  const pil =
    status === "terkirim" ? <StatusIkon nada="sukses" ikon="check-circle">{TEKS_WLM.statusTerkirim}</StatusIkon>
    : status === "gagal" ? <StatusIkon nada="bahaya" ikon="warning-circle">Belum terkirim</StatusIkon>
    : status === "belum-bisa" ? <StatusIkon nada="netral" ikon="lock-simple">Belum bisa dikirim</StatusIkon>
    : <StatusIkon nada="sukses" ikon="check-circle">{TEKS_WLM.statusSiap}</StatusIkon>;

  const catatanBawah =
    status === "terkirim" ? TEKS_WLM.catatanTerkirim : status === "belum-bisa" ? TEKS_WLM.catatanBelumBisa : TEKS_WLM.catatanSiap;

  return (
    <HalamanKelola
      remah={["WAM", "Untuk peserta", "Modul acara", "Kirim poin ke WLM"]}
      judul="Kirim poin ke WLM"
      keterangan={KETERANGAN}
      aksi={aksi}
      tab={TAB_MODUL_ACARA}
    >
      <div className={s.pil} aria-live="polite">{pil}</div>
      {status === "gagal" ? <BannerLokal jenis="galat" aksi="Coba lagi" onAksi={() => setDialog("kirim")}>{TEKS_WLM.galat}</BannerLokal> : null}
      {status === "belum-bisa" ? <BannerLokal jenis="info">{TEKS_WLM.belumBisa}</BannerLokal> : null}

      <KartuAdmin>
        <div className={s.rumus}>
          <div className={s.rumusTeks}>
            <h2 className={teks.heading2}>Rumus poin WLM</h2>
            <p className={gabung(teks.bodyS, s.redup)}>{TEKS_WLM.rumus}</p>
          </div>
          <p className={s.faktor} aria-label="Faktor kali 1">× 1</p>
        </div>
      </KartuAdmin>

      <KartuAdmin className={s.kartuTabel}>
        <div className={gayaAdmin.tabelWadah}>
          <table className={gabung(gayaAdmin.tabel, s.tabel)}>
            <thead>
              <tr><th>Peserta</th><th>Kelompok</th><th className={s.kanan}>Pribadi</th><th className={s.kanan}>Bonus kelompok</th><th className={s.kanan}>Total</th></tr>
            </thead>
            <tbody>
              {BARIS_WLM.map((b) => (
                <tr key={b.nama}>
                  <td>{b.nama}</td>
                  <td>{b.kelompok}</td>
                  <td className={s.kanan}>{angka(b.pribadi)}</td>
                  <td className={s.kanan}>{angka(b.bonus)}</td>
                  <td className={gabung(s.kanan, s.total)}>{angka(b.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className={s.catatan}>{TEKS_WLM.catatan}</p>
        <p className={gabung(teks.bodyS, s.redup)}>{catatanBawah}</p>
      </KartuAdmin>

      {/* Jalan masuk admin Buka Wrapped (12441), urusan sesudah acara seperti poin WLM. */}
      <KartuAdmin aria-labelledby="judul-wrapped-wlm">
        <div className={s.rumus}>
          <div className={s.rumusTeks}>
            <h2 id="judul-wrapped-wlm" className={teks.heading2}>WAM Wrapped</h2>
            <p className={gabung(teks.bodyS, s.redup)}>{WRAPPED_ADMIN.teks}</p>
          </div>
          <TombolTautan varian="secondary" href={admin("modul-acara/poin-wlm/buka-wrapped")}>{WRAPPED_ADMIN.judul}</TombolTautan>
        </div>
      </KartuAdmin>

      <Dialog
        terbuka={dialog === "kirim"}
        onTutup={() => setDialog(null)}
        judul="Kirim poin ke WLM?"
        kaki={
          <>
            <Tombol varian="secondary" onClick={() => setDialog(null)}>Batal</Tombol>
            <Tombol memuat={memuat} onClick={kirim}>Kirim sekarang</Tombol>
          </>
        }
      >
        60 orang di 6 kelompok menerima poin WLM sesuai rinciannya masing-masing. Poinnya langsung tampil di WLM tiap orang.
      </Dialog>
      <Dialog
        terbuka={dialog === "urungkan"}
        onTutup={() => setDialog(null)}
        judul="Urungkan kiriman?"
        kaki={
          <>
            <Tombol varian="secondary" onClick={() => setDialog(null)}>Batal</Tombol>
            <Tombol varian="danger" memuat={memuat} onClick={urungkan}>Urungkan</Tombol>
          </>
        }
      >
        Poin WAM 2026 ditarik lagi dari WLM 60 orang. Sesudah itu kamu bisa mengirim ulang.
      </Dialog>
      {tos}
    </HalamanKelola>
  );
}
