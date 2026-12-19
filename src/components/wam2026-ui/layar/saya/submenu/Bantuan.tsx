"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { cariOrang } from "../../../data/orang";
import { BANTUAN, KONTAK, NOMOR_BELUM_ADA } from "../../../data/saya";
import { teks } from "../../../theme/Tema";
import { Avatar, Ikon, Tombol, type IconName } from "../../../ui";
import { RUTE, app } from "../../rute";
import type { PropsLayar } from "../../tipe";
import { Bilah, IsiKontak, SheetTutup } from "./bersama";
import s from "./submenu.module.css";

/*
 * Bantuan (desain 15, frame 36823): Cara pakai, Pertanyaan umum, Masih butuh bantuan.
 * Jawaban "Bagaimana cara absen?" di desain berbeda dengan data/saya.ts; layar memakai teks desain
 * (usulan: perbarui BANTUAN.faq[0].jawab di data).
 */

const JAWAB_ABSEN_DESAIN =
  "Absen hanya untuk sesi yang ditandai di Agenda. Hadapkan wajahmu ke tablet panitia di pintu ruang saat absen dibuka. Kalau belum tercatat, minta panitia mencatat kehadiranmu.";

const IKON_CARA: IconName[] = ["house", "calendar-blank", "images"];

export function Bantuan({ sheetAwal = false }: PropsLayar & { sheetAwal?: boolean }) {
  const [sheet, setSheet] = useState(sheetAwal);
  const tutup = useCallback(() => setSheet(false), []);
  const kontak = KONTAK.bantuanUmum;
  const orang = cariOrang(kontak.orang);

  return (
    <div className={s.layar}>
      <Bilah judul={BANTUAN.judul} kembaliKe={app(RUTE.saya)} />

      <h2 className={`${teks.kicker} ${s.redup}`}>{BANTUAN.caraPakaiLabel}</h2>
      <section className={`${s.kartu} ${s.caraPakai}`} aria-label="Cara pakai">
        {BANTUAN.caraPakai.map((t, i) => (
          <div key={t} className={s.caraBaris}>
            <span className={s.lingkarIkon} aria-hidden><Ikon nama={IKON_CARA[i] ?? "info"} /></span>
            <span className={teks.bodyM}>{t}</span>
          </div>
        ))}
        <div className={s.caraBaris}>
          <span className={s.lingkarIkon} aria-hidden><Ikon nama="leaf" /></span>
          <span>
            <span className={teks.bodyM}>{BANTUAN.catatanKarbon}</span>
            <Link href={app(RUTE.jejakKarbon)} className={`${teks.titleS} ${s.tautanTeks}`}>
              {BANTUAN.tautanKarbon}
              <Ikon nama="caret-right" ukuran={20} />
            </Link>
          </span>
        </div>
      </section>

      <h2 className={`${teks.kicker} ${s.redup}`}>{BANTUAN.faqLabel}</h2>
      <section className={`${s.kartu} ${s.faq}`} aria-label="Pertanyaan umum">
        {BANTUAN.faq.map((f, i) => (
          <div key={f.tanya} className={s.faqButir}>
            <h3 className={teks.title}>{f.tanya}</h3>
            <p className={`${teks.bodyS} ${s.redup}`}>{i === 0 ? JAWAB_ABSEN_DESAIN : f.jawab}</p>
            {"tautan" in f && f.tautan ? (
              <Link href={app(RUTE.pengaturan)} className={`${teks.titleS} ${s.tautanTeks}`}>
                {f.tautan}
                <Ikon nama="caret-right" ukuran={20} />
              </Link>
            ) : null}
          </div>
        ))}
      </section>

      <h2 className={`${teks.kicker} ${s.redup}`}>{BANTUAN.kontakLabel}</h2>
      <section className={s.kontak} aria-label={BANTUAN.kontakLabel}>
        <Avatar inisial={orang.inisial} nama={orang.panggilan} />
        <span className={s.orangTeks}>
          <span className={teks.title}>{orang.panggilan}</span>
          <span className={`${teks.bodyS} ${s.redup}`}>{kontak.peran}</span>
        </span>
        <Tombol varian="secondary" onClick={() => setSheet(true)} aria-haspopup="dialog">Hubungi</Tombol>
      </section>

      <SheetTutup terbuka={sheet} onTutup={tutup} judul="Hubungi panitia">
        <IsiKontak kontak={kontak} nomorAda pesanNomorBelumAda={NOMOR_BELUM_ADA} />
      </SheetTutup>
    </div>
  );
}
