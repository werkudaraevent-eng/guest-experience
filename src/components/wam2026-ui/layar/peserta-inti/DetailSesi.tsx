"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { cariHari, cariSesi } from "../../data/agenda";
import { BINGO_INFO, BINGO_PAPAN_PARALAYANG } from "../../data/game-bingo";
import { GTS_INFO } from "../../data/game-gts";
import { KARAOKE_INFO } from "../../data/game-karaoke";
import { WAHANA_INFO } from "../../data/game-wahana";
import { menit, rentangJam, statusSesi } from "../../data/keadaan";
import { cariKelompok, cariOrang } from "../../data/orang";
import { KONTAK } from "../../data/saya";
import type { Sesi, StatusSesi } from "../../data/types";
import { useDemo } from "../../shell/Demo";
import { teks } from "../../theme/Tema";
import { Banner, ChipJenis, ChipStatus, Ikon, KeadaanGalat, LencanaKelompok, Sheet, Skeleton, Tombol, TombolTautan, type IconName } from "../../ui";
import type { PropsLayar } from "../tipe";
import { RUTE, app } from "../rute";
import { Agenda, JADWAL_BERUBAH, RUTE_GAME, SESI_DIBATALKAN, TEKS_AGENDA } from "./Agenda";
import { CeklisBlok } from "./Ceklis";
import { TITIK_SESI, tautanPeta } from "./PetaTitik";
import s from "./detail-sesi.module.css";

/*
 * Detail sesi: sheet bawah di atas Agenda hari sesi itu (desain menggambar detail sebagai sheet, bukan layar Top bar).
 * Sumber: halaman 09 (9299, 123089, 123218, 123374, 123510, 10209, 10100, 9991, 9882, 9773, 9664, 9555)
 * dan halaman 10 (10385, 10569, 10716, sheet kecil 10933 dan 11054).
 */

export type TampilDetail = "memuat" | "dibatalkan" | "jadwal-berubah" | "hadir" | "tidak-hadir" | "berlangsung" | "berikutnya";
export type TampilCeklis = "biasa" | "offline" | "semua";

/** Teks tetap layar Detail sesi, persis seperti desain. */
export const TEKS_DETAIL = {
  absen: "Absen lewat scan wajah di tablet pintu ruang.",
  hadir: "Hadir 07.52",
  tidakHadir: "Tidak tercatat hadir",
  hubungiPanitia: "Hubungi panitia",
  dibatalkan: "Sesi ini dibatalkan.",
  lihatPeta: "Lihat di peta",
  dressCode: "DRESS CODE",
  dibawa: "YANG PERLU DIBAWA",
  sheetAbsen: {
    judul: "Kapan absen dibuka?",
    isi: "Absen dibuka 30 menit sebelum mulai sampai 30 menit sesudah selesai. Absen lewat scan wajah di tablet pintu ruang.",
    tombol: "Mengerti",
  },
  sheetHubungi: { judul: "Hubungi panitia", tombol: "Hubungi", tutup: "Tutup" },
  jamDiubah: "10.20",
  berlangsung: "Sedang berlangsung",
} as const;

/** Teks kartu game yang berbeda dari data game, diambil persis dari desain 123089 dan 123510. */
const TEKS_GAME = {
  gtsIsi: "Spot Batu · 4 tingkat dan bonus · sekitar 20 menit",
  gtsProgres: "Game 1 · Hari 1 di kereta · 2 sesi",
  gtsTombol: "Dibuka setelah kereta berangkat",
  wahanaRingkas: "17 wahana sah · 338 rata-rata + 75 bonus jelajah",
  karaokePenonton: { sudah: 41, total: 50 },
} as const;

function durasi(sesi: Sesi): string {
  if (!sesi.selesai || sesi.jenis === "Game") return "";
  const m = menit(sesi.selesai) - menit(sesi.mulai);
  if (!(m > 0)) return "";
  const jam = Math.floor(m / 60);
  const sisa = m % 60;
  return [jam ? `${jam} jam` : "", sisa ? `${sisa} menit` : ""].filter(Boolean).join(" ");
}

function teksWaktu(sesi: Sesi): string {
  if (sesi.waktuDetail) return sesi.waktuDetail;
  return [cariHari(sesi.hari).tanggal, rentangJam(sesi), durasi(sesi)].filter(Boolean).join(" · ");
}

function Baris({ ikon, children, nada }: { ikon: IconName; children: ReactNode; nada?: "sukses" | "peringatan" }) {
  return (
    <div className={s.baris} data-nada={nada}>
      <span className={s.barisIkon} aria-hidden><Ikon nama={ikon} /></span>
      {children}
    </div>
  );
}

/* ---------- Kartu game ---------- */

function ChipLangsung({ sisa }: { sisa?: string }) {
  return (
    <div className={s.statusGame}>
      <span className={s.chipLangsung}><Ikon nama="timer" ukuran={16} />{TEKS_DETAIL.berlangsung}</span>
      {sisa ? <span className={s.chipSisa}><Ikon nama="clock" ukuran={16} />{sisa}</span> : null}
    </div>
  );
}

function KartuGame({ sesi, berlangsung }: { sesi: Sesi; berlangsung: boolean }) {
  const rute = sesi.game ? RUTE_GAME[sesi.game] : undefined;
  if (!rute) return null;
  const paralayang = cariKelompok("paralayang");
  let label = "";
  let isi: ReactNode = null;
  let tombol = "";
  let sisa: string | undefined;
  if (sesi.game === "guess-the-spot") {
    label = GTS_INFO.nama.toUpperCase();
    tombol = TEKS_GAME.gtsTombol;
    isi = (
      <>
        <h3 className={`${teks.heading2} ${s.gameJudul}`}>{GTS_INFO.judul}</h3>
        <p className={`${teks.bodyS} ${s.redup}`}>{TEKS_GAME.gtsIsi}</p>
        <div className={s.kelompok}>
          <LencanaKelompok kelompok={paralayang} />
          <div className={s.kelompokTeks}>
            <span className={teks.title}>{`Kelompok ${paralayang.nama}`}</span>
            <span className={`${teks.bodyS} ${s.redup}`}>{TEKS_GAME.gtsProgres}</span>
          </div>
        </div>
      </>
    );
  } else if (sesi.game === "night-bingo" && BINGO_INFO.kartu) {
    const k = BINGO_INFO.kartu;
    label = k.label; tombol = k.tombol; sisa = k.sisa;
    const sah = BINGO_PAPAN_PARALAYANG.filter((x) => x.status === "sah").length;
    isi = (
      <div className={s.bingo}>
        <div className={s.bingoTeks}>
          <h3 className={`${teks.heading2} ${s.gameJudul}`}>{k.judul}</h3>
          <span className={`${teks.bodyS} ${s.redup}`}>{k.baris[0]}</span>
          <span className={teks.bodyS}>{k.baris[1]}</span>
        </div>
        <div className={s.papan} role="img" aria-label={`Papan 4 kali 4, ${sah} kotak sah`}>
          {BINGO_PAPAN_PARALAYANG.map((x, i) => <span key={i} data-status={x.status} />)}
        </div>
      </div>
    );
  } else if (sesi.game === "karaoke-battle" && KARAOKE_INFO.kartu) {
    const k = KARAOKE_INFO.kartu;
    const p = TEKS_GAME.karaokePenonton;
    label = k.label; tombol = k.tombol; sisa = k.sisa;
    isi = (
      <>
        <h3 className={`${teks.heading2} ${s.gameJudul}`}>{k.judul}</h3>
        <p className={`${teks.bodyS} ${s.redup}`}>{k.baris[0]}</p>
        <div className={s.penonton}>
          <span className={teks.bodyS}>{k.baris[1]}</span>
          <div className={s.jalur} aria-hidden><span style={{ width: `${(p.sudah / p.total) * 100}%` }} /></div>
        </div>
      </>
    );
  } else if (sesi.game === "wahana" && WAHANA_INFO.kartu) {
    const k = WAHANA_INFO.kartu;
    label = k.label; tombol = k.tombol; sisa = k.sisa;
    isi = (
      <>
        <h3 className={`${teks.heading2} ${s.gameJudul}`}>{k.judul}</h3>
        <div className={s.skor}>
          <span className={teks.numeralL}>{k.baris[0]}</span>
          <span className={`${teks.bodyS} ${s.redup}`}>{k.baris[1]}</span>
        </div>
        <p className={`${teks.bodyS} ${s.redup}`}>{TEKS_GAME.wahanaRingkas}</p>
        <p className={`${teks.bodyS} ${s.slot}`}>{k.baris[3]}</p>
      </>
    );
  }
  return (
    <section className={s.kartuGame} aria-label={label}>
      {berlangsung ? <ChipLangsung sisa={sisa} /> : null}
      <p className={`${teks.kicker} ${s.redup} ${s.gameLabel}`}>{label}</p>
      {isi}
      {sesi.game === "guess-the-spot" && !berlangsung ? (
        // Desain final 123089: sebelum kereta berangkat tombolnya Secondary Nonaktif, tidak bisa diketuk.
        <Tombol varian="secondary" penuh disabled>{tombol}</Tombol>
      ) : (
        <TombolTautan penuh href={app(rute)}>{sesi.game === "guess-the-spot" ? "Buka game" : tombol}</TombolTautan>
      )}
    </section>
  );
}

/* ---------- Sheet rute ---------- */

function SheetDetail({ judulId, onTutup, kunciEscape, children }: { judulId: string; onTutup: () => void; kunciEscape: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { ref.current?.focus(); }, []);
  useEffect(() => {
    const tekan = (e: KeyboardEvent) => { if (e.key === "Escape" && !kunciEscape) onTutup(); };
    document.addEventListener("keydown", tekan);
    return () => document.removeEventListener("keydown", tekan);
  }, [onTutup, kunciEscape]);
  return (
    <div className={s.scrim} onClick={(e) => { if (e.target === e.currentTarget) onTutup(); }}>
      <div ref={ref} className={s.sheet} role="dialog" aria-modal="true" aria-labelledby={judulId} tabIndex={-1}>
        <button type="button" className={s.pegangan} aria-label="Tutup detail sesi" onClick={onTutup}><span /></button>
        {children}
      </div>
    </div>
  );
}

function SkeletonDetail() {
  return (
    <div className={s.skeleton} role="status" aria-label="Memuat detail sesi">
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <div key={i} className={s.skeletonBaris}>
          <Skeleton lebar={40} tinggi={40} bulat />
          <div className={s.skeletonTeks}>
            <Skeleton lebar="60%" batang />
            <Skeleton lebar="40%" batang />
          </div>
        </div>
      ))}
    </div>
  );
}

/** Detail sesi sebagai sheet. `ceklis` diisi oleh rute agenda/:idSesi/ceklis. */
export function DetailSesi({ param, tampil, ceklis }: PropsLayar & { tampil?: TampilDetail; ceklis?: TampilCeklis }) {
  const router = useRouter();
  const { keadaan } = useDemo();
  const idJudul = useId();
  const [sheetKecil, setSheetKecil] = useState<null | "absen" | "hubungi">(null);
  const ceklisRef = useRef<HTMLElement>(null);
  const tutup = useCallback(() => router.push(app(RUTE.agenda)), [router]);
  const tutupKecil = useCallback(() => setSheetKecil(null), []);

  const asli = cariSesi(param.id ?? param.idSesi ?? "");
  useEffect(() => {
    if (ceklis && ceklisRef.current) ceklisRef.current.scrollIntoView?.({ block: "nearest" });
  }, [ceklis]);

  if (!asli) {
    return (
      <>
        <Agenda />
        <SheetDetail judulId={idJudul} onTutup={tutup} kunciEscape={false}>
          <span id={idJudul} className={s.sr}>Sesi tidak ditemukan</span>
          <KeadaanGalat judul="Sesi tidak ditemukan" isi="Sesi ini tidak ada di agenda." aksi={<TombolTautan href={app(RUTE.agenda)}>Kembali ke Agenda</TombolTautan>} />
        </SheetDetail>
      </>
    );
  }

  const batal = tampil === "dibatalkan" && SESI_DIBATALKAN.has(asli.id);
  const ubah = tampil === "jadwal-berubah" ? JADWAL_BERUBAH[asli.id] : undefined;
  const sesi: Sesi = ubah ? { ...asli, mulai: ubah.jam ?? asli.mulai, tempat: ubah.tempat ?? asli.tempat } : asli;
  // Sub-rute berlangsung dan berikutnya memaksa chip status (9299, 10100) supaya terbuka dari indeks, lepas dari jam demo.
  const status: StatusSesi = tampil === "berlangsung" || tampil === "berikutnya" ? tampil : statusSesi(asli, keadaan);
  const game = Boolean(sesi.game);
  const persiapan = sesi.jenis === "Persiapan";
  const lokasi = persiapan ? sesi.tempat.split(" · ")[0] : sesi.tempat;
  // Lihat di peta hanya untuk tempat di luar hotel yang punya tanda di Peta; langsung terbang ke tanda itu.
  const titikPeta = !batal && !persiapan ? TITIK_SESI[sesi.id] : undefined;
  const panitia = cariOrang(KONTAK.bantuanUmum.orang);

  let chipStatus: ReactNode = <ChipStatus status={status} />;
  if (batal) chipStatus = <span className={s.chipUbah} data-batal>Dibatalkan</span>;
  else if (ubah) chipStatus = <span className={s.chipUbah}>{ubah.chip}</span>;

  let barisAbsen: ReactNode = null;
  if (!game && tampil === "hadir") {
    barisAbsen = <Baris ikon="check-circle" nada="sukses"><span className={`${teks.titleS} ${s.barisTeks}`}>{TEKS_DETAIL.hadir}</span></Baris>;
  } else if (!game && tampil === "tidak-hadir") {
    barisAbsen = (
      <Baris ikon="warning-circle" nada="peringatan">
        <span className={`${teks.titleS} ${s.barisTeks}`}>{TEKS_DETAIL.tidakHadir}</span>
        <button type="button" className={s.tautan} onClick={() => setSheetKecil("hubungi")}>{TEKS_DETAIL.hubungiPanitia}</button>
      </Baris>
    );
  } else if (!game && sesi.absen) {
    barisAbsen = (
      <button type="button" className={s.barisTombol} onClick={() => setSheetKecil("absen")} aria-haspopup="dialog">
        <span className={s.barisIkon} aria-hidden><Ikon nama="user-focus" /></span>
        <span className={`${teks.bodyM} ${s.redup} ${s.barisTeks}`}>{TEKS_DETAIL.absen}</span>
      </button>
    );
  }

  const ubin = !game && (sesi.dressCode?.length || sesi.bawa?.length) ? (
    <div className={s.ubin}>
      {sesi.dressCode?.length ? (
        <div className={s.ubinKartu}>
          <span className={`${teks.kicker} ${s.ubinLabel}`}>{TEKS_DETAIL.dressCode}</span>
          <span className={teks.title}>{sesi.dressCode.join(", ")}</span>
        </div>
      ) : null}
      {sesi.bawa?.length ? (
        <div className={s.ubinKartu}>
          <span className={`${teks.kicker} ${s.ubinLabel}`}>{TEKS_DETAIL.dibawa}</span>
          <span className={teks.title}>{sesi.bawa.join(", ")}</span>
        </div>
      ) : null}
    </div>
  ) : null;

  return (
    <>
      <Agenda hariPaksa={sesi.hari} />
      <SheetDetail judulId={idJudul} onTutup={tutup} kunciEscape={sheetKecil !== null}>
        {tampil === "memuat" ? (
          <>
            <span id={idJudul} className={s.sr}>{`Memuat ${sesi.judul}`}</span>
            <SkeletonDetail />
          </>
        ) : (
          <>
            {ceklis === "offline" ? <Banner jenis="offline">{TEKS_AGENDA.offline}</Banner> : null}
            <div className={s.chips}>
              <ChipJenis>{sesi.jenis}</ChipJenis>
              {chipStatus}
            </div>
            <h2 id={idJudul} className={`${teks.displayM} ${s.judul}`} data-batal={batal || undefined}>{sesi.judul}</h2>
            {batal ? <Banner jenis="galat">{TEKS_DETAIL.dibatalkan}</Banner> : null}
            {ubah?.jam && ubah.jamLama ? (
              <Banner jenis="info">{`Jadwal berubah. Mulai ${ubah.jam}, tadinya ${ubah.jamLama} · diubah ${panitia.panggilan} · ${TEKS_DETAIL.jamDiubah}`}</Banner>
            ) : null}
            <Baris ikon="clock"><span className={`${teks.title} ${s.barisTeks}`} data-batal={batal || undefined}>{teksWaktu(sesi)}</span></Baris>
            <Baris ikon="map-pin">
              <span className={`${teks.bodyM} ${s.barisTeks}`}>{lokasi}</span>
              {titikPeta ? <Link href={tautanPeta(titikPeta)} className={s.tautan}>{TEKS_DETAIL.lihatPeta}</Link> : null}
            </Baris>
            {!game && sesi.deskripsi ? (
              <Baris ikon="file-text"><p className={`${teks.bodyM} ${s.redup} ${s.barisTeks} ${s.isi}`}>{sesi.deskripsi}</p></Baris>
            ) : null}
            {barisAbsen}
            {ubin}
            {game ? <KartuGame sesi={sesi} berlangsung={status === "berlangsung"} /> : null}
            {sesi.ceklis ? <CeklisBlok ref={ceklisRef} butir={sesi.ceklis} semuaAwal={ceklis === "semua"} /> : null}
          </>
        )}
      </SheetDetail>
      <Sheet
        terbuka={sheetKecil === "absen"}
        onTutup={tutupKecil}
        judul={TEKS_DETAIL.sheetAbsen.judul}
        varian="konfirmasi"
        aksi={<Tombol penuh onClick={tutupKecil}>{TEKS_DETAIL.sheetAbsen.tombol}</Tombol>}
      >
        <p className={`${teks.bodyM} ${s.redup} ${s.kecilIsi}`}>{TEKS_DETAIL.sheetAbsen.isi}</p>
      </Sheet>
      <Sheet
        terbuka={sheetKecil === "hubungi"}
        onTutup={tutupKecil}
        judul={TEKS_DETAIL.sheetHubungi.judul}
        varian="konfirmasi"
        aksi={
          <>
            <TombolTautan penuh href={app(RUTE.bantuan)}>{TEKS_DETAIL.sheetHubungi.tombol}</TombolTautan>
            <Tombol varian="quiet" penuh onClick={tutupKecil}>{TEKS_DETAIL.sheetHubungi.tutup}</Tombol>
          </>
        }
      >
        <p className={`${teks.bodyM} ${s.redup} ${s.kecilIsi}`}>{`${panitia.panggilan} · ${KONTAK.bantuanUmum.peran}`}</p>
      </Sheet>
    </>
  );
}

/* Varian rute (registri-agenda.ts). */
export const DetailSesiLayar = (p: PropsLayar) => <DetailSesi {...p} />;
export const DetailSesiMemuat = (p: PropsLayar) => <DetailSesi {...p} tampil="memuat" />;
export const DetailSesiDibatalkan = (p: PropsLayar) => <DetailSesi {...p} tampil="dibatalkan" />;
export const DetailSesiJadwalBerubah = (p: PropsLayar) => <DetailSesi {...p} tampil="jadwal-berubah" />;
export const DetailSesiHadir = (p: PropsLayar) => <DetailSesi {...p} tampil="hadir" />;
export const DetailSesiTidakHadir = (p: PropsLayar) => <DetailSesi {...p} tampil="tidak-hadir" />;
export const DetailSesiBerlangsung = (p: PropsLayar) => <DetailSesi {...p} tampil="berlangsung" />;
export const DetailSesiBerikutnya = (p: PropsLayar) => <DetailSesi {...p} tampil="berikutnya" />;
export const CeklisLayar = (p: PropsLayar) => <DetailSesi {...p} ceklis="biasa" />;
export const CeklisOffline = (p: PropsLayar) => <DetailSesi {...p} ceklis="offline" />;
export const CeklisSemua = (p: PropsLayar) => <DetailSesi {...p} ceklis="semua" />;
