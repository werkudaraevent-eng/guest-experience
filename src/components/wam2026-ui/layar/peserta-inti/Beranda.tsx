"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { EVENT, cariSesi, sesiHari } from "../../data/agenda";
import { RANI_ANGKA, RANI_PERJALANAN } from "../../data/rani";
import { BERANDA_WRAPPED } from "../../data/wrapped";
import { cariKelompok } from "../../data/orang";
import { PETA } from "../../data/batu";
import { GTS_INFO } from "../../data/game-gts";
import { HARI_LAGI_SEBELUM_ACARA, labelHari, nomorHari, progresSesi, rentangJam, sapaan, sorotanBeranda } from "../../data/keadaan";
import type { KeadaanHari, Sesi } from "../../data/types";
import { useDemo } from "../../shell/Demo";
import { teks } from "../../theme/Tema";
import { Banner, HeaderLabel, Ikon, IkonTombol, KeadaanGalat, LencanaKelompok, Progres, Skeleton, Tombol, TombolTautan, type IconName } from "../../ui";
import { KartuBerandaBingo } from "../game/bingo/KartuBerandaBingo";
import { KartuBerandaGts } from "../game/gts/KartuBerandaGts";
import { KartuBerandaKaraoke } from "../game/karaoke/KartuBerandaKaraoke";
import { KartuBerandaVote } from "../game/karaoke/vote/KartuBerandaVote";
import { KartuBerandaWahana } from "../game/wahana/KartuBerandaWahana";
import { KartuJejakKarbonBeranda } from "../momen/karbon/KartuBeranda";
import type { PropsLayar } from "../tipe";
import { RUTE, app } from "../rute";
import s from "./beranda.module.css";

/*
 * Beranda peserta (Rani). Sumber: halaman 06 (613 Sedang berlangsung, 833 Kosong, 732 Hari ini selesai),
 * halaman 07 Beranda keadaan (7672 H-minus, 7360 hari berangkat, 7568 absen menyala, 7880 kumpul besok berubah,
 * 7464 malam Night Bingo, 7776 acara berakhir, 7256 gagal, 7152 memuat, 7048 offline), halaman 11 (5892 kartu
 * Sekitar hotel), halaman 14 (45892 kartu Jejak karbon, komponen area momen), halaman 27 (12193 WAM Wrapped dibuka)
 * dan kartu Beranda tiap game
 * (73672 GTS, 76281 Night Bingo, 75024 Karaoke, 108755 Vote, 77679 Wahana; komponen area game).
 *
 * `tampil` "otomatis" memilih dari keadaan hari demo: H-3 = H-minus, Hari 1 = hari berangkat, Hari 2 sampai 4 =
 * kartu sesi dari data/keadaan.ts, sesudah acara = WAM Wrapped dibuka (12193). 7776 acara berakhir lewat
 * beranda/berakhir. Keadaan lain dibuka lewat sub-rute beranda/...
 * Kartu Jejak karbon versi ringkas (129 kg CO₂e dan persentase) dipakai di 732, 7464, 7776, dan 12193.
 */

export type TampilBeranda =
  | "otomatis" | "kosong" | "selesai" | "kumpul-berubah" | "absen" | "malam" | "berakhir"
  | "gts" | "karaoke" | "vote" | "gagal" | "memuat" | "offline";

const FOTO_PAGI = [1, 2, 3, 4].map((n) => `/dev/wam2026-ui/foto-beranda-${n}.jpg`);
const FOTO_MALAM = [1, 2, 3, 4].map((n) => `/dev/wam2026-ui/foto-beranda-malam-${n}.jpg`);

/** Teks khusus keadaan, persis desain. */
const TEKS = {
  amKicker: "WERKUDARA ANNUAL MEETING",
  amLokasi: "Kota Batu · 5 sampai 8 Jan 2027",
  persiapan: { judul: "Persiapan berangkat", isi: "Ceklis sebelum berangkat" },
  labelBerangkat: "Hari 1/4  ·  Yogyakarta",
  kereta: { kicker: "SEGERA  ·  KEBERANGKATAN", satuan: "menit lagi berangkat", tiket: "Lihat tiket" },
  gtsIsi: "Spot Batu · 4 tingkat dan bonus · sekitar 20 menit",
  gtsProgres: "Game 1 · Hari 1 di kereta · 2 sesi",
  gtsTombol: "Dibuka setelah kereta berangkat",
  absen: { judul: "Absen wajah di pintu Aula Utama", isi: "Dibuka 07.45 · tablet panitia" },
  kumpul: { judul: "Kumpul besok jadi 08.15", isi: "Tadinya 08.30" },
  kosong: { kicker: "HARI INI", judul: "Agenda belum terbit", isi: "Kamu akan diberi kabar" },
  berakhir: { sapaan: "ACARA SELESAI", label: "Hari 4/4  ·  Kota Batu", kicker: "SURVEI EVALUASI", judul: "Isi survei evaluasi", isi: "5 menit · dibuka sampai 9 Jan" },
  gtsLabel: "Hari 1/4  ·  Di kereta ke Kota Batu",
  gagalBanner: "Agenda belum dapat dimuat.",
  gagalJudul: "Belum dapat dimuat",
  gagalIsi: "Periksa sambungan internetmu, lalu coba lagi.",
  cobaLagi: "Coba lagi",
  offline: "Offline. Data terakhir 07.38.",
};

/* ---------- Bagian ---------- */

function Kepala({ salam, label, titik }: { salam: string; label: string; titik?: { jumlah: number; aktif: number } }) {
  return (
    <>
      <HeaderLabel>{EVENT.headerLabel}</HeaderLabel>
      <section className={s.sapaan}>
        <span className={s.gumpalan} aria-hidden />
        <div className={s.sapaanTeks}>
          <p className={`${teks.kicker} ${s.redup}`}>{salam}</p>
          <h1 className={teks.displayXl}>Rani</h1>
          <p className={teks.titleS}>{label}</p>
        </div>
        <div className={s.kanan}>
          <IkonTombol ikon="bell" label="Notifikasi" href={app(RUTE.notifikasi)} />
          {titik && titik.jumlah > 1 ? (
            <div className={s.titik} aria-hidden>
              {Array.from({ length: titik.jumlah }, (_, i) => <span key={i} data-aktif={i === titik.aktif} />)}
            </div>
          ) : null}
        </div>
      </section>
      <div className={s.garis} aria-hidden />
    </>
  );
}

/** Judul hero sesi dipecah sebelum kata terakhir (desain: "Pemaparan / departemen", "Night / Bingo"). */
function JudulPecah({ judul }: { judul: string }) {
  const kata = judul.split(" ");
  if (kata.length < 2 || kata.length > 3) return <>{judul}</>;
  return <>{`${kata.slice(0, -1).join(" ")} `}<br />{kata.at(-1)}</>;
}

type IsiHero = { kicker: string; judul: string; sub: string; progres?: number; href?: string; pecah?: boolean };

/** Kartu utama 358 x 220: KV Shaping Tomorrow, scrim, teks putih. */
function Hero({ kicker, judul, sub, progres, href, pecah }: IsiHero) {
  const isi = (
    <>
      <img className={s.kv} src="/dev/wam2026-ui/kv-shaping-tomorrow.jpg" alt="" width={358} height={220} fetchPriority="high" />
      <span className={s.scrim} aria-hidden />
      <span className={s.lapis}>
        <span className={teks.kicker}>{kicker}</span>
        <span className={teks.displayM}>{pecah ? <JudulPecah judul={judul} /> : judul}</span>
        <span className={teks.titleS}>{sub}</span>
        {progres !== undefined ? (
          <span className={s.jalur} role="progressbar" aria-label="Kemajuan sesi" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progres * 100)}>
            <span style={{ width: `${Math.round(progres * 100)}%` }} />
          </span>
        ) : null}
      </span>
    </>
  );
  if (href) return <Link href={href} className={s.kartuSesi} data-utama="true" aria-label={`${kicker}: ${judul}`}>{isi}</Link>;
  return <section className={s.kartuSesi} data-utama="true" aria-label={`${kicker}: ${judul}`}>{isi}</section>;
}

/** Kartu sesi samping 300 x 180 (Selesai, Akan datang). */
function KartuSamping({ sesi, label }: { sesi: Sesi; label: string }) {
  return (
    <Link href={app(RUTE.sesi(sesi.id))} className={s.kartuSesi}>
      <span className={`${teks.kicker} ${s.redup}`}>{label}  ·  {sesi.mulai}</span>
      <span className={teks.heading1}>{sesi.judul}</span>
      <span className={`${teks.bodyS} ${s.redup}`}>{sesi.tempat}</span>
    </Link>
  );
}

type KartuCarousel = { kunci: string; samping?: { sesi: Sesi; label: string }; utama?: IsiHero };

/** Carousel sesi: kartu Selesai di kiri, kartu utama, Akan datang di kanan. Titik indikator di kepala. */
function Carousel({ kartu, onAktif }: { kartu: KartuCarousel[]; onAktif: (i: number) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const awal = Math.max(0, kartu.findIndex((k) => k.utama));
  const kunci = kartu.map((k) => k.kunci).join("|");

  useEffect(() => {
    const el = ref.current;
    const target = el?.children[awal] as HTMLElement | undefined;
    if (el && target) el.scrollLeft = target.offsetLeft - el.offsetLeft - 16;
    onAktif(awal);
  }, [awal, kunci, onAktif]);

  const geser = () => {
    const el = ref.current;
    if (!el) return;
    onAktif(Math.min(kartu.length - 1, Math.round(el.scrollLeft / (el.clientWidth - 16))));
  };

  return (
    <div ref={ref} className={s.carousel} aria-label="Sesi hari ini" onScroll={geser}>
      {kartu.map((k) => (k.utama ? <Hero key={k.kunci} {...k.utama} /> : k.samping ? <KartuSamping key={k.kunci} {...k.samping} /> : null))}
    </div>
  );
}

/** Kartu pengumuman 358 x 78: ikon di tile 40, judul, isi, panah. */
function KartuInfo({ ikon, judul, isi, href }: { ikon: IconName; judul: string; isi: string; href: string }) {
  return (
    <Link href={href} className={s.info}>
      <span className={s.infoIkon} aria-hidden><Ikon nama={ikon} /></span>
      <span className={s.infoTeks}>
        <span className={`${teks.titleS} ${s.infoJudul}`}>{judul}</span>
        <span className={`${teks.bodyS} ${s.redup}`}>{isi}</span>
      </span>
      <Ikon nama="caret-right" />
    </Link>
  );
}

function KartuMisi() {
  const kelompok = cariKelompok("paralayang");
  return (
    <section className={s.kartu} aria-label="Misi kelompok">
      <div className={s.barisJudul}>
        <p className={`${teks.kicker} ${s.redup}`}>MISI  ·  {kelompok?.nama.toUpperCase()}</p>
        <Link href={app(RUTE.misi)} className={`${teks.titleS} ${s.tautan}`}>Lihat misi</Link>
      </div>
      <div className={s.angka}>
        <span className={`${teks.numeralL} ${s.angkaPrimary}`}>{RANI_ANGKA.poinKelompok}</span>
        <span className={`${teks.mont12ls8} ${s.redup} ${s.satuan}`}>POIN KELOMPOK</span>
      </div>
      <Progres nilai={RANI_ANGKA.misiKelompokSelesai / RANI_ANGKA.misiKelompokTotal} label="Misi kelompok selesai" />
      <p className={`${teks.bodyS} ${s.redup}`}>
        {RANI_ANGKA.misiKelompokSelesai} dari {RANI_ANGKA.misiKelompokTotal} selesai  ·  misi mandirimu {RANI_ANGKA.poinMisiMandiri}
      </p>
    </section>
  );
}

function KartuMomen({ foto }: { foto: string[] }) {
  return (
    <section className={s.kartu} aria-label="Momen">
      <p className={`${teks.kicker} ${s.redup}`}>MOMEN</p>
      <div className={s.foto}>
        {foto.map((src) => <img key={src} src={src} alt="" width={75} height={76} loading="lazy" />)}
      </div>
      <Link href={app(RUTE.momen)} className={`${teks.titleS} ${s.ajakan}`}>
        Lihat semua momen hari ini
        <Ikon nama="caret-right" ukuran={20} />
      </Link>
    </section>
  );
}

/** Kartu Sekitar hotel (5892): miniatur lingkaran 3 km dengan titik hotel dan empat kategori. */
function KartuSekitarHotel() {
  return (
    <Link href={app(RUTE.peta)} className={s.sekitar}>
      <span className={s.miniatur} aria-hidden>
        <span className={s.lingkar} />
        <span className={s.titikHotel} />
        <span className={s.titikKat} data-kat="makan" />
        <span className={s.titikKat} data-kat="wisata" />
        <span className={s.titikKat} data-kat="ibadah" />
        <span className={s.titikKat} data-kat="atm" />
      </span>
      <span className={s.infoTeks}>
        <span className={teks.title}>{PETA.kartuJudul}</span>
        <span className={`${teks.bodyS} ${s.redup}`}>{PETA.kartuTeks}</span>
      </span>
      <Ikon nama="caret-right" ukuran={20} className={s.redup} />
    </Link>
  );
}

/** Kartu Jejak karbon ringkas (732, 7464, 7776, 12193): angka total dan persentase per bagian. */
function KartuKarbonRingkas() {
  const k = RANI_ANGKA.jejakKarbon;
  return (
    <Link href={app(RUTE.jejakKarbon)} className={s.kartu} aria-label={`Jejak karbon ${k.totalKg} ${k.satuan}`}>
      <span className={`${teks.kicker} ${s.redup}`}>JEJAK KARBON</span>
      <span className={s.angkaKecil}>
        <span className={teks.numeralM}>{k.totalKg}</span>
        <span className={`${teks.titleS} ${s.redup}`}>{k.satuan}</span>
      </span>
      <span className={`${teks.bodyS} ${s.redup}`}>{k.rincian.map((r) => `${r.bagian} ${r.persen}%`).join(", ")}</span>
    </Link>
  );
}

/** Kartu bawah halaman 06: Misi, Jejak karbon (rincian kg dari komponen momen, atau ringkas), Momen, Sekitar hotel. */
function KartuBawah({ malam, tanpaPeta, karbonRingkas }: { malam?: boolean; tanpaPeta?: boolean; karbonRingkas?: boolean }) {
  return (
    <>
      <KartuMisi />
      {karbonRingkas ? <KartuKarbonRingkas /> : <KartuJejakKarbonBeranda keadaan="terisi" />}
      <KartuMomen foto={malam ? FOTO_MALAM : FOTO_PAGI} />
      {tanpaPeta ? null : <KartuSekitarHotel />}
    </>
  );
}

/** Kartu Kereta (7360): rute, hitung mundur, peron, gerbong, kursi, Lihat tiket. */
function KartuKereta() {
  const b = RANI_PERJALANAN.berangkat;
  const k = b.kereta;
  return (
    <section className={s.kereta} aria-label={`Kereta ke ${k.ke}`}>
      <p className={`${teks.kicker} ${s.redup}`}>{TEKS.kereta.kicker}</p>
      <h2 className={teks.heading1}>Kereta ke {k.ke}</h2>
      <div className={s.rute}>
        <span className={teks.titleS}>{k.dari} · {k.berangkat}</span>
        <span className={s.ruteGaris} aria-hidden />
        <Ikon nama="train" />
        <span className={s.ruteGaris} aria-hidden />
        <span className={teks.titleS}>{k.ke} · tiba {k.tiba}</span>
      </div>
      <div className={s.hitung}>
        <span className={teks.numeralL}>{b.menitLagiBerangkat}</span>
        <span className={`${teks.bodyS} ${s.redup}`}>{TEKS.kereta.satuan}</span>
      </div>
      <dl className={s.detailKereta}>
        {[["Peron", b.peron], ["Gerbong", k.gerbong], ["Kursi", k.kursi]].map(([l, n]) => (
          <div key={l}>
            <dt className={`${teks.label} ${s.redup}`}>{l}</dt>
            <dd className={teks.heading3}>{n}</dd>
          </div>
        ))}
      </dl>
      <TombolTautan varian="secondary" penuh href={app(RUTE.perjalanan)}>{TEKS.kereta.tiket}</TombolTautan>
    </section>
  );
}

/** Kartu Guess the Spot sebelum dibuka (7360, desain final): tombol Secondary Nonaktif. */
function KartuGtsTutup() {
  const kelompok = cariKelompok("paralayang");
  return (
    <section className={s.kartuGame} aria-labelledby="beranda-gts-tutup">
      <p className={`${teks.kicker} ${s.redup}`}>{GTS_INFO.nama.toUpperCase()}</p>
      <h2 id="beranda-gts-tutup" className={teks.heading2}>{GTS_INFO.judul}</h2>
      <p className={`${teks.bodyS} ${s.redup}`}>{TEKS.gtsIsi}</p>
      <div className={s.tim}>
        <LencanaKelompok kelompok={kelompok} />
        <span className={s.infoTeks}>
          <span className={teks.title}>Kelompok {kelompok.nama}</span>
          <span className={`${teks.bodyS} ${s.redup}`}>{TEKS.gtsProgres}</span>
        </span>
      </div>
      <Tombol varian="secondary" penuh disabled>{TEKS.gtsTombol}</Tombol>
    </section>
  );
}

/* ---------- Susunan halaman ---------- */

function Halaman({ salam, label, kartu, sebelumKonten, children }: { salam: string; label: string; kartu: KartuCarousel[]; sebelumKonten?: ReactNode; children?: ReactNode }) {
  const [aktif, setAktif] = useState(0);
  return (
    <>
      <Kepala salam={salam} label={label} titik={{ jumlah: kartu.length, aktif }} />
      {sebelumKonten}
      <Carousel kartu={kartu} onAktif={setAktif} />
      <div className={s.konten}>{children}</div>
    </>
  );
}

const kartuSesi = (sesi: Sesi, kicker: string, keadaan?: KeadaanHari): KartuCarousel => ({
  kunci: sesi.id,
  utama: { kicker, judul: sesi.judul, sub: `${sesi.tempat} · ${rentangJam(sesi)}`, href: app(RUTE.sesi(sesi.id)), pecah: true, progres: keadaan ? progresSesi(sesi, keadaan) : undefined },
});
const samping = (sesi: Sesi | undefined, label: string): KartuCarousel[] => (sesi ? [{ kunci: sesi.id, samping: { sesi, label } }] : []);

/** Kartu carousel hari ini dari data/keadaan.ts (613). */
function kartuHariIni(keadaan: KeadaanHari): KartuCarousel[] {
  const { sebelum, sekarang, nanti } = sorotanBeranda(keadaan);
  const utama: KartuCarousel[] = sekarang
    ? [kartuSesi(sekarang, "SEDANG BERLANGSUNG", keadaan)]
    : nanti ? [kartuSesi(nanti, `SEGERA  ·  ${nanti.mulai}`)] : [];
  return [...samping(sebelum, "SELESAI"), ...utama, ...samping(sekarang ? nanti : undefined, "AKAN DATANG")];
}

function sesi(id: string): Sesi {
  const x = cariSesi(id);
  if (!x) throw new Error(`Sesi ${id} tidak ada di data`);
  return x;
}

function kartuTetap(sekarang: Sesi, kicker: string, opsi: { sebelum?: string; nanti?: string; progres?: number } = {}): KartuCarousel[] {
  const utama = kartuSesi(sekarang, kicker);
  if (opsi.progres !== undefined && utama.utama) utama.utama.progres = opsi.progres;
  return [...samping(opsi.sebelum ? sesi(opsi.sebelum) : undefined, "SELESAI"), utama, ...samping(opsi.nanti ? sesi(opsi.nanti) : undefined, "AKAN DATANG")];
}

/** Lebar isi jalur kemajuan di sampel desain (104 dari 318) untuk keadaan dengan jam tetap. */
const PROGRES_DESAIN = 104 / 318;

function BerandaHMinus() {
  const n = HARI_LAGI_SEBELUM_ACARA;
  return (
    <>
      <Kepala salam="SELAMAT PAGI" label={`${n} hari lagi  ·  ${EVENT.kota}`} />
      <div className={s.carousel}>
        <Hero kicker={TEKS.amKicker} judul={`${n} hari lagi`} sub={TEKS.amLokasi} />
      </div>
      <div className={s.konten}>
        <KartuInfo ikon="check-circle" judul={TEKS.persiapan.judul} isi={TEKS.persiapan.isi} href={app(RUTE.ceklis("h0-persiapan"))} />
      </div>
    </>
  );
}

function BerandaBerangkat() {
  const kumpul = sesi("h1-kumpul");
  return (
    <>
      <Kepala salam="SELAMAT PAGI" label={TEKS.labelBerangkat} />
      <div className={s.carousel}>
        <Hero kicker={`BERLANGSUNG  ·  ${kumpul.mulai}`} judul={kumpul.judul} sub={`${kumpul.tempat} · ${kumpul.mulai}`} href={app(RUTE.sesi(kumpul.id))} pecah />
      </div>
      <div className={s.konten}>
        <KartuKereta />
        <KartuGtsTutup />
      </div>
    </>
  );
}

function BerandaBerakhir() {
  const b = TEKS.berakhir;
  return (
    <>
      <Kepala salam={b.sapaan} label={b.label} />
      <div className={s.carousel}>
        <Hero kicker={b.kicker} judul={b.judul} sub={b.isi} pecah />
      </div>
      <div className={s.konten}><KartuBawah tanpaPeta karbonRingkas /></div>
    </>
  );
}

/** Sesudah acara (12193): kartu WAM Wrapped, Misi dengan peringkat Misi, pasangan Jejak karbon dan Momen. */
function BerandaWrapped() {
  const w = BERANDA_WRAPPED;
  const kelompok = cariKelompok("paralayang");
  return (
    <>
      <Kepala salam={w.salam} label={w.label} />
      <div className={`${s.konten} ${s.kontenWrapped}`}>
        <section className={s.kartu} aria-labelledby="beranda-wrapped">
          <p className={`${teks.label} ${s.redup}`}>{w.kartuLabel}</p>
          <h2 id="beranda-wrapped" className={teks.heading2}>{w.kartuJudul}</h2>
          <p className={`${teks.bodyS} ${s.redup}`}>{w.kartuIsi}</p>
          <TombolTautan penuh href={app(RUTE.wrapped)}>{w.kartuTombol}</TombolTautan>
        </section>
        <section className={s.kartu} aria-label="Misi kelompok">
          <div className={s.barisJudul}>
            <p className={`${teks.kicker} ${s.redup}`}>MISI  ·  {kelompok.nama.toUpperCase()}</p>
            <Link href={app(RUTE.misi)} className={`${teks.titleS} ${s.tautan}`}>Lihat misi</Link>
          </div>
          <div className={s.angka}>
            <span className={`${teks.numeralL} ${s.angkaPrimary}`}>{RANI_ANGKA.poinKelompok}</span>
            <span className={`${teks.mont12ls8} ${s.redup} ${s.satuan}`}>{w.misiSatuan}</span>
          </div>
          <Progres nilai={RANI_ANGKA.misiKelompokSelesai / RANI_ANGKA.misiKelompokTotal} label="Misi kelompok selesai" />
          <p className={`${teks.bodyS} ${s.redup}`}>{w.misiRingkas}</p>
        </section>
        <div className={s.pasangan}>
          <KartuKarbonRingkas />
          <Link href={app(RUTE.momen)} className={s.kartu} aria-label={`Momen, ${w.momenJumlah}`}>
            <span className={`${teks.kicker} ${s.redup}`}>MOMEN</span>
            <span className={teks.displayM}>{w.momenJumlah}</span>
            <span className={`${teks.bodyS} ${s.redup}`}>{w.momenIsi}</span>
          </Link>
        </div>
      </div>
    </>
  );
}

function BerandaMemuat() {
  return (
    <>
      <Kepala salam="SELAMAT PAGI" label="Hari 2/4  ·  Kota Batu" />
      <div className={s.memuat} role="status" aria-label="Memuat Beranda">
        <div className={s.skelHero}>
          <Skeleton lebar={96} batang />
          <Skeleton lebar={240} tinggi={32} />
          <Skeleton lebar={200} tinggi={32} />
          <Skeleton lebar={160} tinggi={14} batang />
        </div>
        <div className={s.skelKartu}>
          <Skeleton lebar={80} batang />
          <Skeleton lebar={160} tinggi={32} />
          <Skeleton lebar={240} batang />
        </div>
        <div className={s.skelPasangan}>
          <div className={s.skelFoto} />
          <div className={s.skelFoto} />
        </div>
      </div>
    </>
  );
}

function BerandaGagal({ onCoba }: { onCoba: () => void }) {
  return (
    <>
      <Kepala salam="SELAMAT PAGI" label="Hari 2/4  ·  Kota Batu" />
      <div className={s.bannerSlot}>
        <div className={s.bannerGagal} role="alert">
          <Ikon nama="warning-circle" className={s.ikonGagal} />
          <span className={`${teks.bodyS} ${s.bannerPesan}`}>{TEKS.gagalBanner}</span>
          <button type="button" className={`${teks.titleS} ${s.bannerAksi}`} onClick={onCoba}>{TEKS.cobaLagi}</button>
        </div>
      </div>
      <div className={s.gagalTengah}>
        <div className={s.gagalKotak}>
          <KeadaanGalat judul={TEKS.gagalJudul} isi={TEKS.gagalIsi} aksi={<Tombol onClick={onCoba}>{TEKS.cobaLagi}</Tombol>} />
        </div>
      </div>
    </>
  );
}

/** Hari acara penuh (613 dan turunannya). */
function BerandaHari({ keadaan, info, offline }: { keadaan: KeadaanHari; info?: ReactNode; offline?: boolean }) {
  const hari = nomorHari(keadaan);
  const game = hari === 3 ? <KartuBerandaWahana /> : null;
  return (
    <Halaman
      salam={sapaan(keadaan)}
      label={labelHari(keadaan)}
      kartu={kartuHariIni(keadaan)}
      sebelumKonten={offline ? <div className={s.bannerSlot}><Banner jenis="offline">{TEKS.offline}</Banner></div> : undefined}
    >
      {info}
      {game}
      <KartuBawah />
    </Halaman>
  );
}

/* ---------- Layar ---------- */

export function BerandaPeserta({ tampil = "otomatis" }: Partial<PropsLayar> & { tampil?: TampilBeranda }) {
  const { keadaan } = useDemo();
  const [mode, setMode] = useState<TampilBeranda>(tampil);
  const [tampilLalu, setTampilLalu] = useState(tampil);
  if (tampil !== tampilLalu) {
    setTampilLalu(tampil);
    setMode(tampil);
  }

  // Coba lagi di keadaan gagal: skeleton sebentar, lalu Beranda Hari 2.
  useEffect(() => {
    if (mode !== "memuat" || tampil !== "gagal") return;
    const t = window.setTimeout(() => setMode("otomatis"), 900);
    return () => window.clearTimeout(t);
  }, [mode, tampil]);

  const hariDua: KeadaanHari = "hari-2";
  switch (mode) {
    case "memuat":
      return <BerandaMemuat />;
    case "gagal":
      return <BerandaGagal onCoba={() => setMode("memuat")} />;
    case "offline":
      return <BerandaHari keadaan={hariDua} offline />;
    case "kosong":
      return (
        <>
          <Kepala salam="SELAMAT PAGI" label="Hari 2/4  ·  Kota Batu" />
          <div className={s.carousel}><Hero kicker={TEKS.kosong.kicker} judul={TEKS.kosong.judul} sub={TEKS.kosong.isi} /></div>
          <div className={s.konten}><KartuBawah /></div>
        </>
      );
    case "selesai": {
      const besok = sesiHari(3)[0];
      return (
        <>
          <Kepala salam="SELAMAT PAGI" label="Hari 2/4  ·  Kota Batu" />
          <div className={s.carousel}>
            <Hero kicker="HARI KE-2" judul="Hari ini selesai" sub={`Besok ${besok.mulai}  ·  ${besok.judul}`} href={app(RUTE.sesi(besok.id))} />
          </div>
          <div className={s.konten}><KartuBawah karbonRingkas /></div>
        </>
      );
    }
    case "kumpul-berubah":
      return (
        <BerandaHari
          keadaan={hariDua}
          info={<KartuInfo ikon="calendar-blank" judul={TEKS.kumpul.judul} isi={TEKS.kumpul.isi} href={app(RUTE.sesi("h3-kumpul"))} />}
        />
      );
    case "absen":
      return (
        <Halaman salam="SELAMAT PAGI" label="Hari 2/4  ·  Kota Batu" kartu={kartuTetap(sesi("h2-pemaparan"), "SEGERA  ·  08.00", { nanti: "h2-bingo" })}>
          <KartuInfo ikon="user-focus" judul={TEKS.absen.judul} isi={TEKS.absen.isi} href={app(RUTE.sesi("h2-pemaparan"))} />
        </Halaman>
      );
    case "malam":
      return (
        <Halaman salam="SELAMAT MALAM" label="Hari 2/4  ·  Kota Batu" kartu={kartuTetap(sesi("h2-bingo"), "SEDANG BERLANGSUNG", { sebelum: "h2-rehat", progres: PROGRES_DESAIN })}>
          <KartuBerandaBingo />
          <KartuBawah malam karbonRingkas />
        </Halaman>
      );
    case "gts":
      return (
        <Halaman salam="SELAMAT SIANG" label={TEKS.gtsLabel} kartu={kartuTetap(sesi("h1-kereta"), "SEDANG BERLANGSUNG", { sebelum: "h1-kumpul", progres: PROGRES_DESAIN })}>
          <KartuBerandaGts />
          <KartuBawah />
        </Halaman>
      );
    case "karaoke":
    case "vote":
      return (
        <Halaman salam="SELAMAT MALAM" label="Hari 2/4  ·  Kota Batu" kartu={kartuTetap(sesi("h2-karaoke"), "SEDANG BERLANGSUNG", { sebelum: "h2-bingo", progres: PROGRES_DESAIN })}>
          {mode === "karaoke" ? <KartuBerandaKaraoke /> : <KartuBerandaVote />}
          <KartuBawah malam />
        </Halaman>
      );
    case "berakhir":
      return <BerandaBerakhir />;
    default:
      if (keadaan === "h-3") return <BerandaHMinus />;
      if (keadaan === "hari-1") return <BerandaBerangkat />;
      if (keadaan === "sesudah") return <BerandaWrapped />;
      return <BerandaHari keadaan={keadaan} />;
  }
}
