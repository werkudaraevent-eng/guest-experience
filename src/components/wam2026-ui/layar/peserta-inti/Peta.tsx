"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { KATEGORI_TEMPAT, PETA, TEMPAT_LUAR_PETA, cariTempat, tempatKategori, type KategoriTempat, type Tempat } from "../../data/batu";
import { teks } from "../../theme/Tema";
import { Ikon, IkonTombol, TabSegmen, useToast } from "../../ui";
import { app } from "../rute";
import type { PropsLayar } from "../tipe";
import { KELAS_KATEGORI, IkonPeta, PinHotel, PinKategori, SheetLuarPeta, SheetPesan, SheetTempat, labelKategori, tautanArah } from "./PetaBagian";
import { PetaCincin, PetaDasar } from "./PetaDasar";
import { PX_PER_KM, TITIK_PETA, type TitikPeta } from "./PetaTitik";
import s from "./peta.module.css";

/*
 * Peta sekitar hotel (desain 11, id 2537). Peta digambar sendiri (bukan tile), tanpa jaringan.
 * Frame: 2702 normal, 3697 filter, 3039 sheet pin, 3903 daftar, 3343 Lokasiku aktif, 4548 izin,
 * 5184 memuat, 5350 gagal, 5516 kategori kosong, 5716 offline. `tampil` dipakai sub-rute registri.
 */

export type TampilPeta =
  | "normal" | "memuat" | "gagal" | "offline" | "kosong" | "daftar"
  | "lokasi-izin" | "lokasi-aktif" | "lokasi-ditolak" | "lokasi-luar";

type Kategori = KategoriTempat | "semua";
type Pesan = "izin" | "ditolak" | "luar" | null;
type Izin = "belum" | "diizinkan" | "ditolak" | "luar";

const ZOOM = [1, 1.75, 2.5] as const;
const ZOOM_DEKAT = 2.5;
/** Titik Lokasiku contoh, diukur dari desain 3343 (koordinat dunia relatif Hotel). */
const POSISI_AKU = { x: 14.8, y: 22.8 };
const UKURAN_AWAL = { w: 390, h: 560 };
const useEfekTata = typeof window === "undefined" ? useEffect : useLayoutEffect;

type Fokus = { x: number; y: number; hotel: boolean };
const FOKUS_HOTEL: Fokus = { x: 0, y: 0, hotel: true };

function titikTempat(id: string): TitikPeta | undefined {
  return TITIK_PETA.find((t) => t.id === id);
}

/** Satukan pin kategori yang bertumpuk di layar menjadi satu pin berlencana jumlah. */
function kelompokkan(titik: TitikPeta[], layar: (t: TitikPeta) => { x: number; y: number }, ambang: number) {
  const hasil: { anggota: TitikPeta[]; x: number; y: number }[] = [];
  for (const t of titik) {
    const p = layar(t);
    const dekat = hasil.find((k) => Math.hypot(k.x - p.x, k.y - p.y) < ambang);
    if (dekat) dekat.anggota.push(t);
    else hasil.push({ anggota: [t], x: p.x, y: p.y });
  }
  return hasil;
}

export function Peta({ param, tampil = "normal" }: PropsLayar & { tampil?: TampilPeta }) {
  const router = useRouter();
  const toast = useToast();
  const idAwal = param.idTempat ?? (tampil === "offline" ? "jatim-park-1" : null);
  const awalLuar = idAwal === TEMPAT_LUAR_PETA.id;
  const awalTempat = idAwal && !awalLuar ? titikTempat(idAwal) : undefined;

  const [mode, setMode] = useState<"peta" | "daftar">(tampil === "daftar" ? "daftar" : "peta");
  const [kategori, setKategori] = useState<Kategori>(tampil === "kosong" ? "makan" : "semua");
  const [kosongPaksa, setKosongPaksa] = useState(tampil === "kosong");
  const [memuat, setMemuat] = useState(tampil === "memuat");
  const [gagal, setGagal] = useState(tampil === "gagal");
  const offline = tampil === "offline";
  const [terpilih, setTerpilih] = useState<string | null>(awalTempat?.id ?? (awalLuar ? TEMPAT_LUAR_PETA.id : null));
  const [izin, setIzin] = useState<Izin>(tampil === "lokasi-aktif" ? "diizinkan" : tampil === "lokasi-ditolak" ? "ditolak" : tampil === "lokasi-luar" ? "luar" : "belum");
  const [lokasiAktif, setLokasiAktif] = useState(tampil === "lokasi-aktif");
  const [pesan, setPesan] = useState<Pesan>(tampil === "lokasi-izin" ? "izin" : tampil === "lokasi-ditolak" ? "ditolak" : tampil === "lokasi-luar" ? "luar" : null);
  const [zoom, setZoom] = useState<number>(awalTempat || tampil === "lokasi-aktif" ? ZOOM_DEKAT : 1);
  const [fokus, setFokus] = useState<Fokus>(
    awalTempat ? { x: awalTempat.x, y: awalTempat.y, hotel: false } : tampil === "lokasi-aktif" ? { ...POSISI_AKU, hotel: false } : FOKUS_HOTEL,
  );

  /* Ukuran area peta, untuk menempatkan Hotel dan pin seperti desain di lebar berapa pun. */
  const petaRef = useRef<HTMLDivElement>(null);
  const [ukuran, setUkuran] = useState(UKURAN_AWAL);
  useEfekTata(() => {
    const el = petaRef.current;
    if (!el) return;
    const ukur = () => {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) setUkuran({ w: r.width, h: r.height });
    };
    ukur();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(ukur);
    ro.observe(el);
    return () => ro.disconnect();
  }, [mode, memuat, gagal]);

  /* Offline: beri tahu sekali bahwa Arah butuh internet (desain 5716 menampilkan toast ini). */
  const sudahToast = useRef(false);
  useEffect(() => {
    if (offline && !sudahToast.current) {
      sudahToast.current = true;
      toast(PETA.arahOffline, "galat");
    }
  }, [offline, toast]);

  /* Coba lagi dari gagal: tampilkan kerangka sebentar, lalu peta. */
  const [cobaLagi, setCobaLagi] = useState(0);
  useEffect(() => {
    if (!cobaLagi) return;
    const t = window.setTimeout(() => { setMemuat(false); setGagal(false); }, 900);
    return () => window.clearTimeout(t);
  }, [cobaLagi]);

  const kembali = () => {
    if (typeof window !== "undefined" && window.history.length > 1) router.back();
    else router.push(app(""));
  };

  const keOverview = useCallback(() => { setZoom(1); setFokus(FOKUS_HOTEL); }, []);
  const tutupTempat = useCallback(() => { setTerpilih(null); keOverview(); }, [keOverview]);
  const tutupPesan = useCallback(() => setPesan(null), []);

  const pilihTempat = (id: string) => {
    const t = titikTempat(id);
    setTerpilih(id);
    setPesan(null);
    setLokasiAktif(false);
    setMode("peta");
    if (t) { setZoom(ZOOM_DEKAT); setFokus({ x: t.x, y: t.y, hotel: false }); }
  };

  const pilihKategori = (k: Kategori) => {
    setKategori(k);
    setKosongPaksa(false);
    setTerpilih(null);
    if (!lokasiAktif) keOverview();
  };

  const ketukLokasiku = () => {
    if (izin === "diizinkan") {
      if (lokasiAktif) { setLokasiAktif(false); keOverview(); }
      else { setLokasiAktif(true); setTerpilih(null); setZoom(ZOOM_DEKAT); setFokus({ ...POSISI_AKU, hotel: false }); }
      return;
    }
    setPesan(izin === "belum" ? "izin" : izin);
  };
  const izinkan = () => {
    setIzin("diizinkan");
    setPesan(null);
    setLokasiAktif(true);
    setTerpilih(null);
    setZoom(ZOOM_DEKAT);
    setFokus({ ...POSISI_AKU, hotel: false });
  };

  const ubahZoom = (arah: 1 | -1) => {
    const i = ZOOM.findIndex((z) => z === zoom);
    const baru = ZOOM[Math.min(ZOOM.length - 1, Math.max(0, (i < 0 ? 0 : i) + arah))];
    if (baru === 1) { setZoom(1); setFokus(FOKUS_HOTEL); }
    else { setZoom(baru); setFokus((f) => ({ ...f, hotel: false })); }
  };

  /* Geometri: skala layar = zoom x (lebar / 390). Hotel di 42% tinggi area saat overview (desain 2702). */
  const k = ukuran.w / 390;
  const sk = zoom * k;
  const ax = ukuran.w / 2;
  const ay = ukuran.h * (fokus.hotel ? 0.42 : 0.5);
  const tx = ax - fokus.x * sk;
  const ty = ay - fokus.y * sk;
  const keLayar = useCallback((t: { x: number; y: number }) => ({ x: tx + t.x * sk, y: ty + t.y * sk }), [tx, ty, sk]);

  const jumlahKategori = (id: Kategori) => (kosongPaksa && id === kategori ? 0 : KATEGORI_TEMPAT.find((x) => x.id === id)?.jumlah ?? 0);
  const titikTampil = useMemo(
    () => (kosongPaksa ? [] : kategori === "semua" ? TITIK_PETA : TITIK_PETA.filter((t) => t.kategori === kategori)),
    [kategori, kosongPaksa],
  );
  const kategoriKosong = kategori !== "semua" && titikTampil.length === 0;
  const tempatDaftar: Tempat[] = kosongPaksa ? [] : [...tempatKategori(kategori)].sort((a, b) => a.meter - b.meter);

  const tempatPilihan = terpilih && terpilih !== TEMPAT_LUAR_PETA.id ? cariTempat(terpilih) : undefined;
  const luarTerpilih = terpilih === TEMPAT_LUAR_PETA.id;
  const titikPilihan = tempatPilihan ? titikTempat(tempatPilihan.id) : undefined;
  const dekat = zoom > 1;
  const overview = zoom === 1 && fokus.hotel;

  /* Sheet yang tampil (satu saja). */
  let sheet: ReactNode = null;
  let modal = false;
  if (mode === "peta" && !memuat) {
    if (gagal) {
      sheet = (
        <SheetPesan kicker="PETA" judul={PETA.gagalJudul} isi={PETA.gagalTeks} onTutup={() => undefined}
          utama={{ label: "Lihat daftar", onClick: () => setMode("daftar") }}
          kedua={{ label: "Coba lagi", onClick: () => { setMemuat(true); setCobaLagi((n) => n + 1); } }} />
      );
    } else if (pesan === "izin") {
      modal = true;
      sheet = (
        <SheetPesan modal kicker="LOKASIKU" judul={PETA.lokasiIzinJudul} isi={PETA.lokasiIzinTeks} onTutup={tutupPesan}
          utama={{ label: "Izinkan", onClick: izinkan }} kedua={{ label: "Nanti saja", onClick: tutupPesan }} />
      );
    } else if (pesan === "ditolak") {
      modal = true;
      sheet = <SheetPesan modal kicker="LOKASIKU" judul={PETA.lokasiDitolakJudul} isi={PETA.lokasiDitolakTeks} onTutup={tutupPesan} utama={{ label: "Mengerti", onClick: tutupPesan }} />;
    } else if (pesan === "luar") {
      modal = true;
      sheet = (
        <SheetPesan modal kicker="LOKASIKU" judul={PETA.luarPetaJudul} isi={PETA.luarPetaTeks} onTutup={tutupPesan}
          utama={{ label: "Arah ke hotel", href: tautanArah(PETA.hotel.labelPin) }} kedua={{ label: "Tutup", onClick: tutupPesan }} />
      );
    } else if (kategoriKosong) {
      sheet = <SheetPesan kicker="PETA" judul={PETA.kosongJudul} isi={PETA.kosongTeks} onTutup={() => pilihKategori("semua")} utama={{ label: "Lihat Semua", onClick: () => pilihKategori("semua") }} />;
    } else if (tempatPilihan) {
      sheet = <SheetTempat tempat={tempatPilihan} offline={offline} onTutup={tutupTempat} />;
    } else if (luarTerpilih) {
      sheet = <SheetLuarPeta offline={offline} onTutup={tutupTempat} />;
    }
  }

  /* Pin dan titik di layar. */
  const lapis: ReactNode[] = [];
  if (mode === "peta" && !memuat && !gagal) {
    const lain = tempatPilihan ? titikTampil.filter((t) => t.id !== tempatPilihan.id) : titikTampil;
    if (kategori === "semua") {
      const d = dekat ? 10 : 8;
      for (const t of lain) {
        const p = keLayar(t);
        const isi = <span className={`${s.titik} ${KELAS_KATEGORI[t.kategori]}`} style={{ width: d, height: d }} />;
        lapis.push(
          <div key={t.kode} className={s.posisi} style={{ transform: `translate(${p.x}px, ${p.y}px)` }}>
            {t.id ? (
              <button type="button" className={s.titikTombol} aria-label={`${cariTempat(t.id)?.nama ?? ""}, ${labelKategori(t.kategori)}`} onClick={() => pilihTempat(t.id!)}>{isi}</button>
            ) : (
              <span className={s.titikHias} style={{ margin: `${-d / 2}px 0 0 ${-d / 2}px` }} aria-hidden>{isi}</span>
            )}
          </div>,
        );
      }
    } else {
      const u = dekat ? 28 : 24;
      for (const g of kelompokkan(lain, keLayar, u * 0.5)) {
        const t = g.anggota[0];
        const bernama = g.anggota.find((a) => a.id);
        const banyak = g.anggota.length > 1;
        const pin = (
          <>
            <PinKategori kategori={t.kategori} ukuran={u} />
            {banyak ? <span className={s.lencana} aria-hidden>{g.anggota.length}</span> : null}
          </>
        );
        const ketuk = banyak && zoom < ZOOM_DEKAT
          ? () => { setZoom(ZOOM_DEKAT); setFokus({ x: (g.x - tx) / sk, y: (g.y - ty) / sk, hotel: false }); }
          : bernama ? () => pilihTempat(bernama.id!) : null;
        const label = banyak
          ? `${g.anggota.length} tempat ${labelKategori(t.kategori)}${zoom < ZOOM_DEKAT ? ", perbesar" : ""}`
          : `${cariTempat(t.id ?? "")?.nama ?? ""}, ${labelKategori(t.kategori)}`;
        lapis.push(
          <div key={t.kode} className={s.posisi} style={{ transform: `translate(${g.x}px, ${g.y}px)` }}>
            {ketuk ? (
              <button type="button" className={s.pinTombol} aria-label={label} onClick={ketuk}>{pin}</button>
            ) : (
              <span className={s.pinHias} aria-hidden>{pin}</span>
            )}
          </div>,
        );
      }
    }
    if (titikPilihan && tempatPilihan) {
      const p = keLayar(titikPilihan);
      lapis.push(
        <div key="terpilih" className={s.posisi} style={{ transform: `translate(${p.x}px, ${p.y}px)` }}>
          <span className={s.pinHias} aria-hidden>
            <PinKategori kategori={tempatPilihan.kategori} ukuran={32} />
          </span>
        </div>,
      );
    }
  }

  const hotel = keLayar({ x: 0, y: 0 });
  const aku = keLayar(POSISI_AKU);
  const panjangSkala = PX_PER_KM * sk;

  return (
    <div className={`${s.layar} ${sheet ? s.adaSheet : ""}`}>
      <header className={s.bilah}>
        <div className={s.barisJudul}>
          <IkonTombol ikon="caret-left" label="Kembali" onClick={kembali} />
          <h1 className={`${teks.heading2} ${s.judul}`}>{PETA.judul}</h1>
          <div className={s.segmen}>
            <TabSegmen label="Tampilan" nilai={mode} onPilih={(m) => setMode(m)} pilihan={[{ nilai: "peta", label: "Peta" }, { nilai: "daftar", label: "Daftar" }]} />
          </div>
        </div>
        <div className={s.chips} role="group" aria-label="Kategori tempat">
          {KATEGORI_TEMPAT.map((c) => (
            <button key={c.id} type="button" className={`${s.chip} ${c.id === "semua" ? s.chipSemua : ""} ${teks.titleS}`} aria-pressed={kategori === c.id} onClick={() => pilihKategori(c.id)}>
              {c.id !== "semua" ? <span className={`${s.titikKat} ${KELAS_KATEGORI[c.id]}`} aria-hidden /> : null}
              <span>{c.label}</span>
              <span className={s.chipJumlah}>{jumlahKategori(c.id)}</span>
            </button>
          ))}
        </div>
      </header>

      {offline ? (
        <div className={s.pitaOffline} role="status">
          <Ikon nama="wifi-slash" ukuran={20} />
          <span className={teks.titleS}>{PETA.offline}</span>
        </div>
      ) : null}

      {mode === "daftar" ? (
        tempatDaftar.length ? (
          <ul className={s.daftar} aria-label="Tempat urut jarak dari hotel">
            {tempatDaftar.map((t) => (
              <li key={t.id}>
                <button type="button" className={s.baris} onClick={() => pilihTempat(t.id)}>
                  <PinKategori kategori={t.kategori} ukuran={36} />
                  <span className={s.barisTeks}>
                    <span className={`${teks.title} ${s.barisNama}`}>{t.nama}</span>
                    <span className={`${teks.bodyS} ${s.barisKat}`}>{labelKategori(t.kategori)}</span>
                  </span>
                  <span className={s.barisJarak}>
                    <span className={teks.numeralTile}>{t.jarak}</span>
                    <span className={`${teks.label} ${s.barisMenit}`}>{t.jalanKaki}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <div className={s.daftarKosong}>
            <h2 className={teks.mont22}>{PETA.kosongJudul}</h2>
            <p className={`${teks.bodyM} ${s.pesanIsi}`}>{PETA.kosongTeks}</p>
            <button type="button" className={s.utama} onClick={() => pilihKategori("semua")}>Lihat Semua</button>
          </div>
        )
      ) : (
        <div ref={petaRef} className={s.peta}>
          {memuat ? (
            <div className={s.kerangka} role="status" aria-label="Memuat peta">
              <div className={s.kerangkaLingkar} style={{ left: ukuran.w / 2, top: ukuran.h * 0.42 }} />
              <div className={s.kerangkaHotel} style={{ left: ukuran.w / 2, top: ukuran.h * 0.42 }} />
              <div className={s.kontrol} aria-hidden>
                <div className={s.kerangkaZoom} />
                <div className={s.kerangkaLokasi} />
              </div>
              <span className={`${s.atribusi} ${teks.label}`}>{PETA.atribusi}</span>
            </div>
          ) : gagal ? (
            <div className={s.petaGagal} aria-hidden><Ikon nama="map-trifold" ukuran={56} /></div>
          ) : (
            <>
              <svg className={s.kanvas} width={ukuran.w} height={ukuran.h} aria-hidden focusable="false">
                <g className={s.dunia} style={{ transform: `translate(${tx}px, ${ty}px) scale(${sk})` }}>
                  <PetaDasar />
                  {overview ? <PetaCincin skala={sk} /> : null}
                </g>
              </svg>
              <div className={s.lapisPin}>
                <PinHotel x={hotel.x} y={hotel.y} />
                {lapis}
                {lokasiAktif ? (
                  <div className={s.posisi} style={{ transform: `translate(${aku.x}px, ${aku.y}px)` }} role="img" aria-label="Lokasimu">
                    <span className={s.akurasi} />
                    <span className={s.akuTitik} />
                  </div>
                ) : null}
              </div>
              <div className={s.kontrol}>
                <div className={s.zoom}>
                  <button type="button" className={s.zoomTombol} aria-label="Perbesar" disabled={zoom >= ZOOM[ZOOM.length - 1]} onClick={() => ubahZoom(1)}><Ikon nama="plus" /></button>
                  <button type="button" className={s.zoomTombol} aria-label="Perkecil" disabled={zoom <= ZOOM[0]} onClick={() => ubahZoom(-1)}><IkonPeta nama="minus" /></button>
                </div>
                <button type="button" className={s.lokasiku} aria-label="Lokasiku" aria-pressed={lokasiAktif} onClick={ketukLokasiku}><IkonPeta nama="crosshair" /></button>
              </div>
              {overview ? (
                <div className={s.skala} aria-label={`Skala ${PETA.skala}`} role="img">
                  <span className={teks.label}>{PETA.skala}</span>
                  <span className={s.skalaGaris} style={{ width: panjangSkala }} />
                </div>
              ) : null}
              <span className={`${s.atribusi} ${teks.label}`}>{PETA.atribusi}</span>
            </>
          )}
        </div>
      )}

      {modal ? <button type="button" className={s.scrim} aria-label="Tutup" tabIndex={-1} onClick={tutupPesan} /> : null}
      {sheet}
    </div>
  );
}
