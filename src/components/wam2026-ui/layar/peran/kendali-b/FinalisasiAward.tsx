"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { cariKelompok, cariOrang } from "../../../data/orang";
import { teks } from "../../../theme/Tema";
import { BarisDaftar, Chip, Progres, Sheet, Tombol, TopBar, useToast } from "../../../ui";
import { app } from "../../rute";
import { RP } from "../bersama/rute-peran";
import { Dialog } from "./Dialog";
import { FINALISASI } from "./data-lokal";
import s from "./kendali-b.module.css";

/*
 * 24 Award Night, panitia. 79733 A01 Finalisasi masih ada antrean (15.10), 79823 A01b semua siap (17.20),
 * 79909 A01c Konfirmasi kunci skor. Sesudah dikunci, layar pindah ke Kendali layar Award Night (79959).
 */

type Keadaan = "antrean" | "siap";

export function FinalisasiAward({ keadaan = "antrean", konfirmasi = false }: { keadaan?: Keadaan; konfirmasi?: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const [dialog, setDialog] = useState(konfirmasi);
  const [lihatOrang, setLihatOrang] = useState(false);
  const data = FINALISASI[keadaan];
  const siapSemua = data.butir.every((b) => b.siap);
  const jumlahSiap = data.butir.filter((b) => b.siap).length;

  const kunci = () => {
    setDialog(false);
    toast("Skor final terkunci. Layar Award Night siap dibuka per tahap.");
    router.push(app(RP.kendaliAward));
  };

  return (
    <div className={s.layar}>
      <TopBar judul={FINALISASI.judul} kembaliKe={app(RP.gameMisi)} />
      <div className={s.isi}>
        <p className={`${teks.kicker} ${s.eyebrow}`}>{data.waktu}</p>
        <section className={s.kartuProgres} aria-label="Kesiapan finalisasi">
          <div className={s.progresKepala}>
            <span className={teks.title}>{data.siap}</span>
            <span className={`${teks.bodyS} ${s.redup}`}>{FINALISASI.batas}</span>
          </div>
          <Progres nilai={jumlahSiap / data.butir.length} label={data.siap} />
        </section>

        {data.butir.map((b) => (
          <section key={b.judul} className={s.butir}>
            <h2 className={teks.title}>{b.judul}</h2>
            <Chip nada={b.siap ? "sukses" : "peringatan"} ikon={b.siap ? "check-circle" : "hourglass-medium"}>{b.chip}</Chip>
            <p className={`${teks.bodyS} ${s.redup}`}>{b.keterangan}</p>
            {b.aksi === "Lihat 2 orang" ? (
              <button type="button" className={s.tautanQuiet} onClick={() => setLihatOrang(true)}>{b.aksi}</button>
            ) : b.aksi === "Buka antrean" ? (
              <Link className={s.tautanQuiet} href={app(RP.tinjauWahana)}>{b.aksi}</Link>
            ) : null}
          </section>
        ))}

        <Tombol penuh disabled={!siapSemua} onClick={() => setDialog(true)}>{FINALISASI.aksi}</Tombol>
        <p className={`${teks.bodyS} ${s.catatan}`}>{data.catatanKunci}</p>
      </div>

      <Sheet terbuka={lihatOrang} onTutup={() => setLihatOrang(false)} judul="2 HP belum tersinkron" varian="formulir">
        <div className={s.daftar}>
          {FINALISASI.antrean.belumSinkron.map((id) => {
            const o = cariOrang(id);
            return <BarisDaftar key={id} ikon="device-mobile" judul={o.panggilan} info={`Kelompok ${o.kelompok ? cariKelompok(o.kelompok).nama : ""} · belum buka aplikasi setelah kereta`} />;
          })}
        </div>
      </Sheet>

      <Dialog
        terbuka={dialog}
        onTutup={() => setDialog(false)}
        judul={FINALISASI.konfirmasi.judul}
        isi={FINALISASI.konfirmasi.teks}
        aksi={
          <>
            <Tombol penuh onClick={kunci}>{FINALISASI.konfirmasi.aksi}</Tombol>
            <Tombol varian="quiet" penuh onClick={() => setDialog(false)}>{FINALISASI.konfirmasi.batal}</Tombol>
          </>
        }
      />
    </div>
  );
}

export const FinalisasiAntrean = () => <FinalisasiAward keadaan="antrean" />;
export const FinalisasiSiap = () => <FinalisasiAward keadaan="siap" />;
export const FinalisasiKonfirmasi = () => <FinalisasiAward keadaan="siap" konfirmasi />;
