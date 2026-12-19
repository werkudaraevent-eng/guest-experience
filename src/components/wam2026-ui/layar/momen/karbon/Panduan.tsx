"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { Chip, Ikon, Sheet, TombolTautan } from "../../../ui";
import { teks } from "../../../theme/Tema";
import { LANGKAH_KECIL_PANDUAN, TEKS_KEADAAN_KARBON, cariFaktor } from "../../../data/karbon";
import { BarisHitung, Bilah, DaftarTanya, RUTE_KARBON, gabung } from "./bagian";
import { BAGIAN_1, BAGIAN_2, BAGIAN_3, BAGIAN_4, BAGIAN_5, BAGIAN_6, BAGIAN_7, BAGIAN_8, BAGIAN_9, BAGIAN_PANDUAN, JUDUL_PANDUAN, TEKS_PANDUAN } from "./teks-karbon";
import s from "./karbon.module.css";

/*
 * Panduan Jejak karbon, sembilan bagian (desain halaman 14):
 * [46073] [46109] [46175] [46237] [46310] [46372] [46434] [46495] [46559], sheet Semua bagian [46614],
 * belum tersedia [44940].
 */

const JUMLAH = BAGIAN_PANDUAN.length;

function Bagian1() {
  return (
    <>
      <p className={teks.bodyM}>{BAGIAN_1.p1}</p>
      <p className={teks.bodyM}>{BAGIAN_1.p2}</p>
      <div className={s.infoKotak}>
        <Ikon nama="info" className={s.ikonInfo} />
        <p className={teks.bodyS}>{BAGIAN_1.info}</p>
      </div>
    </>
  );
}

function Bagian2() {
  return (
    <>
      <p className={teks.bodyM}>{BAGIAN_2.pengantar}</p>
      <section className={s.kartu} aria-label="Contoh kartu">
        <div className={s.kepalaContoh}>
          <span className={gabung(teks.kicker, s.redup)}>JEJAK KARBONMU</span>
          <Chip>{BAGIAN_2.contohLabel}</Chip>
        </div>
        <div className={s.nilai}>
          <span className={teks.numeralL}>{BAGIAN_2.contohTotal}</span>
          <span className={gabung(teks.bodyS, s.satuan)}>kg CO₂e</span>
        </div>
        <div className={s.bilahBagian} role="img" aria-label={BAGIAN_2.contohBaris.join(", ")}>
          {BAGIAN_2.contohBilah.map((b) => <span key={b.warna} className={s[`w-${b.warna}`]} style={{ width: `${b.persen}%` }} />)}
        </div>
        {BAGIAN_2.contohBaris.map((b) => <p key={b} className={gabung(teks.bodyS, s.redup)}>{b}</p>)}
      </section>
      {BAGIAN_2.poin.map((p) => (
        <div key={p.teks} className={s.poin}>
          <Ikon nama={p.ikon} className={s.ikonMerah} />
          <p className={teks.bodyM}>{p.teks}</p>
        </div>
      ))}
    </>
  );
}

function Bagian3() {
  return (
    <>
      <p className={teks.bodyM}>{BAGIAN_3.pengantar}</p>
      <div className={s.daftar}>{BAGIAN_3.baris.map((b) => <BarisHitung key={b.hitungan} {...b} />)}</div>
      <section className={s.kartu}>
        <h3 className={teks.title}>{BAGIAN_3.keliruJudul}</h3>
        <p className={teks.bodyM}>{BAGIAN_3.keliruTeks}</p>
        <TombolTautan href={RUTE_KARBON.bantuan} varian="secondary" penuh>{BAGIAN_3.bukaBantuan}</TombolTautan>
      </section>
    </>
  );
}

function Bagian4() {
  return (
    <>
      <p className={teks.bodyM}>{BAGIAN_4.pengantar}</p>
      <div className={s.daftar}>{BAGIAN_4.baris.map((b) => <BarisHitung key={b.hitungan} {...b} />)}</div>
      <p className={gabung(teks.bodyM, s.redup)}>{BAGIAN_4.total}</p>
      <p className={gabung(teks.bodyM, s.redup)}>{BAGIAN_4.listrik}</p>
    </>
  );
}

function Bagian5() {
  return (
    <>
      <p className={teks.bodyM}>{BAGIAN_5.pengantar}</p>
      <h3 className={teks.heading2}>{BAGIAN_5.caranyaJudul}</h3>
      <ol className={s.kontenBagian}>
        {BAGIAN_5.caranya.map((c, i) => (
          <li key={c} className={s.poin}>
            <span className={gabung(teks.label, s.nomor)} aria-hidden>{i + 1}</span>
            <p className={teks.bodyM}>{c}</p>
          </li>
        ))}
      </ol>
      <h3 className={teks.heading2}>{BAGIAN_5.contohJudul}</h3>
      <div className={s.daftar}><BarisHitung {...BAGIAN_5.contoh} /></div>
      <p className={gabung(teks.bodyM, s.redup)}>{BAGIAN_5.catatanMobil}</p>
      <h3 className={teks.heading2}>{BAGIAN_5.rombonganJudul}</h3>
      <p className={teks.bodyM}>{BAGIAN_5.rombongan}</p>
    </>
  );
}

function Bagian6() {
  return (
    <>
      <h3 className={teks.heading2}>{BAGIAN_6.detailJudul}</h3>
      <p className={teks.bodyM}>{BAGIAN_6.detail}</p>
      <h3 className={teks.heading2}>{BAGIAN_6.katalogJudul}</h3>
      <p className={teks.bodyM}>{BAGIAN_6.katalog}</p>
      <span className={gabung(teks.kicker, s.redup)}>{BAGIAN_6.caption}</span>
      <div className={s.daftar}>
        {BAGIAN_6.faktor.map((nama) => {
          const f = cariFaktor(nama);
          if (!f) return null;
          return (
            <div key={nama} className={s.barisDaftar}>
              <span>
                <span className={teks.title}>{f.nama}</span>
                <span className={gabung(teks.bodyS, s.redup)}>{f.satuan}</span>
              </span>
              <span className={gabung(teks.title, s.kanan)}>{f.teksNilai}</span>
            </div>
          );
        })}
      </div>
      <p className={gabung(teks.bodyM, s.redup)}>{BAGIAN_6.perluDicek}</p>
    </>
  );
}

function Bagian7() {
  return (
    <>
      <p className={teks.bodyM}>{BAGIAN_7.pengantar}</p>
      <div className={s.daftar}>
        {LANGKAH_KECIL_PANDUAN.map((l) => (
          <div key={l.judul} className={gabung(s.barisDaftar, s.barisDaftarAtas)}>
            <Ikon nama="leaf" className={s.ikonMerah} />
            <span>
              <span className={teks.title}>{l.judul}</span>
              <span className={gabung(teks.bodyM, s.redup)}>{l.teks}</span>
            </span>
          </div>
        ))}
      </div>
    </>
  );
}

function Bagian8() {
  return (
    <>
      <p className={teks.bodyM}>{BAGIAN_8.pengantar}</p>
      <DaftarTanya daftar={BAGIAN_8.daftar} />
    </>
  );
}

function Bagian9() {
  return (
    <>
      <p className={teks.bodyM}>{BAGIAN_9.pengantar}</p>
      <DaftarTanya daftar={BAGIAN_9.daftar} />
      <p className={gabung(teks.bodyM, s.redup)}>{BAGIAN_9.siap}</p>
      <TombolTautan href={RUTE_KARBON.tur(1)} varian="quiet" penuh>{BAGIAN_9.lihatTur}</TombolTautan>
    </>
  );
}

const ISI: Record<number, () => ReactNode> = { 1: Bagian1, 2: Bagian2, 3: Bagian3, 4: Bagian4, 5: Bagian5, 6: Bagian6, 7: Bagian7, 8: Bagian8, 9: Bagian9 };

function HalamanPanduan({ bagian, sheetAwal = false }: { bagian: number; sheetAwal?: boolean }) {
  const [sheet, setSheet] = useState(sheetAwal);
  const Isi = ISI[bagian];
  return (
    <div className={s.halaman}>
      <Bilah judul={JUDUL_PANDUAN} />
      <div className={s.kepalaPanduan}>
        <span className={gabung(teks.titleS, s.pelatihan)}><Ikon nama="graduation-cap" />{TEKS_PANDUAN.pelatihan}</span>
        <button type="button" className={gabung(teks.titleS, s.semuaBagian)} aria-haspopup="dialog" onClick={() => setSheet(true)}>{TEKS_PANDUAN.semuaBagian}</button>
      </div>
      <div className={s.kemajuan}>
        <span className={gabung(teks.bodyS, s.redup)}>Bagian {bagian} dari {JUMLAH}</span>
        <div className={s.titik} role="progressbar" aria-label="Kemajuan panduan" aria-valuemin={1} aria-valuemax={JUMLAH} aria-valuenow={bagian}>
          {BAGIAN_PANDUAN.map((b, i) => <span key={b} data-isi={i < bagian} />)}
        </div>
      </div>
      <h2 className={teks.heading1}>{BAGIAN_PANDUAN[bagian - 1]}</h2>
      <Isi />
      <div className={gabung(s.duaTombol, s.bawah)}>
        {bagian > 1 ? <TombolTautan href={RUTE_KARBON.panduan(bagian - 1)} varian="secondary">{TEKS_PANDUAN.sebelumnya}</TombolTautan> : null}
        {bagian < JUMLAH
          ? <TombolTautan href={RUTE_KARBON.panduan(bagian + 1)}>{TEKS_PANDUAN.berikutnya}</TombolTautan>
          : <TombolTautan href={RUTE_KARBON.utama}>{BAGIAN_9.bukaJejak}</TombolTautan>}
      </div>
      <Sheet terbuka={sheet} onTutup={() => setSheet(false)} judul={TEKS_PANDUAN.semuaBagian} varian="formulir">
        <p className={gabung(teks.bodyS, s.subSheet)}>{TEKS_PANDUAN.ketukPindah}</p>
        <nav className={s.daftarBagian} aria-label="Bagian panduan">
          {BAGIAN_PANDUAN.map((judul, i) => (
            <Link
              key={judul}
              href={RUTE_KARBON.panduan(i + 1)}
              className={gabung(teks.title, s.itemBagian)}
              aria-current={i + 1 === bagian ? "page" : undefined}
              onClick={() => setSheet(false)}
            >
              <Ikon nama="leaf" />
              {i + 1}. {judul}
            </Link>
          ))}
        </nav>
      </Sheet>
    </div>
  );
}

/** Rute `panduan`: bagian 1 dengan sheet Semua bagian terbuka [46614]. */
export function PanduanSemuaBagian() {
  return <HalamanPanduan bagian={1} sheetAwal />;
}

/** Rute `panduan/1` sampai `panduan/9`, satu komponen per bagian. */
export const PANDUAN_PER_BAGIAN = BAGIAN_PANDUAN.map((_, i) => {
  const Layar = () => <HalamanPanduan bagian={i + 1} />;
  Layar.displayName = `PanduanBagian${i + 1}`;
  return Layar;
});

/** [44940] Panduan belum tersedia (modul Jejak karbon mati). */
export function PanduanBelumTersedia() {
  return (
    <div className={s.halaman}>
      <Bilah judul={JUDUL_PANDUAN} />
      <section className={gabung(s.kosong, s.kosongKecil)}>
        <span className={gabung(s.lingkar, s.lingkarBesar)} aria-hidden><Ikon nama="map-trifold" ukuran={32} /></span>
        <h2 className={teks.heading3}>{TEKS_KEADAAN_KARBON.modulMati}</h2>
      </section>
    </div>
  );
}
