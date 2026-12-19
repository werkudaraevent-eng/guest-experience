"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { teks } from "../../theme/Tema";
import { Ikon, Sheet, TabSegmen, Tombol, type IconName } from "../../ui";
import { PERAMBAN, SHEET_PASANG, type IdPerangkat } from "../saya/pengaturan/teks";
import type { PropsLayar } from "../tipe";
import { RUTE, app } from "../rute";
import { PANGGILAN_RANI, RUTE_MASUK } from "./masuk-alur";
import s from "./masuk-mulai.module.css";

/*
 * Mulai (halaman 05 dan 16): 6777 izin notifikasi (Android), 41899 iPhone belum dipasang, 41933 izin ditolak,
 * sheet cara pasang di atas layar versi iPhone: 6847 Safari di iPhone, 6965 Chrome Android, 41968 Chrome di iPhone,
 * 42044 Samsung Internet, 42114 Chrome di laptop, 42186 Edge, 42258 Safari di Mac. 6812 izin kamera.
 * Izinkan dan Nanti hanya melanjutkan alur demo; tidak ada izin peramban yang diminta.
 * Langkah per peramban sama dengan sheet Pasang di Pengaturan (layar/saya/pengaturan/teks.ts).
 */

const KABAR: { ikon: IconName; label: string }[] = [
  { ikon: "calendar-blank", label: "Jadwal berubah" },
  { ikon: "user-focus", label: "Absen dibuka" },
  { ikon: "train", label: "Panggilan kumpul" },
];

function Baris({ ikon, label }: { ikon: IconName; label: string }) {
  return (
    <li className={s.baris}>
      <span className={s.tile} aria-hidden><Ikon nama={ikon} /></span>
      <span className={teks.title}>{label}</span>
    </li>
  );
}

function AksiIzin({ lanjut }: { lanjut: string }) {
  const router = useRouter();
  return (
    <div className={s.aksi}>
      <Tombol penuh className={s.tombol} onClick={() => router.push(app(lanjut))}>Izinkan</Tombol>
      <Tombol varian="quiet" penuh className={s.tombol} onClick={() => router.push(app(lanjut))}>Nanti</Tombol>
    </div>
  );
}

/**
 * Layar izin notifikasi. `iphone` menampilkan kartu Tips iPhone, `ditolak` menampilkan peringatan izin ditolak (41933).
 * `panduan` membuka sheet cara pasang sejak awal, `peramban` memilih chip peramban (id dari PERAMBAN).
 */
export function MulaiNotifikasi({
  iphone = false,
  ditolak = false,
  panduan,
  peramban,
}: PropsLayar & { iphone?: boolean; ditolak?: boolean; panduan?: IdPerangkat; peramban?: string }) {
  const [sheet, setSheet] = useState<IdPerangkat | null>(panduan ?? null);
  return (
    <div className={s.layar}>
      <p className={`${teks.kicker} ${s.eyebrow}`}>Selamat datang, {PANGGILAN_RANI}</p>
      <h1 className={s.judul}>Jangan ketinggalan kabar</h1>
      <div className={s.contoh} role="img" aria-label="Contoh notifikasi WAM: Jadwal berubah. Sesi kelompok mundur ke 14.30.">
        <span className={s.tileWam} aria-hidden>WAM</span>
        <span className={s.contohTeks} aria-hidden>
          <span className={teks.title}>Jadwal berubah</span>
          <span className={`${teks.bodyS} ${s.redup}`}>Sesi kelompok mundur ke 14.30.</span>
        </span>
      </div>
      {ditolak ? (
        <div className={s.ditolak} role="status">
          <Ikon nama="warning-circle" className={s.ditolakIkon} />
          <p className={s.tipsTeks}>HP ini menolak notifikasi. Coba lagi, atau periksa izin notifikasi WAM.</p>
        </div>
      ) : iphone ? (
        <div className={s.tips}>
          <p className={s.tipsTeks}>Di iPhone, pasang WAM ke layar utama dulu supaya notifikasi bisa masuk.</p>
          <button type="button" className={s.tautan} onClick={() => setSheet("iphone")} aria-haspopup="dialog">Lihat caranya</button>
        </div>
      ) : null}
      <ul className={s.daftar}>
        {KABAR.map((k) => <Baris key={k.label} {...k} />)}
      </ul>
      <div className={s.spasi} />
      <AksiIzin lanjut={RUTE_MASUK.mulaiKamera} />
      <div className={s.sheetPanduan}>
        <Sheet terbuka={sheet !== null} onTutup={() => setSheet(null)} judul={SHEET_PASANG.judul} varian="formulir">
          {sheet ? <IsiPanduan awal={sheet} perambanAwal={peramban} /> : null}
        </Sheet>
      </div>
    </div>
  );
}

function IsiPanduan({ awal, perambanAwal }: { awal: IdPerangkat; perambanAwal?: string }) {
  const [perangkat, setPerangkat] = useState<IdPerangkat>(awal);
  const [pilihan, setPilihan] = useState<string | undefined>(perambanAwal);
  const daftar = PERAMBAN[perangkat];
  const aktif = daftar.find((d) => d.id === pilihan) ?? daftar[0];
  return (
    <>
      <TabSegmen label="Perangkat" pilihan={SHEET_PASANG.perangkat} nilai={perangkat} onPilih={(p) => { setPerangkat(p); setPilihan(undefined); }} />
      <div className={s.peramban} role="group" aria-label="Peramban">
        {daftar.map((d) => (
          <button key={d.id} type="button" className={s.chip} aria-pressed={d.id === aktif.id} onClick={() => setPilihan(d.id)}>
            {d.label}
          </button>
        ))}
      </div>
      <h3 className={s.subjudul}>{SHEET_PASANG.subjudul(aktif.nama)}</h3>
      <ol className={s.langkah}>
        {aktif.langkah.map((l, i) => (
          <li key={l.judul} className={s.langkahBaris}>
            <span className={s.nomor} aria-hidden>{i + 1}</span>
            <span className={s.langkahTeks}>
              <span className={teks.title}>{l.judul}</span>
              <span className={`${teks.bodyS} ${s.redup}`}>{l.isi}</span>
            </span>
          </li>
        ))}
      </ol>
      <p className={`${teks.bodyS} ${s.redup}`}>{SHEET_PASANG.penutup}</p>
    </>
  );
}

/** Izin kamera (6812), langkah terakhir sebelum Beranda. */
export function MulaiKamera(_: PropsLayar) {
  return (
    <div className={s.layar}>
      <h1 className={s.judul}>Izinkan kamera</h1>
      <div className={s.tips}>
        <p className={s.tipsTeks}>WAM butuh kamera untuk dua hal ini. Kamu bisa mengubahnya kapan saja di pengaturan HP.</p>
      </div>
      <ul className={s.daftar}>
        <Baris ikon="camera" label="Foto untuk Momen" />
        <Baris ikon="lock-simple" label="Menyala hanya saat kamu buka" />
      </ul>
      <div className={s.spasi} />
      <AksiIzin lanjut={RUTE.beranda} />
    </div>
  );
}
