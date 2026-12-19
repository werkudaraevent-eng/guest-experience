"use client";

import { useCallback, useState } from "react";
import { GTS_PANTAUAN_PANITIA } from "../../../data/game-gts";
import { cariKelompok } from "../../../data/orang";
import { teks } from "../../../theme/Tema";
import { BarisDaftar, Ikon, Tombol, TopBar, useToast } from "../../../ui";
import type { PropsLayar } from "../../tipe";
import { app } from "../../rute";
import { RP } from "../bersama/rute-peran";
import { Bilah, Lencana, Pil, SheetKonfirmasi } from "./Bersama";
import { GTS_JENDELA_KENDALI, GTS_TEKS_KENDALI } from "./data-lokal";
import s from "./kendali-a.module.css";

/*
 * Panitia · Guess the Spot · A01 Kendali 2 sesi (74779) dan A01b Konfirmasi tutup dan simpan (104988).
 * State lokal: Sesi 1 dibuka (sisa 18 menit, +15 menit menambah), Tutup dan simpan lewat konfirmasi,
 * Sesi 2 dibuka dengan Buka 1 jam.
 */

type StatusSesi = "belum" | "dibuka" | "ditutup";
type Sesi = { status: StatusSesi; sisaMenit: number };

const P = GTS_PANTAUAN_PANITIA;

export function KendaliSpot({ awal }: PropsLayar & { awal?: "konfirmasi-tutup" }) {
  const toast = useToast();
  const [sesi, setSesi] = useState<Record<1 | 2, Sesi>>({ 1: { status: "dibuka", sisaMenit: 18 }, 2: { status: "belum", sisaMenit: 0 } });
  const [konfirmasi, setKonfirmasi] = useState<1 | 2 | null>(awal === "konfirmasi-tutup" ? 1 : null);
  const tutupSheet = useCallback(() => setKonfirmasi(null), []);

  const ubah = (n: 1 | 2, isi: Sesi) => setSesi((v) => ({ ...v, [n]: isi }));
  const tambah = (n: 1 | 2) => {
    ubah(n, { ...sesi[n], sisaMenit: sesi[n].sisaMenit + 15 });
    toast(`Sesi ${n} ditambah 15 menit`, "info");
  };
  const buka = (n: 1 | 2) => {
    ubah(n, { status: "dibuka", sisaMenit: GTS_TEKS_KENDALI.bukaMenit });
    toast(`Sesi ${n} dibuka`);
  };
  const simpan = () => {
    if (!konfirmasi) return;
    ubah(konfirmasi, { status: "ditutup", sisaMenit: 0 });
    toast(`Sesi ${konfirmasi} ditutup, poin tersimpan`);
    setKonfirmasi(null);
  };

  return (
    <div className={s.layar}>
      <TopBar judul="Guess the Spot" kembaliKe={app(RP.gameMisi)} />
      <div className={s.isi}>
        <section className={s.kartu} aria-labelledby="pantauan-gts">
          <h2 id="pantauan-gts" className={`${teks.kicker} ${s.eyebrow}`}>PANTAUAN SESI {P.sesi}</h2>
          <p className={s.angkaBaris}>
            <span className={s.angka40}>{P.tersinkron}</span>
            <span className={s.teksRedup}>dari {P.peserta} peserta tersinkron</span>
          </p>
          <Bilah persen={(P.tersinkron / P.peserta) * 100} label="Peserta tersinkron" />
          <ul className={s.rincian}>
            <li className={s.rincianItem}><Ikon nama="cloud-slash" ukuran={16} className={s.warnaPeringatan} />{P.menungguSinkron} menunggu sinkron</li>
            <li className={s.rincianItem}><Ikon nama="hourglass-medium" ukuran={16} className={s.warnaRedup} />{P.belumMain} belum main</li>
            <li className={s.rincianItem}><Ikon nama="calendar-check" ukuran={16} className={s.warnaRedup} />{P.tidakIkut} tidak ikut (izin)</li>
          </ul>
          <p className={s.teksRedup}>{GTS_TEKS_KENDALI.ingatkan}</p>
        </section>

        {([1, 2] as const).map((n) => {
          const v = sesi[n];
          return (
            <section key={n} className={`${s.kartu} ${s.kartuRapat}`} aria-labelledby={`sesi-gts-${n}`}>
              <h2 id={`sesi-gts-${n}`} className={`${teks.kicker} ${s.eyebrow}`}>SESI {n} · SPOT BATU</h2>
              <p className={s.teksRedup}>{GTS_JENDELA_KENDALI[n]}</p>
              {v.status === "dibuka" ? (
                <>
                  <Pil nada="primary" ikon="timer">Dibuka, sisa {v.sisaMenit} menit</Pil>
                  <div className={s.aksi}>
                    <Tombol varian="secondary" penuh onClick={() => tambah(n)}>{P.tambahWaktu}</Tombol>
                    <Tombol varian="secondary" penuh onClick={() => setKonfirmasi(n)}>Tutup dan simpan</Tombol>
                  </div>
                </>
              ) : v.status === "belum" ? (
                <>
                  <Pil nada="netral" ikon="clock">Belum dibuka</Pil>
                  <Tombol penuh onClick={() => buka(n)}>Buka 1 jam</Tombol>
                </>
              ) : (
                <Pil nada="sukses" ikon="check-circle">Ditutup, poin tersimpan</Pil>
              )}
            </section>
          );
        })}

        <h2 className={s.subjudul}>Tim yang belum lengkap</h2>
        <ul className={s.daftar}>
          {P.timBelumLengkap.map((t) => (
            <li key={t.kelompok} className={s.barisTim}>
              <Lencana id={t.kelompok} />
              <span className={s.barisTeks}>
                <span className={s.nama}>{cariKelompok(t.kelompok).nama}</span>
                <span className={s.teksRedup}>{t.keterangan}</span>
              </span>
            </li>
          ))}
        </ul>

        <BarisDaftar ikon="images" judul="Foto sesi" info={GTS_TEKS_KENDALI.fotoSesiInfo} href={app(`${RP.kendaliSpot}/foto-sesi`)} />
        <p className={s.catatan}>{GTS_TEKS_KENDALI.catatanTutup}</p>
      </div>

      <SheetKonfirmasi
        terbuka={konfirmasi !== null}
        onTutup={tutupSheet}
        judul={`Tutup Sesi ${konfirmasi ?? 1} dan simpan poin?`}
        aksi={
          <div className={s.aksiSejajar}>
            <Tombol varian="secondary" onClick={tutupSheet}>Batal</Tombol>
            <Tombol varian="danger" onClick={simpan}>Tutup dan simpan</Tombol>
          </div>
        }
      >
        <p className={s.sheetIsi}>{P.konfirmasiTutup.teks}</p>
        <ul className={s.rincian}>
          <li className={s.rincianItem}><Ikon nama="check-circle" ukuran={16} className={s.warnaSukses} />{P.tersinkron} dari {P.peserta} peserta tersinkron</li>
          <li className={s.rincianItem}><Ikon nama="cloud-slash" ukuran={16} className={s.warnaPeringatan} />{P.menungguSinkron} menunggu sinkron</li>
        </ul>
      </SheetKonfirmasi>
    </div>
  );
}

/** 104988 A01b: sheet konfirmasi sudah terbuka. */
export const KendaliSpotKonfirmasi = (p: PropsLayar) => <KendaliSpot {...p} awal="konfirmasi-tutup" />;
