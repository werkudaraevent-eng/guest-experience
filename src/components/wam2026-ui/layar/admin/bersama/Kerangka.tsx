"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useId, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { teks } from "../../../theme/Tema";
import { Ikon, type IconName } from "../../../ui/Ikon";
import { IkonTombol, Skeleton } from "../../../ui/dasar";
import { admin, jalurKanonis } from "../../rute";
import k from "./kerangka.module.css";

/*
 * Komponen bersama layar admin. Dipakai semua subfolder di layar/admin. Ukuran dari desain 91827 (daftar),
 * 93744 (laci kanan), 99334 (dialog), 93636 (memuat).
 */

const gabung = (...x: (string | false | undefined | null)[]) => x.filter(Boolean).join(" ");
export { k as gayaAdmin };

/* ---------- Halaman ---------- */

export type TabAdmin = { label: string; pola: string };

/** Kerangka isi admin: remah (Lokasi), kepala (judul 22, keterangan 14, aksi kanan), tab isi, lalu isi. Gap 16. */
export function HalamanKelola({ remah, judul, keterangan, aksi, tab, children }: { remah: string[]; judul: string; keterangan?: ReactNode; aksi?: ReactNode; tab?: TabAdmin[]; children?: ReactNode }) {
  return (
    <div className={k.halaman}>
      <p className={k.remah}>{remah.join(" / ")}</p>
      <div className={k.kepala}>
        <div className={k.kepalaTeks}>
          <h1 className={gabung(teks.heading1, k.kepalaJudul)}>{judul}</h1>
          {keterangan ? <p className={gabung(teks.bodyS, k.redup)}>{keterangan}</p> : null}
        </div>
        {aksi ? <div className={k.kepalaAksi}>{aksi}</div> : null}
      </div>
      {tab ? <TabIsi tab={tab} /> : null}
      {children}
    </div>
  );
}

/**
 * Pola tab yang menyala untuk `pathname`: pola terpanjang yang sama dengan path atau menjadi awalannya,
 * jadi subrute (isi-acara/kamar, guess-the-spot/slot/1) menyalakan tabnya sendiri, bukan tab induk.
 */
export function tabAktif(tab: TabAdmin[], pathname: string): string | undefined {
  const jalur = jalurKanonis(pathname).replace(/\/$/, "");
  return tab
    .filter((t) => jalur === admin(t.pola) || jalur.startsWith(`${admin(t.pola)}/`))
    .sort((a, b) => b.pola.length - a.pola.length)[0]?.pola;
}

/** Tab isi (pill 36): tautan antar layar, tab aktif dari awalan path (lihat `tabAktif`). */
export function TabIsi({ tab, label = "Bagian" }: { tab: TabAdmin[]; label?: string }) {
  const pathname = usePathname() ?? "";
  const aktif = tabAktif(tab, pathname);
  return (
    <nav className={k.tabIsi} aria-label={label}>
      {tab.map((t) => (
        <Link key={t.pola} href={admin(t.pola)} className={k.tabItem} aria-current={aktif === t.pola ? "page" : undefined}>
          {t.label}
        </Link>
      ))}
    </nav>
  );
}

/** Tab Isi acara (60150): Rundown, Kamar, Perjalanan, Panduan, Info acara. */
export const TAB_ISI_ACARA: TabAdmin[] = [
  { label: "Rundown", pola: "isi-acara" },
  { label: "Kamar", pola: "isi-acara/kamar" },
  { label: "Perjalanan", pola: "isi-acara/perjalanan" },
  { label: "Panduan", pola: "isi-acara/panduan" },
  { label: "Info acara", pola: "isi-acara/info-acara" },
];

/**
 * Tab Modul acara (91827). Desain juga memuat Awarding dan Silent Meeting di depan, tetapi keduanya tidak punya
 * frame di 34/34b; tab itu disembunyikan supaya tidak ada tautan mati.
 */
export const TAB_MODUL_ACARA: TabAdmin[] = [
  { label: "Kuis live", pola: "modul-acara/kuis-live" },
  { label: "Guess the Spot", pola: "modul-acara/guess-the-spot" },
  { label: "Karaoke Battle", pola: "modul-acara/karaoke-battle" },
  { label: "Night Bingo", pola: "modul-acara/night-bingo" },
  { label: "Wahana", pola: "modul-acara/wahana" },
  { label: "Vote", pola: "modul-acara/vote" },
  { label: "Poin WLM", pola: "modul-acara/poin-wlm" },
];

/* ---------- Kartu, tabel, tombol ikon ---------- */

/** Kartu putih berbingkai. `tanpaPad` untuk kartu berisi baris (91907). */
export function KartuAdmin({ children, tanpaPad, className, ...rest }: { children: ReactNode; tanpaPad?: boolean; className?: string } & Omit<ComponentProps<"section">, "children" | "className">) {
  return <section className={gabung(k.kartu, tanpaPad && k.kartuTanpaPad, className)} {...rest}>{children}</section>;
}

/** Kepala kartu: judul (Heading 2) dan keterangan, aksi di kanan. */
export function KepalaKartu({ judul, keterangan, aksi }: { judul: ReactNode; keterangan?: ReactNode; aksi?: ReactNode }) {
  return (
    <div className={k.kartuKepala}>
      <div className={k.kartuKepalaTeks}>
        <h2 className={teks.heading2}>{judul}</h2>
        {keterangan ? <p className={gabung(teks.bodyS, k.redup)}>{keterangan}</p> : null}
      </div>
      {aksi}
    </div>
  );
}

/** Tombol ikon bulat 44 berbingkai untuk aksi baris (ubah, hapus, tambah). `label` wajib. */
export function IkonAksi({ ikon, label, onClick, disabled }: { ikon: IconName; label: string; onClick?: () => void; disabled?: boolean }) {
  return (
    <button type="button" className={k.ikonAksi} aria-label={label} title={label} onClick={onClick} disabled={disabled}>
      <Ikon nama={ikon} ukuran={24} />
    </button>
  );
}

/* ---------- Isian ---------- */

/** Pilihan (select) bergaya Input desain, panah caret-down di kanan. */
export function Pilihan({ label, bantuan, pilihan, ...rest }: { label: string; bantuan?: string; pilihan: (string | { nilai: string; label: string })[] } & Omit<ComponentProps<"select">, "id" | "children">) {
  const id = useId();
  return (
    <div className={k.medan}>
      <label htmlFor={id} className={k.medanLabel}>{label}</label>
      <div className={k.pilihWadah}>
        <select id={id} className={k.pilih} aria-describedby={bantuan ? `${id}-b` : undefined} {...rest}>
          {pilihan.map((p) => (typeof p === "string" ? <option key={p} value={p}>{p}</option> : <option key={p.nilai} value={p.nilai}>{p.label}</option>))}
        </select>
        <Ikon nama="caret-down" ukuran={20} className={k.pilihPanah} />
      </div>
      {bantuan ? <p id={`${id}-b`} className={k.medanBantu}>{bantuan}</p> : null}
    </div>
  );
}

/* ---------- Lapisan: laci kanan dan dialog ---------- */

function useLapisan(terbuka: boolean, onTutup: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  // onTutup di ref: fungsi baru tiap render tidak boleh menjalankan ulang efek fokus.
  const tutupRef = useRef(onTutup);
  useEffect(() => { tutupRef.current = onTutup; });
  useEffect(() => {
    if (!terbuka) return;
    const pemicu = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const tekan = (e: KeyboardEvent) => { if (e.key === "Escape") tutupRef.current(); };
    document.addEventListener("keydown", tekan);
    return () => { document.removeEventListener("keydown", tekan); pemicu?.focus?.(); };
  }, [terbuka]);
  return ref;
}

/** Laci kanan 560 (Tambah sesi 60400, Ubah spot 93744): judul, keterangan, tombol tutup, isi bergulir, kaki tombol. */
export function Laci({ terbuka, onTutup, judul, keterangan, children, kaki }: { terbuka: boolean; onTutup: () => void; judul: string; keterangan?: ReactNode; children?: ReactNode; kaki?: ReactNode }) {
  const ref = useLapisan(terbuka, onTutup);
  const idJudul = useId();
  if (!terbuka) return null;
  return (
    <>
      <div className={k.tirai} onClick={onTutup} aria-hidden />
      <div ref={ref} className={k.laci} role="dialog" aria-modal="true" aria-labelledby={idJudul} tabIndex={-1}>
        <div className={k.laciKepala}>
          <div className={k.kepalaTeks}>
            <h2 id={idJudul} className={teks.heading2}>{judul}</h2>
            {keterangan ? <p className={gabung(teks.bodyS, k.redup)}>{keterangan}</p> : null}
          </div>
          <IkonTombol ikon="x" label="Tutup" onClick={onTutup} />
        </div>
        <div className={k.laciIsi}>{children}</div>
        {kaki ? <div className={k.laciKaki}>{kaki}</div> : null}
      </div>
    </>
  );
}

/** Dialog konfirmasi 440 (Hapus misi 99334): judul Heading 2, isi Body M text-2, tombol kanan (Batal, aksi). */
export function Dialog({ terbuka, onTutup, judul, children, kaki }: { terbuka: boolean; onTutup: () => void; judul: string; children?: ReactNode; kaki?: ReactNode }) {
  const ref = useLapisan(terbuka, onTutup);
  const idJudul = useId();
  if (!terbuka) return null;
  return (
    <>
      <div className={k.tirai} onClick={onTutup} aria-hidden />
      <div ref={ref} className={k.dialog} role="alertdialog" aria-modal="true" aria-labelledby={idJudul} tabIndex={-1}>
        <h2 id={idJudul} className={teks.heading2}>{judul}</h2>
        {children ? <div className={k.dialogIsi}>{children}</div> : null}
        {kaki ? <div className={k.dialogKaki}>{kaki}</div> : null}
      </div>
    </>
  );
}

/* ---------- Memuat ---------- */

/** Skeleton kartu (93716): bar kicker 80, angka 160x32, isi 240. */
export function MemuatKartu({ label = "Memuat" }: { label?: string }) {
  return (
    <div className={k.memuatKartu} role="status" aria-label={label}>
      <Skeleton lebar={80} batang />
      <Skeleton lebar={160} tinggi={32} />
      <Skeleton lebar={240} batang />
    </div>
  );
}

/** Skeleton baris (93724): lingkaran 40 dan dua garis. */
export function MemuatBaris({ label = "Memuat" }: { label?: string }) {
  return (
    <div className={k.memuatBaris} role="status" aria-label={label}>
      <Skeleton lebar={40} tinggi={40} bulat />
      <div className={k.memuatTeks}>
        <Skeleton lebar={160} batang />
        <Skeleton lebar={100} batang />
      </div>
    </div>
  );
}

/* ---------- Keadaan demo dan simpan palsu ---------- */

/**
 * Keadaan layar dari URL `?keadaan=` (mis. kosong, memuat, galat, gagal-simpan), dipakai indeks untuk membuka
 * frame keadaan. Dibaca ulang saat path berganti. Tanpa parameter: null (keadaan normal).
 */
export function useKeadaanDemo(): string | null {
  const pathname = usePathname();
  const [nilai, setNilai] = useState<string | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- ?keadaan= dibaca dari URL sesudah mount supaya render server dan klien sama; dibaca ulang saat path berganti
    try { setNilai(new URLSearchParams(window.location.search).get("keadaan")); } catch { setNilai(null); }
  }, [pathname]);
  return nilai;
}

/** Simpan tiruan: jeda singkat, lalu berhasil atau gagal. Tidak ada yang dikirim ke mana pun. */
export function simpanTiruan(gagal = false, jeda = 600): Promise<void> {
  return new Promise((selesai, tolak) => setTimeout(() => (gagal ? tolak(new Error("gagal")) : selesai()), jeda));
}

/* ---------- Tos ---------- */

type ItemTos = { id: number; pesan: string; galat?: boolean };

/** Tos admin di kanan bawah layar, hilang sendiri sesudah 4 detik. Kembalikan [elemen, tampilkan]. */
export function useTos(): [ReactNode, (pesan: string, galat?: boolean) => void] {
  const [daftar, setDaftar] = useState<ItemTos[]>([]);
  const pewaktu = useRef(new Set<ReturnType<typeof setTimeout>>());
  // Pewaktu yang tersisa dibatalkan saat layar ditutup, supaya tidak mengubah state sesudah unmount.
  useEffect(() => {
    const semua = pewaktu.current;
    return () => { semua.forEach(clearTimeout); semua.clear(); };
  }, []);
  const tampilkan = useCallback((pesan: string, galat?: boolean) => {
    const id = Date.now() + Math.random();
    setDaftar((d) => [...d, { id, pesan, galat }]);
    const t = setTimeout(() => { pewaktu.current.delete(t); setDaftar((d) => d.filter((x) => x.id !== id)); }, 4000);
    pewaktu.current.add(t);
  }, []);
  const elemen = (
    <div className={k.tosWadah} aria-live="polite">
      {daftar.map((t) => (
        <div key={t.id} className={gabung(k.tos, t.galat && k.tosGalat)} role={t.galat ? "alert" : "status"}>
          <Ikon nama={t.galat ? "warning-circle" : "check-circle"} ukuran={24} />
          <span className={k.tosTeks}>{t.pesan}</span>
        </div>
      ))}
    </div>
  );
  return [elemen, tampilkan];
}
