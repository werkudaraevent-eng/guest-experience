"use client";

import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { EDITOR, PRATINJAU_BINGKAI, type Bingkai } from "../../../data";
import { GERAK, teks } from "../../../theme/Tema";
import { Ikon, TabSegmen, Tombol, useToast } from "../../../ui";
import type { PropsLayar } from "../../tipe";
import { RUTE, app } from "../../rute";
import { AksiFoto, IsianKeterangan, LembarBawah, LembarTag, PilihanBingkai13, PillGaleri, sesudah } from "./bagian";
import s from "./unggah.module.css";

/*
 * Foto baru (halaman 13): m07 13419 Galeri HP aktif, m07b 122842 keterangan diisi, m08 13467 sheet Galeri HP Android,
 * m09 13571 iPhone, m10 14462 HP tidak bisa menyimpan salinan asli.
 * Bingkai Tanpa, Tanda, Label, Bingkai, Film mengganti pratinjau (PRATINJAU_BINGKAI.ballroom).
 * Kirim: gerak k2 (foto terbang ke tumpukan, 360 ms), lalu kembali ke Momen dengan toast m23 atau m24.
 */

export type VarianFotoBaru = "galeri" | "keterangan" | "android" | "iphone" | "tidak-bisa";
type Sistem = "android" | "iphone";

const LANGKAH: Record<Sistem, { judul: string; isi: string }[]> = {
  android: [
    { judul: "Ketuk Aktifkan", isi: "Pill Galeri HP menyala. Foto berikutnya tidak perlu ditanya lagi." },
    { judul: "Kirim foto seperti biasa", isi: "Salinan asli masuk ke folder Unduhan. Kalau Chrome minta izin mengunduh beberapa berkas, ketuk Izinkan." },
    { judul: "Matikan kapan saja", isi: "Ketuk pill Galeri HP lagi, atau buka Saya, lalu Pengaturan." },
  ],
  iphone: [
    { judul: "Ketuk Aktifkan", isi: "Pill Galeri HP menyala untuk foto berikutnya." },
    { judul: "Pilih Simpan Gambar", isi: "Tiap kali kamu mengirim, lembar bagikan iPhone terbuka. Pilih Simpan Gambar agar salinan asli masuk ke Foto." },
    { judul: "Matikan kapan saja", isi: "Ketuk pill Galeri HP lagi, atau buka Saya, lalu Pengaturan." },
  ],
};

/** Sheet "Simpan fotomu ke galeri HP?" (m08 Android, m09 iPhone). */
export function LembarGaleri({ terbuka, sistemAwal, onTutup, onAktifkan }: { terbuka: boolean; sistemAwal: Sistem; onTutup: () => void; onAktifkan: () => void }) {
  const [sistem, setSistem] = useState<Sistem>(sistemAwal);
  return (
    <LembarBawah
      terbuka={terbuka}
      onTutup={onTutup}
      judul="Simpan fotomu ke galeri HP?"
      aksi={
        <>
          <Tombol penuh className={s.tombolKirim} onClick={onAktifkan}>Aktifkan</Tombol>
          <Tombol penuh varian="quiet" onClick={onTutup}>Nanti</Tombol>
        </>
      }
    >
      <p className={`${teks.bodyS} ${s.redup}`}>
        Salinan asli, tanpa tanda, ikut disimpan di HP tiap kali kamu mengirim foto. Berlaku untuk foto berikutnya sampai kamu mematikannya.
      </p>
      <TabSegmen label="Jenis HP" pilihan={[{ nilai: "android", label: "Android" }, { nilai: "iphone", label: "iPhone" }]} nilai={sistem} onPilih={setSistem} />
      <ol className={s.langkah}>
        {LANGKAH[sistem].map((l, i) => (
          <li key={l.judul}>
            <span className={s.nomorLangkah} aria-hidden>{i + 1}</span>
            <div>
              <span className={teks.title}>{l.judul}</span>
              <span className={`${teks.bodyS} ${s.redup}`}>{l.isi}</span>
            </div>
          </li>
        ))}
      </ol>
    </LembarBawah>
  );
}

function LayarFotoBaru({ varian }: { varian: VarianFotoBaru }) {
  const router = useRouter();
  const toast = useToast();
  const tidakBisa = varian === "tidak-bisa";
  const [galeri, setGaleri] = useState(varian === "galeri" || varian === "keterangan");
  const [lembar, setLembar] = useState<Sistem | null>(varian === "android" ? "android" : varian === "iphone" ? "iphone" : null);
  const [bingkai, setBingkai] = useState<Bingkai>("tanpa");
  const [segmen, setSegmen] = useState<"tanda" | "filter">("tanda");
  const [keterangan, setKeterangan] = useState(varian === "keterangan" ? EDITOR.contohKeterangan : "");
  const [tag, setTag] = useState<string[]>([]);
  const [lembarTag, setLembarTag] = useState(false);
  const [lokasi, setLokasi] = useState(false);
  const [terbang, setTerbang] = useState(false);

  const tutupLembar = useCallback(() => setLembar(null), []);
  const tutupTag = useCallback(() => setLembarTag(false), []);

  const ketukGaleri = () => {
    if (galeri) setGaleri(false);
    else setLembar("android");
  };

  const kirim = () => {
    setTerbang(true);
    sesudah(GERAK.lambat, () => {
      router.push(app(RUTE.momen));
      if (tidakBisa) toast("Foto asli belum bisa disimpan di HP. Fotomu tetap terkirim.", "galat");
      else if (galeri) toast("Terkirim. Salinan asli juga tersimpan di HP.", "sukses");
      else toast("Terkirim.", "sukses");
    });
  };

  const tinggi = lembar ? "400" : undefined;

  return (
    <div className={s.terang}>
      <div className={s.bilah}>
        <button type="button" className={s.tombolBulat} aria-label="Kembali ke kamera" onClick={() => router.push(app("momen/kamera"))}>
          <Ikon nama="caret-left" />
        </button>
        <h1 className={`${teks.heading1} ${s.bilahJudul}`}>Foto baru</h1>
        <PillGaleri nyala={galeri} onKetuk={ketukGaleri} disabled={tidakBisa} />
      </div>

      <div className={s.pratinjau} data-tinggi={tinggi} data-terbang={terbang}>
        <img src={PRATINJAU_BINGKAI.ballroom[bingkai]} alt={`Pratinjau foto, tanda ${bingkai}`} width={358} height={340} fetchPriority="high" />
      </div>

      {tidakBisa ? (
        <div className={s.banner} role="status">
          <Ikon nama="info" />
          <span>HP ini belum bisa menyimpan salinan asli. Fotomu tetap terkirim.</span>
        </div>
      ) : null}

      <TabSegmen label="Pengaturan foto" pilihan={[{ nilai: "tanda", label: "Tanda" }, { nilai: "filter", label: "Filter" }]} nilai={segmen} onPilih={setSegmen} />
      {segmen === "tanda" ? (
        <PilihanBingkai13 nilai={bingkai} onPilih={setBingkai} />
      ) : (
        <p className={s.catatanFilter}>Pilihan filter belum ada di desain.</p>
      )}

      <AksiFoto jumlahTag={tag.length} onTag={() => setLembarTag(true)} lokasi={lokasi} onLokasi={() => setLokasi((l) => !l)} />
      {lembar || tidakBisa ? null : <IsianKeterangan nilai={keterangan} onUbah={setKeterangan} />}
      <Tombol penuh className={s.tombolKirim} onClick={kirim} memuat={terbang}>Kirim</Tombol>

      <LembarGaleri
        key={lembar ?? "tutup"}
        terbuka={lembar !== null}
        sistemAwal={lembar ?? "android"}
        onTutup={tutupLembar}
        onAktifkan={() => { setGaleri(true); setLembar(null); }}
      />
      <LembarTag terbuka={lembarTag} onTutup={tutupTag} dipilihAwal={tag} onSelesai={(d) => { setTag(d); setLembarTag(false); }} />
    </div>
  );
}

export const FotoBaruGaleri = (_: PropsLayar) => <LayarFotoBaru varian="galeri" />;
export const FotoBaruKeterangan = (_: PropsLayar) => <LayarFotoBaru varian="keterangan" />;
export const FotoBaruAndroid = (_: PropsLayar) => <LayarFotoBaru varian="android" />;
export const FotoBaruIphone = (_: PropsLayar) => <LayarFotoBaru varian="iphone" />;
export const FotoBaruTidakBisa = (_: PropsLayar) => <LayarFotoBaru varian="tidak-bisa" />;
