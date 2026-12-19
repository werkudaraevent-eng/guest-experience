"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { KATEGORI_TEMPAT, PETA, TEMPAT_LUAR_PETA, type KategoriTempat, type Tempat } from "../../data/batu";
import { teks } from "../../theme/Tema";
import { Ikon, useToast } from "../../ui";
import { GLYPH_HOTEL, GLYPH_PIN, IKON_PETA } from "./ikon-peta";
import s from "./peta.module.css";

/* Potongan layar Peta sekitar hotel: ikon lokal, pin, dan dua jenis sheet (3038 tempat, 4132 pesan). */

export const KELAS_KATEGORI: Record<KategoriTempat, string> = {
  makan: s["k-makan"], belanja: s["k-belanja"], kesehatan: s["k-kesehatan"], atm: s["k-atm"],
  ibadah: s["k-ibadah"], wisata: s["k-wisata"], lainnya: s["k-lainnya"],
};
const WARNA_KATEGORI: Record<KategoriTempat, string> = {
  makan: "var(--wl-kat-makan)", belanja: "var(--wl-kat-belanja)", kesehatan: "var(--wl-kat-kesehatan)", atm: "var(--wl-kat-atm)",
  ibadah: "var(--wl-kat-ibadah)", wisata: "var(--wl-kat-wisata)", lainnya: "var(--wl-kat-lainnya)",
};
/** Glyph putih di atas warna gelap (kesehatan, ATM, lainnya), gelap di atas warna terang; sesuai desain 2565 sampai 2571. */
const GLYPH_TERANG: Record<KategoriTempat, boolean> = {
  makan: false, belanja: false, kesehatan: true, atm: true, ibadah: false, wisata: false, lainnya: true,
};

export function labelKategori(k: KategoriTempat): string {
  return KATEGORI_TEMPAT.find((x) => x.id === k)?.label ?? k;
}

/** Ikon peta 24 px yang belum ada di ui/icons.ts (lihat ikon-peta.ts). */
export function IkonPeta({ nama, ukuran = 24 }: { nama: keyof typeof IKON_PETA; ukuran?: number }) {
  const p = IKON_PETA[nama];
  return (
    <svg width={ukuran} height={ukuran} viewBox="0 0 24 24" aria-hidden focusable="false">
      <path d={p.d} transform={`translate(${p.x} ${p.y})`} fill="currentColor" />
    </svg>
  );
}

/** Pin kategori (lingkaran berwarna, tepi text-1, glyph). Digambar di kotak 28 lalu diskalakan. */
export function PinKategori({ kategori, ukuran }: { kategori: KategoriTempat; ukuran: number }) {
  const g = GLYPH_PIN[kategori];
  return (
    <svg className={s.pinSvg} width={ukuran} height={ukuran} viewBox="0 0 28 28" aria-hidden focusable="false">
      <circle cx={14} cy={14} r={13.25} fill={WARNA_KATEGORI[kategori]} stroke="var(--w-text-1)" strokeWidth={1.5} />
      <path d={g.d} transform={`translate(${g.x} ${g.y})`} fill={GLYPH_TERANG[kategori] ? "var(--w-surface)" : "var(--w-text-1)"} />
    </svg>
  );
}

/** Pin Hotel 48 (desain 2787) dengan label di bawahnya. Bisa diketuk untuk membuka detail Hotel. */
export function PinHotel({ x, y, terpilih, onKetuk }: { x: number; y: number; terpilih?: boolean; onKetuk?: () => void }) {
  const isi = (
    <>
      <div className={s.hotelLingkar}>
        <svg width={48} height={48} viewBox="0 0 48 48" aria-hidden focusable="false">
          <path d={GLYPH_HOTEL.d} transform={`translate(${GLYPH_HOTEL.x} ${GLYPH_HOTEL.y})`} fill="var(--w-surface)" />
        </svg>
      </div>
      <span className={`${s.hotelLabel} ${teks.label}`} aria-hidden={onKetuk ? true : undefined}>{PETA.hotel.labelPin}</span>
    </>
  );
  return (
    <div className={s.posisi} style={{ transform: `translate(${x}px, ${y}px)` }}>
      {onKetuk ? (
        <button type="button" className={`${s.hotel} ${s.hotelTombol}`} aria-label={`${PETA.hotel.nama ?? PETA.hotel.labelPin}, titik pusat peta`} aria-pressed={terpilih ?? false} onClick={onKetuk}>{isi}</button>
      ) : (
        <div className={s.hotel}>{isi}</div>
      )}
    </div>
  );
}

/** Tujuan Google Maps memakai nama tempat dan kota, tanpa data pribadi. */
export function tautanArah(nama: string): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${nama}, ${PETA.hotel.kota}`)}`;
}
export function tautanCari(nama: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${nama}, ${PETA.hotel.kota}`)}`;
}

/** Bingkai sheet peta: putih, radius 28 atas, pegangan 40x4, bayangan sheet. Modal bila `modal`. */
function BingkaiSheet({ label, modal, onTutup, children }: { label: string; modal?: boolean; onTutup: () => void; children: ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const tekan = (e: KeyboardEvent) => { if (e.key === "Escape") onTutup(); };
    window.addEventListener("keydown", tekan);
    return () => window.removeEventListener("keydown", tekan);
  }, [onTutup]);
  useEffect(() => {
    if (modal) ref.current?.querySelector<HTMLElement>("button, a[href]")?.focus();
  }, [modal]);
  return (
    <section ref={ref} className={s.sheet} role={modal ? "dialog" : "region"} aria-modal={modal || undefined} aria-label={label}>
      <div className={s.pegangan} aria-hidden />
      {children}
    </section>
  );
}

function TombolArah({ nama, offline }: { nama: string; offline: boolean }) {
  const toast = useToast();
  if (offline) {
    return (
      <button type="button" className={`${s.arah} ${s.arahMati}`} aria-disabled="true" onClick={() => toast(PETA.arahOffline, "galat")}>
        <IkonPeta nama="navigation-arrow" ukuran={20} />
        Arah
      </button>
    );
  }
  return (
    <a className={s.arah} href={tautanArah(nama)} target="_blank" rel="noopener noreferrer">
      <IkonPeta nama="navigation-arrow" ukuran={20} />
      Arah
    </a>
  );
}

/** Sheet tempat (3038): kategori, nama, jarak, jam, telepon, alamat, Arah, Salin alamat, Google Maps. */
export function SheetTempat({ tempat, offline, onTutup }: { tempat: Tempat; offline: boolean; onTutup: () => void }) {
  const toast = useToast();
  const salin = () => {
    if (!tempat.alamat) return;
    const papan = typeof navigator !== "undefined" ? navigator.clipboard : undefined;
    if (!papan) { toast("Alamat belum bisa disalin di HP ini", "galat"); return; }
    papan.writeText(tempat.alamat).then(() => toast("Alamat disalin", "sukses"), () => toast("Alamat belum bisa disalin di HP ini", "galat"));
  };
  const teksJarak = PETA.teksJarak.replace("5 menit", tempat.jalanKaki);
  return (
    <BingkaiSheet label={tempat.nama} onTutup={onTutup}>
      <div className={s.sheetKepala}>
        <div className={s.sheetJudul}>
          <span className={`${teks.kicker} ${s.kicker}`}>{labelKategori(tempat.kategori)}</span>
          <h2 className={`${teks.mont22} ${s.namaTempat}`}>{tempat.nama}</h2>
        </div>
        <button type="button" className={s.tutup} aria-label="Tutup" onClick={onTutup}><Ikon nama="x" /></button>
      </div>
      <div className={s.jarak}>
        <span className={s.jarakAngka}>{tempat.jarak}</span>
        <span className={`${teks.bodyS} ${s.jarakTeks}`}>{teksJarak}</span>
      </div>
      {tempat.jamBuka || tempat.telepon || tempat.alamat ? (
        <ul className={s.info}>
          {tempat.jamBuka ? <li className={`${s.infoBaris} ${teks.bodyM}`}><Ikon nama="clock" />{tempat.jamBuka}</li> : null}
          {tempat.telepon ? (
            <li className={`${s.infoBaris} ${teks.bodyM}`}>
              <Ikon nama="phone" />
              <a className={s.infoTautan} href={`tel:${tempat.telepon.replace(/[^0-9+]/g, "")}`}>{tempat.telepon}</a>
            </li>
          ) : null}
          {tempat.alamat ? <li className={`${s.infoBaris} ${teks.bodyM}`}><Ikon nama="map-pin" />{tempat.alamat}</li> : null}
        </ul>
      ) : null}
      <div className={s.aksi}>
        <TombolArah nama={tempat.nama} offline={offline} />
        {tempat.alamat ? (
          <button type="button" className={s.salin} onClick={salin}>
            <IkonPeta nama="copy" ukuran={20} />
            Salin alamat
          </button>
        ) : null}
      </div>
      <a className={`${s.gmaps} ${teks.bodyS}`} href={tautanCari(tempat.nama)} target="_blank" rel="noopener noreferrer">
        Lihat di Google Maps
        <Ikon nama="arrow-square-out" ukuran={16} />
      </a>
    </BingkaiSheet>
  );
}

/** Sheet tempat varian DI LUAR PETA (3038): jarak dalam km, catatan, hanya Arah. */
export function SheetLuarPeta({ offline, onTutup }: { offline: boolean; onTutup: () => void }) {
  const t = TEMPAT_LUAR_PETA;
  return (
    <BingkaiSheet label={t.nama} onTutup={onTutup}>
      <div className={s.sheetKepala}>
        <div className={s.sheetJudul}>
          <span className={`${teks.kicker} ${s.kicker}`}>{t.label}</span>
          <h2 className={`${teks.mont22} ${s.namaTempat}`}>{t.nama}</h2>
        </div>
        <button type="button" className={s.tutup} aria-label="Tutup" onClick={onTutup}><Ikon nama="x" /></button>
      </div>
      <div className={s.jarak}>
        <span className={s.jarakAngka}>{t.jarak}</span>
        <span className={`${teks.bodyS} ${s.jarakTeks}`}>{t.catatan}</span>
      </div>
      <div className={s.aksi}><TombolArah nama={t.nama} offline={offline} /></div>
    </BingkaiSheet>
  );
}

/** Sheet Hotel: titik pusat peta, kota, dan Arah. Nama hotel belum tertulis di desain, jadi memakai label pin. */
export function SheetHotel({ offline, onTutup }: { offline: boolean; onTutup: () => void }) {
  const nama = PETA.hotel.nama ?? PETA.hotel.labelPin;
  return (
    <BingkaiSheet label={nama} onTutup={onTutup}>
      <div className={s.sheetKepala}>
        <div className={s.sheetJudul}>
          <span className={`${teks.kicker} ${s.kicker}`}>TEMPAT MENGINAP</span>
          <h2 className={`${teks.mont22} ${s.namaTempat}`}>{nama}</h2>
        </div>
        <button type="button" className={s.tutup} aria-label="Tutup" onClick={onTutup}><Ikon nama="x" /></button>
      </div>
      <ul className={s.info}>
        <li className={`${s.infoBaris} ${teks.bodyM}`}><Ikon nama="map-pin" />{PETA.hotel.kota}</li>
        <li className={`${s.infoBaris} ${teks.bodyM}`}><IkonPeta nama="crosshair" />Titik pusat peta. Jarak semua tempat diukur garis lurus dari sini.</li>
      </ul>
      <div className={s.aksi}><TombolArah nama={PETA.hotel.labelPin} offline={offline} /></div>
    </BingkaiSheet>
  );
}

export type AksiPesan = { label: string; onClick?: () => void; href?: string };

/** Sheet pesan (4132): kicker, judul, isi, satu atau dua tombol bertumpuk. */
export function SheetPesan({ kicker, judul, isi, utama, kedua, modal, onTutup }: {
  kicker: string; judul: string; isi: string; utama: AksiPesan; kedua?: AksiPesan; modal?: boolean; onTutup: () => void;
}) {
  return (
    <BingkaiSheet label={judul} modal={modal} onTutup={onTutup}>
      <div className={s.pesanTeks}>
        <span className={`${teks.kicker} ${s.kicker}`}>{kicker}</span>
        <h2 className={`${teks.mont22} ${s.namaTempat}`}>{judul}</h2>
        <p className={`${teks.bodyM} ${s.pesanIsi}`}>{isi}</p>
      </div>
      <div className={s.pesanAksi}>
        {utama.href ? (
          <a className={s.utama} href={utama.href} target="_blank" rel="noopener noreferrer" onClick={utama.onClick}>{utama.label}</a>
        ) : (
          <button type="button" className={s.utama} onClick={utama.onClick}>{utama.label}</button>
        )}
        {kedua ? <button type="button" className={s.kedua} onClick={kedua.onClick}>{kedua.label}</button> : null}
      </div>
    </BingkaiSheet>
  );
}
