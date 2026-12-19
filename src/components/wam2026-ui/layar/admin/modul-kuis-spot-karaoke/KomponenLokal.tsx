"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useId, type ComponentProps, type ReactNode } from "react";
import { teks } from "../../../theme/Tema";
import { Ikon, type IconName } from "../../../ui";
import { admin, jalurKanonis } from "../../rute";
import { gayaAdmin, type TabAdmin } from "../bersama/Kerangka";
import l from "./komponen-lokal.module.css";

/*
 * Komponen lokal subfolder modul-kuis-spot-karaoke. Usulan untuk kit bersama ada di laporan agen:
 * tab yang tetap menyala di rute turunan, isian dengan penghitung karakter, kotak cari, opsi centang, keadaan kosong admin.
 */

const gabung = (...x: (string | false | undefined | null)[]) => x.filter(Boolean).join(" ");

/** Tab Modul acara yang tetap menyala di rute turunan (mis. kuis-live/:id, guess-the-spot/slot/1). */
export function TabModul({ tab }: { tab: TabAdmin[] }) {
  const jalur = jalurKanonis(usePathname()).replace(/\/$/, "");
  return (
    <nav className={gayaAdmin.tabIsi} aria-label="Modul acara">
      {tab.map((t) => {
        const tujuan = admin(t.pola);
        const aktif = jalur === tujuan || jalur.startsWith(`${tujuan}/`);
        return (
          <Link key={t.pola} href={tujuan} className={gayaAdmin.tabItem} aria-current={aktif ? "page" : undefined}>
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}

/** Kepala halaman modul: remah, judul, keterangan, aksi kanan, tab Modul acara. Sama dengan HalamanKelola, tab menyala di rute turunan. */
export function HalamanModul({ remah, judul, keterangan, aksi, tab, children }: { remah: string[]; judul: string; keterangan: ReactNode; aksi?: ReactNode; tab: TabAdmin[]; children?: ReactNode }) {
  return (
    <div className={gayaAdmin.halaman}>
      <p className={gayaAdmin.remah}>{remah.join(" / ")}</p>
      <div className={gayaAdmin.kepala}>
        <div className={gayaAdmin.kepalaTeks}>
          <h1 className={gabung(teks.heading1, gayaAdmin.kepalaJudul)}>{judul}</h1>
          <p className={gabung(teks.bodyS, gayaAdmin.redup)}>{keterangan}</p>
        </div>
        {aksi ? <div className={gayaAdmin.kepalaAksi}>{aksi}</div> : null}
      </div>
      <TabModul tab={tab} />
      {children}
    </div>
  );
}

/** Isian dengan penghitung "14 dari 80" di pojok kanan bawah kotak (65660, 66298). */
export function InputHitung({ label, nilai, onUbah, maks, galat, multibaris, labelTersembunyi, placeholder }: {
  label: string; nilai: string; onUbah: (v: string) => void; maks: number; galat?: string; multibaris?: boolean; labelTersembunyi?: boolean; placeholder?: string;
}) {
  const id = useId();
  const idHitung = `${id}-hitung`;
  const idGalat = `${id}-galat`;
  const umum = {
    id, value: nilai, maxLength: maks, placeholder,
    className: l.hitungIsi,
    "aria-invalid": galat ? true : undefined,
    "aria-describedby": gabung(idHitung, galat && idGalat),
  };
  return (
    <div className={l.medan}>
      <label htmlFor={id} className={labelTersembunyi ? l.tersembunyi : l.medanLabel}>{label}</label>
      <div className={gabung(l.hitungKotak, galat && l.hitungGalat)}>
        {multibaris
          ? <textarea {...umum} rows={2} onChange={(e) => onUbah(e.target.value)} />
          : <input {...umum} onChange={(e) => onUbah(e.target.value)} />}
        <span id={idHitung} className={l.hitungAngka}>{nilai.length} dari {maks}</span>
      </div>
      {galat ? <p id={idGalat} className={l.galat}><Ikon nama="warning" ukuran={16} />{galat}</p> : null}
    </div>
  );
}

/** Kotak cari dengan ikon kaca pembesar (91827 "Cari nama spot", 94718 "Cari nama BOD"). */
export function KotakCari({ label, nilai, onUbah }: { label: string; nilai: string; onUbah: (v: string) => void }) {
  return (
    <div className={l.cari}>
      <Ikon nama="magnifying-glass" ukuran={24} className={l.cariIkon} />
      <input type="search" className={l.cariIsi} placeholder={label} aria-label={label} value={nilai} onChange={(e) => onUbah(e.target.value)} />
    </div>
  );
}

/** Opsi bulat: lingkaran kosong, atau merah dengan centang bila terpilih (92068 pilihan jawaban, 94718 juri). */
export function OpsiCentang({ jenis, nama, label, terpilih, onPilih }: { jenis: "radio" | "checkbox"; nama?: string; label: string; terpilih: boolean; onPilih: () => void }) {
  return (
    <label className={l.opsi}>
      <input type={jenis} name={nama} className={l.opsiAsli} checked={terpilih} onChange={onPilih} />
      <span className={l.opsiBulat} aria-hidden>{terpilih ? <Ikon nama="check" ukuran={16} /> : null}</span>
      <span className={terpilih ? l.opsiTeksPilih : l.opsiTeks}>{label}</span>
    </label>
  );
}

/** Keadaan kosong admin: lingkaran 64 krem, ikon 32, judul Heading 2, satu kalimat (65756, 93534, 95313, 102338). */
export function KosongAdmin({ ikon, judul, isi, aksi, putus }: { ikon: IconName; judul: string; isi: string; aksi?: ReactNode; putus?: boolean }) {
  return (
    <div className={gabung(l.kosong, putus && l.kosongPutus)}>
      <span className={l.kosongLingkar} aria-hidden><Ikon nama={ikon} ukuran={32} /></span>
      <h2 className={gabung(teks.heading2, l.kosongJudul)}>{judul}</h2>
      <p className={l.kosongIsi}>{isi}</p>
      {aksi ? <div className={l.kosongAksi}>{aksi}</div> : null}
    </div>
  );
}

/** Kotak foto: foto bila ada, kalau tidak kotak krem dengan ikon gambar (91827 kolom Foto). */
export function KotakFoto({ foto, alt, lebar, tinggi, teks: keterangan, besar }: { foto?: string; alt: string; lebar: number | string; tinggi: number; teks?: string; besar?: boolean }) {
  const gaya = { width: lebar, height: tinggi };
  if (foto) return <img src={foto} alt={alt} width={typeof lebar === "number" ? lebar : undefined} height={tinggi} className={gabung(l.foto, besar && l.fotoBesar)} style={gaya} />;
  return (
    <span className={gabung(l.fotoKosong, besar && l.fotoBesar)} style={gaya} role="img" aria-label={alt}>
      <Ikon nama="images" ukuran={24} />
      {keterangan ? <span className={l.fotoTeks}>{keterangan}</span> : null}
    </span>
  );
}

/** Banner galat dengan aksi di kanan (93744 "Coba lagi", 103044). */
export function BannerGalat({ children, aksi }: { children: ReactNode; aksi?: ReactNode }) {
  return (
    <div className={l.banner} role="alert">
      <Ikon nama="warning-circle" ukuran={24} className={l.bannerIkon} />
      <p className={l.bannerTeks}>{children}</p>
      {aksi}
    </div>
  );
}

/** Banner peringatan kuning (65756 Modul mati). */
export function BannerPeringatan({ children }: { children: ReactNode }) {
  return (
    <div className={l.bannerKuning} role="status">
      <Ikon nama="warning-circle" ukuran={24} className={l.bannerKuningIkon} />
      <p className={l.bannerTeks}>{children}</p>
    </div>
  );
}

/** Tombol teks merah tanpa bingkai (Atur slot, Hapus, Tampilkan semua, Coba lagi). Area ketuk 44. */
export function TombolTeks({ children, gelap, ...rest }: { children: ReactNode; gelap?: boolean } & Omit<ComponentProps<"button">, "children" | "type">) {
  return <button type="button" className={gabung(l.tombolTeks, gelap && l.tombolTeksGelap)} {...rest}>{children}</button>;
}

/** Tautan teks merah (Atur slot di 91827). */
export function TautanTeks({ href, children, gelap }: { href: string; children: ReactNode; gelap?: boolean }) {
  return <Link href={href} className={gabung(l.tombolTeks, gelap && l.tombolTeksGelap)}>{children}</Link>;
}

export { l as gayaLokal };
