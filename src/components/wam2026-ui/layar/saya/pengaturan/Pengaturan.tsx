"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { LAYAR_PENGATURAN, PENGATURAN, type BarisPengaturan } from "../../../data/saya";
import { teks } from "../../../theme/Tema";
import { Banner, Chip, Ikon, IkonTombol, Skeleton, Switch, useToast } from "../../../ui";
import type { PropsLayar } from "../../tipe";
import { RUTE, app } from "../../rute";
import { SheetNotifikasi, type KeadaanNotif } from "./SheetNotifikasi";
import { SheetPasang } from "./SheetPasang";
import { SheetPassword } from "./SheetPassword";
import { CONTOH_GALAT_PASSWORD, type IdPerangkat } from "./teks";
import s from "./pengaturan.module.css";

/*
 * Pengaturan [37133] (halaman 16). Keadaan lain dibuka lewat prop `awal` dari registri:
 * memuat [37294], offline [37360], toast password [37525], sheet Notifikasi di HP, sheet Ganti password, sheet Pasang.
 */

export type SheetPengaturan =
  | { jenis: "notifikasi"; keadaan: KeadaanNotif }
  | { jenis: "password"; galat?: boolean }
  | { jenis: "pasang"; perangkat: IdPerangkat };

export type AwalPengaturan = {
  keadaan?: "normal" | "memuat" | "offline";
  sheet?: SheetPengaturan;
  /** Tampilkan toast Password baru tersimpan saat layar dibuka ([37525]). */
  toastPassword?: boolean;
};

const nilaiAwalSaklar = (): Record<string, boolean> =>
  Object.fromEntries(PENGATURAN.flatMap((g) => g.baris).filter((b) => b.jenis === "switch").map((b) => [b.id, Boolean(b.aktif)]));

/** Baris skeleton per grup [37294]: Tampilan 2, Notifikasi 4, Misi 1. */
const SKELETON = [
  { judul: "TAMPILAN", jumlah: 2 },
  { judul: "NOTIFIKASI", jumlah: 4 },
  { judul: "MISI", jumlah: 1 },
];

function Bilah() {
  return (
    <div className={s.bilah}>
      <IkonTombol ikon="caret-left" label="Kembali" href={app(RUTE.saya)} />
      <h1 className={s.judul}>{LAYAR_PENGATURAN.judul}</h1>
    </div>
  );
}

export function Pengaturan({ awal }: { awal?: AwalPengaturan }) {
  const toast = useToast();
  const [saklar, setSaklar] = useState(nilaiAwalSaklar);
  const [sheet, setSheet] = useState<SheetPengaturan | null>(awal?.sheet ?? null);
  // Keadaan Notifikasi di HP bertahan saat sheet ditutup; bawaan Aktif seperti lencana di daftar.
  const [notif, setNotif] = useState<KeadaanNotif>(awal?.sheet?.jenis === "notifikasi" ? awal.sheet.keadaan : "aktif");
  const tutup = useCallback(() => setSheet(null), []);
  const ubahNotif = useCallback((k: KeadaanNotif) => setNotif(k), []);

  useEffect(() => {
    if (awal?.toastPassword) toast(LAYAR_PENGATURAN.toastPassword);
  }, [awal?.toastPassword, toast]);

  if (awal?.keadaan === "memuat") {
    return (
      <div className={s.layar} role="status" aria-label="Memuat pengaturan">
        <Bilah />
        {SKELETON.map((g) => (
          <div key={g.judul} className={s.grup}>
            <p className={`${teks.kicker} ${s.caption}`}>{g.judul}</p>
            <div className={s.skeletonGrup}>
              {Array.from({ length: g.jumlah }, (_, i) => (
                <div key={i} className={s.skeletonBaris}>
                  <Skeleton lebar={40} tinggi={40} bulat lembut />
                  <span className={s.skeletonTeks}>
                    <Skeleton lebar={160} tinggi={14} batang lembut />
                    <Skeleton lebar={100} tinggi={12} batang lembut />
                  </span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    );
  }

  const notifAktif = ["aktif", "terkirim", "gagal", "hitung", "muncul"].includes(notif);

  const aksiTautan = (b: BarisPengaturan): { href?: string; onClick?: () => void } | null => {
    switch (b.id) {
      case "notifikasi-hp": return { onClick: () => setSheet({ jenis: "notifikasi", keadaan: notif }) };
      case "pasang-layar-utama": return { onClick: () => setSheet({ jenis: "pasang", perangkat: "iphone" }) };
      case "ganti-password": return { onClick: () => setSheet({ jenis: "password" }) };
      case "bantuan":
      case "hubungi-panitia": return { href: app(RUTE.bantuan) };
      default: return null;
    }
  };

  const isiBaris = (b: BarisPengaturan, kanan: ReactNode) => (
    <>
      <Ikon nama={b.ikon} />
      <span className={s.barisTeks}>
        <span className={teks.title}>{b.label}</span>
        {b.sub ? <span className={`${teks.bodyS} ${s.info}`}>{b.sub}</span> : null}
      </span>
      {kanan}
    </>
  );

  const baris = (b: BarisPengaturan) => {
    if (b.jenis === "switch") {
      return (
        <div key={b.id} className={s.baris}>
          {isiBaris(b, <Switch nyala={saklar[b.id]} label={b.label} onUbah={(n) => setSaklar((v) => ({ ...v, [b.id]: n }))} />)}
        </div>
      );
    }
    const lencana = b.id === "notifikasi-hp" && notifAktif ? b.lencana : undefined;
    const kanan = (
      <span className={s.nilai}>
        {b.nilai ? <span className={teks.bodyS}>{b.nilai}</span> : null}
        {lencana ? <Chip nada="sukses">{lencana}</Chip> : null}
        <Ikon nama="caret-right" className={s.panah} />
      </span>
    );
    const aksi = aksiTautan(b);
    // Bahasa: desain belum punya pilihan bahasa lain, jadi baris ini menampilkan nilai saja (bukan tombol).
    if (!aksi) return <div key={b.id} className={s.baris}>{isiBaris(b, kanan)}</div>;
    if (aksi.href) return <Link key={b.id} href={aksi.href} className={s.baris}>{isiBaris(b, kanan)}</Link>;
    return (
      <button key={b.id} type="button" className={s.baris} onClick={aksi.onClick} aria-haspopup="dialog">
        {isiBaris(b, kanan)}
      </button>
    );
  };

  return (
    <div className={s.layar}>
      <Bilah />
      {awal?.keadaan === "offline" ? <Banner jenis="offline">{LAYAR_PENGATURAN.offline}</Banner> : null}
      {PENGATURAN.map((g) => (
        <section key={g.judul} className={s.grup}>
          <h2 className={`${teks.kicker} ${s.caption}`}>{g.judul}</h2>
          <div className={s.daftar}>{g.baris.map(baris)}</div>
          {g.catatan ? <p className={`${teks.bodyS} ${s.catatan}`}>{g.catatan}</p> : null}
        </section>
      ))}
      <p className={`${teks.bodyS} ${s.versi}`}>{LAYAR_PENGATURAN.versi}</p>

      <SheetNotifikasi
        terbuka={sheet?.jenis === "notifikasi"}
        onTutup={tutup}
        keadaan={notif}
        onUbah={ubahNotif}
        onCaraPasang={() => setSheet({ jenis: "pasang", perangkat: "iphone" })}
      />
      {sheet?.jenis === "pasang" ? <SheetPasang terbuka onTutup={tutup} perangkatAwal={sheet.perangkat} /> : null}
      {sheet?.jenis === "password" ? (
        <SheetPassword
          terbuka
          onTutup={tutup}
          isiAwal={sheet.galat ? CONTOH_GALAT_PASSWORD : undefined}
          onSimpan={() => {
            setSheet(null);
            toast(LAYAR_PENGATURAN.toastPassword);
          }}
        />
      ) : null}
    </div>
  );
}

/** Pembungkus registri: satu komponen per keadaan desain. */
export const varian = (awal: AwalPengaturan) => {
  function LayarPengaturan(_: PropsLayar) {
    return <Pengaturan awal={awal} />;
  }
  return LayarPengaturan;
};
