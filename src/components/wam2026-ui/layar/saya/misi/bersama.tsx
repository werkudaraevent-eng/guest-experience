"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import type { Misi, StatusMisiKelompok, SyaratMisi } from "../../../data";
import { teks } from "../../../theme/Tema";
import { Ikon, IkonTombol, TopBar, type IconName } from "../../../ui";
import { RUTE, app } from "../../rute";
import { PISAH, chipMisi, cariOrang } from "./data-lokal";
import s from "./misi.module.css";

const gabung = (...k: (string | false | undefined)[]) => k.filter(Boolean).join(" ");

/* ---------- Ikon lokal ---------- */

/*
 * list-checks belum ada di ui/icons.ts. Path diekspor (SVG) dari salinan desain halaman 19, instance 24413.
 * Usul fondasi: pindahkan ke ui/icons.ts.
 */
const LIST_CHECKS =
  "M18 8.25C18 8.665 17.665 9 17.25 9L9 9C8.586 9 8.25 8.665 8.25 8.25C8.25 7.836 8.586 7.5 9 7.5L17.25 7.5C17.665 7.5 18 7.836 18 8.25ZM9 3L17.25 3C17.665 3 18 2.665 18 2.25C18 1.836 17.665 1.5 17.25 1.5L9 1.5C8.586 1.5 8.25 1.836 8.25 2.25C8.25 2.665 8.586 3 9 3ZM17.25 13.5L9 13.5C8.586 13.5 8.25 13.836 8.25 14.25C8.25 14.665 8.586 15 9 15L17.25 15C17.665 15 18 14.665 18 14.25C18 13.836 17.665 13.5 17.25 13.5ZM4.72 0.22L2.25 2.69L1.281 1.72C0.988 1.427 0.513 1.427 0.22 1.72C-0.073 2.013 -0.073 2.488 0.22 2.781L1.72 4.281C1.86 4.422 2.051 4.501 2.25 4.501C2.449 4.501 2.64 4.422 2.781 4.281L5.781 1.281C6.074 0.988 6.074 0.513 5.781 0.22C5.488 -0.073 5.013 -0.073 4.72 0.22ZM4.72 6.22L2.25 8.69L1.281 7.72C0.988 7.427 0.513 7.427 0.22 7.72C-0.073 8.013 -0.073 8.488 0.22 8.781L1.72 10.281C1.86 10.422 2.051 10.501 2.25 10.501C2.449 10.501 2.64 10.422 2.781 10.281L5.781 7.281C6.074 6.988 6.074 6.513 5.781 6.22C5.488 5.927 5.013 5.927 4.72 6.22ZM4.72 12.22L2.25 14.69L1.281 13.72C0.988 13.427 0.513 13.427 0.22 13.72C-0.073 14.013 -0.073 14.488 0.22 14.781L1.72 16.281C1.86 16.422 2.051 16.501 2.25 16.501C2.449 16.501 2.64 16.422 2.781 16.281L5.781 13.281C6.074 12.988 6.074 12.513 5.781 12.22C5.488 11.927 5.013 11.927 4.72 12.22Z";

export type IkonMisi = IconName | "list-checks";

/** Ikon desain, termasuk list-checks lokal. Dekoratif kecuali diberi label. */
export function IkonM({ nama, ukuran = 24 }: { nama: IkonMisi; ukuran?: number }) {
  if (nama === "list-checks") {
    return (
      <svg width={ukuran} height={ukuran} viewBox="0 0 24 24" fill="currentColor" aria-hidden focusable="false" style={{ flex: "none" }}>
        <path d={LIST_CHECKS} transform="translate(3 3.75)" />
      </svg>
    );
  }
  return <Ikon nama={nama} ukuran={ukuran} />;
}

/* ---------- Top bar dengan aksi Pengaturan ---------- */

/** Top bar layar misi. `gear`: ikon Pengaturan di kanan seperti desain Detail misi, Tandai, Kirim bukti, Aturan main. */
export function TopBarMisi({ judul, kembaliKe, gear }: { judul: string; kembaliKe?: string; gear?: boolean }) {
  return (
    <TopBar
      judul={judul}
      kembaliKe={kembaliKe}
      aksi={gear ? <Link href={app(RUTE.pengaturan)} aria-label="Pengaturan" className={s.aksiPolos}><Ikon nama="gear" /></Link> : undefined}
    />
  );
}

/* ---------- Header game [23112] ---------- */

export function HeaderMisi({ chip, eyebrow, sapaan, angka, ringkas, kembaliKe }: { chip: string; eyebrow: string; sapaan?: string; angka: string; ringkas: string; kembaliKe?: string }) {
  const router = useRouter();
  return (
    <header className={s.header}>
      <div className={s.headerAtas}>
        {kembaliKe ? <IkonTombol ikon="caret-left" label="Kembali" href={kembaliKe} /> : <IkonTombol ikon="caret-left" label="Kembali" onClick={() => router.back()} />}
        <span className={s.chipHeader}>{chip}</span>
      </div>
      <p className={gabung(teks.kicker, s.eyebrow)}>{eyebrow}</p>
      {sapaan ? <p className={gabung(teks.titleS, s.sapaan)}>{sapaan}</p> : null}
      <h1 className={gabung(teks.numeralXl, s.angkaHeader)}>{angka}</h1>
      <p className={gabung(teks.titleS, s.ringkas)}>{ringkas}</p>
    </header>
  );
}

/* ---------- Status pil dan kartu misi ---------- */

function namaPengirim(id?: string) {
  return id ? cariOrang(id).panggilan : undefined;
}

export function PilStatus({ misi, st, tampilPengirim = true }: { misi: Misi; st: StatusMisiKelompok; tampilPengirim?: boolean }) {
  const pengirim = tampilPengirim ? namaPengirim(st.dikirimOleh) : undefined;
  const oleh = pengirim ? `${PISAH}dikirim ${pengirim}` : "";
  const label = gabung(teks.label, s.pil);
  switch (st.status) {
    case "ditolak":
      return <span className={gabung(label, s.pilDitolak)}><Ikon nama="warning-circle" ukuran={16} />{`Ditolak, boleh kirim ulang${oleh}`}</span>;
    case "terkunci":
      return <span className={gabung(label, s.pilTerkunci)}><Ikon nama="lock-simple" ukuran={16} />{misi.dibuka ?? "Belum dibuka"}</span>;
    case "menunggu":
      return <span className={gabung(label, s.pilMenunggu)}><Ikon nama="hourglass-medium" ukuran={16} />{`Menunggu dicek panitia${oleh}`}</span>;
    case "berhasil":
      return <span className={gabung(label, s.pilBerhasil)}><Ikon nama="check-circle" ukuran={16} />{`Berhasil${oleh}`}</span>;
    default:
      return <span className={gabung(label, s.pilBelum)}>Belum dikerjakan</span>;
  }
}

/** Kartu misi [23111]. Misi yang bisa dikerjakan (belum, ditolak, menunggu) membuka Detail misi. */
export function KartuMisi({ misi, st, href, tampilPengirim }: { misi: Misi; st: StatusMisiKelompok; href?: string; tampilPengirim?: boolean }) {
  const redup = st.status === "terkunci" || st.status === "berhasil";
  const isi = (
    <>
      <div className={s.barisJudul}>
        <h3 className={teks.title}>{misi.judul}</h3>
        <span className={s.poin} data-redup={redup}>+{misi.poin}</span>
      </div>
      <p className={gabung(teks.bodyS, s.keterangan)}>{misi.keterangan}</p>
      <ul className={s.chips} aria-label="Syarat singkat">
        {chipMisi(misi).map((c) => <li key={c} className={gabung(teks.label, s.chipMisi)}>{c}</li>)}
      </ul>
      <PilStatus misi={misi} st={st} tampilPengirim={tampilPengirim} />
    </>
  );
  if (href) return <Link href={href} className={s.kartuMisi}>{isi}</Link>;
  return <article className={s.kartuMisi}>{isi}</article>;
}

/* ---------- Baris syarat [Syarat/Baris] ---------- */

export function BarisSyarat({ ikon, judul, isi }: { ikon: IkonMisi; judul: ReactNode; isi?: ReactNode }) {
  return (
    <li className={s.barisSyarat}>
      <span className={s.ikonBulat} aria-hidden><IkonM nama={ikon} /></span>
      <div className={s.kolomSyarat}>
        <span className={teks.titleS}>{judul}</span>
        {isi ? <span className={gabung(teks.bodyS, s.redup)}>{isi}</span> : null}
      </div>
    </li>
  );
}

/** Ikon baris syarat dari judulnya, seperti desain [24350] [24630]. */
export function ikonSyarat(sy: SyaratMisi): IkonMisi {
  if (sy.judul.startsWith("Foto langsung")) return "camera";
  if (sy.judul.startsWith("Tandai") || sy.judul.startsWith("Siapa")) return "tag";
  if (sy.judul.startsWith("Dinilai")) return "check-circle";
  if (sy.judul.startsWith("Maksimal")) return "list-checks";
  return "info";
}

/* ---------- Keadaan kosong misi ---------- */

type Nada = "krem" | "hijau" | "kuning" | "deep";

/** Lingkaran 140 dengan ikon 64 dan gelembung hias opsional [34789] [34747], judul Montserrat 22, satu kalimat, tombol. */
export function KeadaanMisi({ ikon, nada = "krem", gelembung, judul, isi, aksi }: {
  ikon: IconName; nada?: Nada; gelembung?: { kecil: "hijau" | "rose"; besar: "hijau" | "kuning" }; judul: string; isi: string; aksi?: ReactNode;
}) {
  return (
    <div className={s.keadaan}>
      <div className={s.panggung} aria-hidden>
        {gelembung ? <span className={gabung(s.gelembung, s.gelembungKecil)} data-nada={gelembung.kecil} /> : null}
        <span className={s.lingkar} data-nada={nada}><Ikon nama={ikon} ukuran={64} /></span>
        {gelembung ? <span className={gabung(s.gelembung, s.gelembungBesar)} data-nada={gelembung.besar} /> : null}
      </div>
      <h2 className={gabung(teks.heading1, s.judulKeadaan)}>{judul}</h2>
      <p className={gabung(teks.bodyS, s.isiKeadaan)}>{isi}</p>
      {aksi ? <div className={s.aksiKeadaan}>{aksi}</div> : null}
    </div>
  );
}

export { gabung };
