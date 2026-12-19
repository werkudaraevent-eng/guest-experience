"use client";

import Link from "next/link";
import { useCallback, useState, type ReactNode } from "react";
import { cariOrang } from "../../../data/orang";
import { RANI_KAMAR, RANI_PERJALANAN, type Kereta } from "../../../data/rani";
import { KONTAK, LAYAR_PERJALANAN, NOMOR_BELUM_ADA } from "../../../data/saya";
import { useDemo } from "../../../shell/Demo";
import { teks } from "../../../theme/Tema";
import { Avatar, Ikon, TabSegmen, Tombol, type IconName } from "../../../ui";
import { RUTE, app } from "../../rute";
import type { PropsLayar } from "../../tipe";
import { BannerIkon, Bilah, IsiKontak, KosongKartu, Memuat, SheetTutup, SkelBaris, SkelKartu } from "./bersama";
import s from "./submenu.module.css";

/*
 * Perjalanan (desain 15): 35771 Berangkat, 35882 Pulang, 35980 Belum diisi, 36019 Jam kumpul berubah,
 * 36134 Memuat, 36186 Offline, 36301 sheet Hubungi koordinator.
 * Desain menulis koordinator "Bima"; data memetakan koordinator ke tokoh Galih (data/saya.ts KONTAK).
 */

export type KeadaanPerjalanan = "normal" | "belum" | "memuat" | "offline" | "kumpul-berubah";
type Arah = "berangkat" | "pulang";

type Props = PropsLayar & { keadaan?: KeadaanPerjalanan; arahAwal?: Arah; sheetAwal?: boolean };

function Langkah({ ikon, judul, akhir, children }: { ikon: IconName; judul?: string; akhir?: boolean; children: ReactNode }) {
  return (
    <li className={s.langkahBaris}>
      <span className={s.penanda} aria-hidden>
        <span className={s.lingkarIkon}><Ikon nama={ikon} /></span>
        {akhir ? null : <span className={s.jalur} />}
      </span>
      <div className={s.langkahIsi} data-akhir={akhir || undefined}>
        {judul ? <h2 className={teks.title}>{judul}</h2> : null}
        {children}
      </div>
    </li>
  );
}

function Keterangan({ children }: { children: ReactNode }) {
  return <p className={`${teks.bodyM} ${s.redup}`}>{children}</p>;
}

function Tiket({ k }: { k: Kereta }) {
  return (
    <div className={s.tiket}>
      <div className={s.rute}>
        <span className={s.ruteUjung}>
          <span className={`${teks.bodyS} ${s.redup}`}>{k.dari}</span>
          <span className={s.jamTiket}>{k.berangkat}</span>
        </span>
        <span className={s.ruteTengah}>
          <Ikon nama="train" />
          <span className={`${teks.bodyS} ${s.redup}`}>{k.durasi}</span>
        </span>
        <span className={s.ruteUjung} data-kanan="true">
          <span className={`${teks.bodyS} ${s.redup}`}>{k.ke}</span>
          <span className={s.jamTiket}>{k.tiba}</span>
        </span>
      </div>
      <div className={s.sobekan} aria-hidden />
      <dl className={s.kolomTiket} style={{ margin: 0 }}>
        <div><dt className={`${teks.kicker} ${s.redup}`}>{LAYAR_PERJALANAN.labelKelas}</dt><dd className={teks.title} style={{ margin: 0 }}>{k.kelas}</dd></div>
        <div><dt className={`${teks.kicker} ${s.redup}`}>{LAYAR_PERJALANAN.labelGerbong}</dt><dd className={teks.title} style={{ margin: 0 }}>{k.gerbong}</dd></div>
        <div><dt className={`${teks.kicker} ${s.redup}`}>{LAYAR_PERJALANAN.labelKursi}</dt><dd className={teks.title} style={{ margin: 0 }}>{k.kursi}</dd></div>
      </dl>
      <p className={`${teks.bodyS} ${s.redup}`}>{k.catatan}</p>
    </div>
  );
}

function BukaPeta() {
  return (
    <Link href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(RANI_PERJALANAN.berangkat.kumpul.split(" · ")[0])}`} target="_blank" rel="noopener noreferrer" className={`${teks.titleS} ${s.tautanPeta}`}>
      <Ikon nama="map-trifold" />
      {LAYAR_PERJALANAN.bukaPeta}
    </Link>
  );
}

function LangkahBerangkat({ kumpulBerubah }: { kumpulBerubah: boolean }) {
  const b = RANI_PERJALANAN.berangkat;
  const kumpul = kumpulBerubah ? b.kumpul.replace(RANI_PERJALANAN.kumpulBerubah.jamLama, RANI_PERJALANAN.kumpulBerubah.jamBaru) : b.kumpul;
  return (
    <ol className={s.langkah} style={{ listStyle: "none", margin: 0, padding: 0 }}>
      <Langkah ikon="map-pin" judul={LAYAR_PERJALANAN.labelKumpul}>
        <Keterangan>{kumpul}</Keterangan>
        <BukaPeta />
      </Langkah>
      <Langkah ikon="train" judul={LAYAR_PERJALANAN.labelKereta}>
        <Tiket k={b.kereta} />
      </Langkah>
      <Langkah ikon="bus" judul={b.bus.nama}>
        <Keterangan>{b.bus.rute}</Keterangan>
      </Langkah>
      <Langkah ikon="buildings" akhir>
        <Link href={app(RUTE.kamar)} className={s.langkahTautan} aria-label={`${LAYAR_PERJALANAN.labelTiba}, ${b.tibaHotel}. Buka ${RANI_KAMAR.judul}`}>
          <span>
            <span className={teks.title}>{LAYAR_PERJALANAN.labelTiba}</span>
            <span className={`${teks.bodyM} ${s.redup}`}>{b.tibaHotel}</span>
          </span>
          <Ikon nama="caret-right" className={s.panah} />
        </Link>
      </Langkah>
    </ol>
  );
}

function LangkahPulang() {
  const p = RANI_PERJALANAN.pulang;
  return (
    <ol className={s.langkah} style={{ listStyle: "none", margin: 0, padding: 0 }}>
      <Langkah ikon="map-pin" judul={LAYAR_PERJALANAN.labelKumpul}>
        <Keterangan>{p.kumpul}</Keterangan>
      </Langkah>
      <Langkah ikon="bus" judul={p.bus.nama}>
        <Keterangan>{p.bus.rute}</Keterangan>
      </Langkah>
      <Langkah ikon="train" judul={LAYAR_PERJALANAN.labelKereta} akhir>
        <Tiket k={p.kereta} />
      </Langkah>
    </ol>
  );
}

export function Perjalanan({ keadaan = "normal", arahAwal, sheetAwal = false }: Props) {
  const { keadaan: hariDemo } = useDemo();
  // Hari terakhir dan sesudah acara: tab Pulang yang dibuka lebih dulu.
  const bawaan: Arah = arahAwal ?? (hariDemo === "hari-4" || hariDemo === "sesudah" ? "pulang" : "berangkat");
  const [arah, setArah] = useState<Arah>(bawaan);
  const [sheet, setSheet] = useState(sheetAwal);
  const tutup = useCallback(() => setSheet(false), []);
  const koordinator = cariOrang(KONTAK.koordinator.orang);

  const isi =
    keadaan === "memuat" ? (
      <Memuat label="Memuat perjalanan">
        <SkelBaris />
        <SkelKartu />
        <SkelBaris />
        <SkelBaris />
      </Memuat>
    ) : keadaan === "belum" ? (
      <KosongKartu ikon="train" judul={LAYAR_PERJALANAN.kosongJudul} isi={LAYAR_PERJALANAN.kosongIsi} />
    ) : (
      <>
        {arah === "berangkat" ? <LangkahBerangkat kumpulBerubah={keadaan === "kumpul-berubah"} /> : <LangkahPulang />}
        <section className={s.kontak} aria-label={KONTAK.koordinator.peran}>
          <Avatar inisial={koordinator.inisial} nama={koordinator.panggilan} />
          <span className={s.orangTeks}>
            <span className={teks.title}>{koordinator.panggilan}</span>
            <span className={`${teks.bodyS} ${s.redup}`}>{KONTAK.koordinator.peran}</span>
          </span>
          <Tombol varian="secondary" onClick={() => setSheet(true)} aria-haspopup="dialog">{LAYAR_PERJALANAN.tombolHubungi}</Tombol>
        </section>
      </>
    );

  return (
    <div className={s.layar}>
      <Bilah judul={LAYAR_PERJALANAN.judul} kembaliKe={app(RUTE.saya)} />
      {keadaan === "offline" ? (
        <BannerIkon nada="peringatan" ikon="wifi-slash">Offline. Data terakhir {RANI_PERJALANAN.dataTerakhir}.</BannerIkon>
      ) : keadaan === "kumpul-berubah" ? (
        <BannerIkon nada="peringatan" ikon="calendar-blank">{RANI_PERJALANAN.kumpulBerubah.teks}</BannerIkon>
      ) : null}
      <TabSegmen
        label="Arah perjalanan"
        nilai={arah}
        onPilih={setArah}
        pilihan={[
          { nilai: "berangkat", label: RANI_PERJALANAN.berangkat.tab },
          { nilai: "pulang", label: RANI_PERJALANAN.pulang.tab },
        ]}
      />
      {isi}
      <SheetTutup terbuka={sheet} onTutup={tutup} judul={LAYAR_PERJALANAN.judulSheetKontak}>
        <IsiKontak kontak={KONTAK.koordinator} nomorAda pesanNomorBelumAda={NOMOR_BELUM_ADA} />
      </SheetTutup>
    </div>
  );
}

export const PerjalananPulang = (p: PropsLayar) => <Perjalanan {...p} arahAwal="pulang" />;
export const PerjalananBelum = (p: PropsLayar) => <Perjalanan {...p} keadaan="belum" arahAwal="berangkat" />;
export const PerjalananKumpulBerubah = (p: PropsLayar) => <Perjalanan {...p} keadaan="kumpul-berubah" arahAwal="berangkat" />;
export const PerjalananMemuat = (p: PropsLayar) => <Perjalanan {...p} keadaan="memuat" arahAwal="berangkat" />;
export const PerjalananOffline = (p: PropsLayar) => <Perjalanan {...p} keadaan="offline" arahAwal="berangkat" />;
export const PerjalananHubungi = (p: PropsLayar) => <Perjalanan {...p} sheetAwal arahAwal="berangkat" />;
