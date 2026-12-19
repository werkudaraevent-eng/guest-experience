"use client";

import { useEffect, useState } from "react";
import { KUIS_SOAL_CONTOH } from "../../../data/game-kuis";
import { teks } from "../../../theme/Tema";
import { Banner, IkonTombol, Sheet, Tombol, useToast } from "../../../ui";
import type { PropsLayar } from "../../tipe";
import { app } from "../../rute";
import { RP } from "../bersama/rute-peran";
import { JUDUL_KUIS, KENDALI, SOAL_KENDALI, type TahapKendali } from "./data-lokal";
import s from "./kuis.module.css";

/*
 * Kendali kuis di HP panitia (halaman 28, 44338 sampai 44706). Alur lokal:
 * Buka lobi, anggota bergabung, mulai, soal berjalan sampai waktu habis, jawaban dibuka,
 * papan skor, podium (juara dibuka satu per satu), selesai. Jeda dan Batalkan soal bisa dari soal berjalan.
 */

const KELAS_TITIK = { netral: s.titikNetral, peringatan: s.titikPeringatan, sukses: s.titikSukses, info: s.titikInfo } as const;

type Props = PropsLayar & { awal?: TahapKendali; offline?: boolean; konfirmasiBatal?: boolean };

export function KendaliKuis({ awal = "belum", offline = false, konfirmasiBatal = false }: Props) {
  const toast = useToast();
  const [tahap, setTahap] = useState<TahapKendali>(awal);
  const [sheetBatal, setSheetBatal] = useState(konfirmasiBatal);
  const [masuk, setMasuk] = useState(awal === "lobi-siap" ? 60 : 0);
  const [detik, setDetik] = useState(KUIS_SOAL_CONTOH.sisaDetik);
  const [juaraDibuka, setJuaraDibuka] = useState(1);
  const k = KENDALI[tahap];

  // Lobi: anggota bergabung sampai 60, lalu siap mulai.
  if (tahap === "lobi-menunggu" && masuk >= 60) setTahap("lobi-siap");
  useEffect(() => {
    if (tahap !== "lobi-menunggu" || masuk >= 60) return;
    const t = window.setTimeout(() => setMasuk((m) => Math.min(60, m + 12)), 900);
    return () => window.clearTimeout(t);
  }, [tahap, masuk]);

  // Soal berjalan sampai waktu habis, lalu jawaban dibuka. Berhenti saat dijeda, offline, atau sheet terbuka.
  if (tahap === "soal" && !offline && !sheetBatal && detik <= 0) setTahap("jawaban");
  useEffect(() => {
    if (tahap !== "soal" || offline || sheetBatal || detik <= 0) return;
    const t = window.setTimeout(() => setDetik((d) => d - 1), 1000);
    return () => window.clearTimeout(t);
  }, [tahap, offline, sheetBatal, detik]);

  const status = tahap === "lobi-menunggu" ? `Lobi terbuka · ${masuk} dari 60 anggota`
    : tahap === "soal" ? `Soal 7 dari 18 · Sedang · ${detik} dtk lagi`
    : tahap === "podium" ? "Podium · menunggu MC"
    : k.status;
  const keterangan = tahap === "podium" ? `${juaraDibuka} dari 3 kelompok juara dibuka` : k.keterangan;
  const lanjut = tahap === "podium" ? `Lanjut: Buka kelompok juara #${juaraDibuka + 1}` : k.lanjut;
  const lanjutAktif = k.lanjutAktif && !offline;

  function maju() {
    switch (tahap) {
      case "belum": setMasuk(0); setTahap("lobi-menunggu"); break;
      case "lobi-siap": setDetik(KUIS_SOAL_CONTOH.sisaDetik); setTahap("soal"); break;
      case "dijeda": setTahap("soal"); break;
      case "jawaban":
      case "dibatalkan": toast("Soal 8 disiapkan di layar besar", "info"); setTahap("skor"); break;
      case "skor": setJuaraDibuka(1); setTahap("podium"); break;
      case "podium":
        if (juaraDibuka >= 2) { setJuaraDibuka(3); setTahap("selesai"); }
        else setJuaraDibuka((n) => n + 1);
        break;
      default: break;
    }
  }

  function jeda() {
    if (tahap === "soal") setTahap("dijeda");
    else if (tahap === "dijeda") setTahap("soal");
  }

  function batalkan() {
    setSheetBatal(false);
    setTahap("dibatalkan");
    toast("Soal 7 dibatalkan", "info");
  }

  const nadaJeda = tahap === "dijeda" ? "Lanjutkan · 00:42" : "Jeda";

  return (
    <div className={s.layarHp}>
      <header className={s.bilah}>
        <IkonTombol ikon="caret-left" label="Kembali" href={app(RP.gameMisi)} />
        <h1 className={s.judulBilah}>Kendali kuis</h1>
      </header>

      {offline ? <Banner jenis="offline">Koneksi terputus. Mencoba lagi.</Banner> : null}

      <section className={s.kartu} aria-live="polite">
        <div className={s.statusBaris}>
          <span className={`${s.titik} ${KELAS_TITIK[k.nada]}`} aria-hidden />
          <div className={s.statusTeks}>
            <p className={teks.title}>{status}</p>
            <p className={`${teks.bodyS} ${s.redup}`}>{keterangan}</p>
          </div>
        </div>
        <hr className={s.garis} />
        <p className={`${teks.bodyS} ${s.redup}`}>{JUDUL_KUIS(k.anggota)}</p>
      </section>

      <div className={s.tombolTumpuk}>
        <Tombol penuh disabled={!lanjutAktif} onClick={maju}>{lanjut}</Tombol>
        <Tombol penuh varian="secondary" disabled={!k.jedaAktif} onClick={jeda}>{nadaJeda}</Tombol>
        {k.batalAktif ? (
          <button type="button" className={s.tombolBahayaGaris} onClick={() => setSheetBatal(true)}>Batalkan soal</button>
        ) : (
          <Tombol penuh varian="secondary" disabled>Batalkan soal</Tombol>
        )}
        <Tombol penuh varian="secondary" disabled={!k.skorAktif} onClick={() => setTahap("skor")}>Papan skor sekarang</Tombol>
      </div>

      {k.soal !== "tidak" ? <KartuSoal dibuka={k.soal === "dibuka"} /> : null}

      <Sheet
        terbuka={sheetBatal}
        onTutup={() => setSheetBatal(false)}
        judul="Batalkan soal 7?"
        varian="konfirmasi"
        aksi={(
          <>
            <Tombol penuh varian="danger" onClick={batalkan}>Batalkan soal</Tombol>
            <Tombol penuh varian="quiet" onClick={() => setSheetBatal(false)}>Batal</Tombol>
          </>
        )}
      >
        <p className={`${teks.bodyM} ${s.redup}`}>Soal ini tidak dinilai, dan skor semua tim kembali seperti sebelum soal ini.</p>
      </Sheet>
    </div>
  );
}

function KartuSoal({ dibuka }: { dibuka: boolean }) {
  const benar = KUIS_SOAL_CONTOH.jawaban;
  const persenBenar = KUIS_SOAL_CONTOH.opsi.find((o) => o.huruf === benar)?.persen ?? 0;
  return (
    <section className={s.kartu} aria-label="Soal">
      <p className={`${teks.bodyS} ${s.redup}`}>{dibuka ? `${SOAL_KENDALI.kepala} · ${persenBenar}% benar` : SOAL_KENDALI.kepala}</p>
      <p className={teks.title}>{SOAL_KENDALI.teks}</p>
      <ul className={s.pilihan}>
        {KUIS_SOAL_CONTOH.opsi.map((o) => {
          const kunci = dibuka && o.huruf === benar;
          return (
            <li key={o.huruf} className={s.opsi} data-benar={kunci ? "true" : undefined}>
              <span className={s.huruf}>{o.huruf}</span>
              <span className={`${teks.bodyM} ${s.opsiTeks}`}>{o.teks}</span>
              {kunci ? <span className={s.chipSukses}>Jawaban benar</span> : null}
            </li>
          );
        })}
      </ul>
      {!dibuka ? (
        <>
          <div className={s.terjawab}>
            <div className={s.terjawabBaris}>
              <span className={`${teks.bodyS} ${s.redup}`}>Sudah menjawab</span>
              <span className={teks.bodyS}>{SOAL_KENDALI.terjawab} dari {SOAL_KENDALI.anggota}</span>
            </div>
            <div
              className={s.jalur}
              role="progressbar"
              aria-label="Sudah menjawab"
              aria-valuemin={0}
              aria-valuemax={SOAL_KENDALI.anggota}
              aria-valuenow={SOAL_KENDALI.terjawab}
            >
              <span style={{ width: `${(SOAL_KENDALI.terjawab / SOAL_KENDALI.anggota) * 100}%` }} />
            </div>
          </div>
          <p className={`${teks.bodyS} ${s.redup}`}>{SOAL_KENDALI.petunjuk}</p>
        </>
      ) : null}
    </section>
  );
}

export const KendaliKuisLobiMenunggu = (p: PropsLayar) => <KendaliKuis {...p} awal="lobi-menunggu" />;
export const KendaliKuisLobiSiap = (p: PropsLayar) => <KendaliKuis {...p} awal="lobi-siap" />;
export const KendaliKuisSoal = (p: PropsLayar) => <KendaliKuis {...p} awal="soal" />;
export const KendaliKuisJawaban = (p: PropsLayar) => <KendaliKuis {...p} awal="jawaban" />;
export const KendaliKuisSkor = (p: PropsLayar) => <KendaliKuis {...p} awal="skor" />;
export const KendaliKuisDijeda = (p: PropsLayar) => <KendaliKuis {...p} awal="dijeda" />;
export const KendaliKuisKonfirmasiBatal = (p: PropsLayar) => <KendaliKuis {...p} awal="soal" konfirmasiBatal />;
export const KendaliKuisDibatalkan = (p: PropsLayar) => <KendaliKuis {...p} awal="dibatalkan" />;
export const KendaliKuisPodium = (p: PropsLayar) => <KendaliKuis {...p} awal="podium" />;
export const KendaliKuisSelesai = (p: PropsLayar) => <KendaliKuis {...p} awal="selesai" />;
export const KendaliKuisOffline = (p: PropsLayar) => <KendaliKuis {...p} awal="soal" offline />;
