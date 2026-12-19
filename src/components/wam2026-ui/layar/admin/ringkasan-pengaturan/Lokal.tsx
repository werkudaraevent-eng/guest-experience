"use client";

import { useId, type ComponentProps, type ReactNode } from "react";
import { teks } from "../../../theme/Tema";
import { Ikon, type IconName } from "../../../ui/Ikon";
import l from "./lokal.module.css";

/*
 * Potongan kecil yang dipakai beberapa layar subfolder ini dan belum ada di kit bersama:
 * kartu angka (57388), label kecil berjarak huruf (Tautan, Berlaku sampai), pemberitahuan info/peringatan,
 * tombol teks bahaya (Hapus), medan teks dengan penghitung huruf atau satuan (56573, 58423, 59318),
 * pilihan radio, dan keadaan kosong admin (57304).
 */

const gabung = (...x: (string | false | undefined | null)[]) => x.filter(Boolean).join(" ");
export { l as gayaLokal };

/** Label 12/600 jarak huruf 18%, huruf biasa (bukan kapital), warna text-2. */
export function LabelKecil({ children, as: Tag = "p" }: { children: ReactNode; as?: "p" | "span" | "dt" }) {
  return <Tag className={l.labelKecil}>{children}</Tag>;
}

/** Kartu angka (Mode acara, Total perkiraan): label kecil, angka 28, keterangan 14. */
export function KartuAngka({ label, nilai, keterangan, children }: { label: string; nilai: string; keterangan?: ReactNode; children?: ReactNode }) {
  return (
    <div className={l.kartuAngka}>
      <LabelKecil>{label}</LabelKecil>
      <p className={gabung(teks.numeralS, l.angka)}>{nilai}</p>
      {keterangan ? <p className={gabung(teks.bodyS, l.redup)}>{keterangan}</p> : null}
      {children}
    </div>
  );
}

/** Pemberitahuan kartu: info (biru) atau peringatan (kuning), ikon 24 di kiri, teks 14. */
export function Pemberitahuan({ jenis, children, aksi }: { jenis: "info" | "peringatan"; children: ReactNode; aksi?: ReactNode }) {
  return (
    <div className={gabung(l.pemberitahuan, jenis === "info" ? l.info : l.peringatan)} role="status">
      <Ikon nama={jenis === "info" ? "info" : "warning-circle"} ukuran={24} className={l.pemberitahuanIkon} />
      <p className={gabung(teks.bodyS, l.pemberitahuanTeks)}>{children}</p>
      {aksi ? <span className={l.pemberitahuanAksi}>{aksi}</span> : null}
    </div>
  );
}

/** Tombol teks bahaya kecil (Hapus, Hapus album): 14/600 warna danger, area ketuk 44. */
export function TombolBahaya({ children, ...rest }: { children: ReactNode } & Omit<ComponentProps<"button">, "children" | "type">) {
  return <button type="button" className={l.tombolBahaya} {...rest}>{children}</button>;
}

/** Tombol teks primary tanpa bingkai (Lihat daftarnya, Ke rombongan, Sembunyikan album). */
export function TombolTeks({ children, besar, ...rest }: { children: ReactNode; besar?: boolean } & Omit<ComponentProps<"button">, "children" | "type">) {
  return <button type="button" className={gabung(l.tombolTeks, besar && l.tombolTeksBesar)} {...rest}>{children}</button>;
}

type PropsMedan = {
  label: string;
  /** Batas huruf: menampilkan "n dari batas" di kanan bawah. */
  batas?: number;
  /** Satuan di kanan bawah (km, malam, porsi). */
  satuan?: string;
  ikon?: IconName;
  /** Isi bebas di kiri kotak (mis. contoh warna). */
  awal?: ReactNode;
  bantuan?: ReactNode;
  galat?: string;
  berhasil?: string;
  multibaris?: boolean;
  value: string;
  onUbah: (nilai: string) => void;
} & Omit<ComponentProps<"input">, "id" | "value" | "onChange">;

/** Medan teks desain admin: kotak 14, isi 16, penghitung atau satuan di kanan bawah, ikon opsional di kiri. */
export function MedanTeks({ label, batas, satuan, ikon, awal, bantuan, galat, berhasil, multibaris, value, onUbah, ...rest }: PropsMedan) {
  const id = useId();
  const idPesan = `${id}-pesan`;
  const pesan = galat ?? berhasil ?? bantuan;
  const pojok = batas ? `${value.length} dari ${batas}` : satuan;
  return (
    <div className={l.medan}>
      <label htmlFor={id} className={l.medanLabel}>{label}</label>
      <div className={gabung(l.kotak, pojok && l.kotakPojok, galat && l.kotakGalat)}>
        {ikon ? <Ikon nama={ikon} ukuran={24} className={l.kotakIkon} /> : null}
        {awal}
        {multibaris ? (
          <textarea
            id={id} className={l.kotakIsi} value={value} maxLength={batas} rows={1}
            aria-invalid={galat ? true : undefined} aria-describedby={pesan ? idPesan : undefined}
            onChange={(e) => onUbah(e.target.value)}
            {...(rest as ComponentProps<"textarea">)}
          />
        ) : (
          <input
            id={id} className={l.kotakIsi} value={value} maxLength={batas}
            aria-invalid={galat ? true : undefined} aria-describedby={pesan ? idPesan : undefined}
            onChange={(e) => onUbah(e.target.value)} {...rest}
          />
        )}
        {pojok ? <span className={l.kotakPojokTeks} aria-hidden={batas ? undefined : true}>{pojok}</span> : null}
      </div>
      {galat ? <p id={idPesan} className={l.pesanGalat} role="alert">{galat}</p>
        : berhasil ? <p id={idPesan} className={l.pesanBerhasil} role="status">{berhasil}</p>
        : bantuan ? <p id={idPesan} className={l.pesanBantu}>{bantuan}</p> : null}
    </div>
  );
}

/** Radio bulat 24 (Mode acara, Kendaraan). */
export function Radio({ nama, nilai, terpilih, onPilih, children, className }: { nama: string; nilai: string; terpilih: boolean; onPilih: (nilai: string) => void; children: ReactNode; className?: string }) {
  return (
    <label className={gabung(l.radio, className)}>
      <input type="radio" name={nama} value={nilai} checked={terpilih} onChange={() => onPilih(nilai)} className={l.radioAsli} />
      <span className={l.radioBulat} aria-hidden />
      <span className={l.radioIsi}>{children}</span>
    </label>
  );
}

/** Kotak centang bulat 24 (Pulang-pergi). */
export function Centang({ nyala, onUbah, children }: { nyala: boolean; onUbah: (nyala: boolean) => void; children: ReactNode }) {
  return (
    <label className={l.radio}>
      <input type="checkbox" checked={nyala} onChange={(e) => onUbah(e.target.checked)} className={l.radioAsli} />
      <span className={l.centangBulat} aria-hidden><Ikon nama="check" ukuran={16} /></span>
      <span className={l.radioIsi}>{children}</span>
    </label>
  );
}

/** Keadaan kosong admin di dalam kartu: ikon 24 di lingkaran krem 64, judul 18, kalimat 16, aksi. */
export function KosongAdmin({ ikon, judul, isi, aksi }: { ikon: IconName; judul: string; isi: string; aksi?: ReactNode }) {
  return (
    <div className={l.kosong}>
      <span className={l.kosongLingkar} aria-hidden><Ikon nama={ikon} ukuran={28} /></span>
      <h2 className={teks.heading2}>{judul}</h2>
      <p className={gabung(teks.bodyM, l.redup)}>{isi}</p>
      {aksi}
    </div>
  );
}
