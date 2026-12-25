"use client";

import Link from "next/link";
import { useState } from "react";
import { Camera, Check, ChevronRight, Circle, CircleHelp, Hourglass, Lock, RotateCcw } from "lucide-react";
import { ScreenContent, ShellActions } from "@/components/main-wam/shell";
import { Button, List, ListRow, ProgressBar, Segmented, Sheet, SrOnly } from "@/components/main-wam/ui";
import type { PointRules } from "@/lib/main-wam/poin";
import { SAMPLE_MISSIONS_KELOMPOK, SAMPLE_MISSIONS_MANDIRI } from "@/lib/main-wam/sample-v2";
import css from "./misi-rapi.module.css";

const ALAMAT = "/dev-preview/wam2026/misi-rapi";

type Tab = "kelompok" | "mandiri";
type Status = "todo" | "rejected" | "locked" | "pending" | "done";
type Misi = { id: string; title: string; description: string; points: number; status: Status; note?: string };

const MISI: Record<Tab, readonly Misi[]> = { kelompok: SAMPLE_MISSIONS_KELOMPOK, mandiri: SAMPLE_MISSIONS_MANDIRI };
const jumlah = (list: readonly { points: number }[]) => list.reduce((sum, item) => sum + item.points, 0);
const selesai = (tab: Tab) => MISI[tab].filter(misi => misi.status === "done");

/* Angka contoh, dihitung supaya ketiga layar saling cocok. */
const ANGGOTA = 10;
const TIM_KELOMPOK = jumlah(selesai("kelompok"));
const TIM_MANDIRI = 410;
const BAGIAN = Math.round(TIM_KELOMPOK / ANGGOTA);
const RIWAYAT = [
  { label: "Bonus rasa syukur", at: "Rab, 6 Jan · 15.24", points: 35 },
  { label: "Posting Momen", at: "Rab, 6 Jan · 15.22", points: 20 },
  { label: "Kopi hangat Batu", at: "Rab, 6 Jan · 09.40", points: 60 },
  { label: "Pose plank 30 detik", at: "Rab, 6 Jan · 08.15", points: 50 },
  { label: "Tugu apel", at: "Sel, 5 Jan · 16.30", points: 60 },
  { label: "Posting Momen", at: "Sel, 5 Jan · 13.05", points: 20 },
  { label: "Jejak karbon", at: "Sel, 5 Jan · 09.05", points: 30 },
];
const POIN_MANDIRI = jumlah(selesai("mandiri"));
const POINKU = jumlah(RIWAYAT) + BAGIAN;
const POIN_TIM = TIM_KELOMPOK + TIM_MANDIRI;

/** Misi: satu angka, satu daftar. Syarat lengkap ada di lembar misi; aturan ada di Panduan; angka ada di Rincian poin. */
export function MisiRapi({ awal, denganKeterangan }: { awal: Tab; denganKeterangan: boolean }) {
  const [tab, setTab] = useState<Tab>(awal);
  const [buka, setBuka] = useState<Misi | null>(null);
  const misi = MISI[tab];
  const done = selesai(tab);
  // Yang ditolak dulu karena butuh tindakan, lalu poin tertinggi, lalu yang belum dibuka.
  const urutan: Record<Status, number> = { rejected: 0, todo: 1, locked: 2, pending: 3, done: 4 };
  const urut = [...misi].sort((a, b) => urutan[a.status] - urutan[b.status] || b.points - a.points);
  const kelompok = [
    { id: "belum", judul: "Belum dikerjakan", isi: urut.filter(item => urutan[item.status] < 3) },
    { id: "menunggu", judul: "Sedang diperiksa", isi: urut.filter(item => item.status === "pending") },
    { id: "selesai", judul: "Selesai", isi: done },
  ];

  return <ScreenContent className={css.page}>
    <ShellActions><Button size="m" variant="secondary" icon={<CircleHelp />} href={`${ALAMAT}?layar=panduan`}>Panduan</Button></ShellActions>
    <Segmented<Tab> label="Jenis misi" value={tab} onChange={setTab} options={[{ value: "kelompok", label: "Kelompok" }, { value: "mandiri", label: "Mandiri" }]} />

    <Link href={`${ALAMAT}?layar=rincian`} className={css.poin}>
      <span className={css.poinAtas}><span>{tab === "kelompok" ? "Poin tim OPUS" : "Poinmu"}</span><span className={css.tautan}>Rincian<ChevronRight aria-hidden /></span></span>
      <b className={css.angka}>{tab === "kelompok" ? POIN_TIM : POINKU}</b>
      <ProgressBar thin value={done.length} max={misi.length} label="Misi selesai" valueText={`${done.length} dari ${misi.length}`} />
    </Link>

    {kelompok.map(({ id, judul, isi }) => isi.length > 0 && <section key={id} aria-labelledby={`rapi-${id}`} className={css.seksi}>
      <h2 id={`rapi-${id}`} className={css.judulSeksi}>{judul}<span>{isi.length}</span></h2>
      <ul className={css.daftar}>
        {isi.map(item => <li key={item.id}><Baris misi={item} keterangan={denganKeterangan} onBuka={() => setBuka(item)} /></li>)}
      </ul>
    </section>)}

    <List inset={16} label="Lainnya">
      <ListRow title="Cocok dari fotomu" sub="Foto Momen yang memenuhi syarat misi" value="3" onClick={() => undefined} />
      <ListRow title="Kamu ditandai" value="1" onClick={() => undefined} />
    </List>

    <Sheet open={buka !== null} onClose={() => setBuka(null)} title={buka?.title ?? ""} subtitle={buka ? `+${buka.points} poin` : undefined}
      footer={buka && (buka.status === "todo" || buka.status === "rejected") ? <Button block icon={<Camera />}>{buka.status === "rejected" ? "Kirim ulang" : "Kerjakan misi"}</Button> : undefined}>
      <p className={css.teks}>{buka?.description}</p>
    </Sheet>
  </ScreenContent>;
}

const TANDA: Record<Status, { ikon: typeof Check; kata: string }> = {
  todo: { ikon: Circle, kata: "Belum dikerjakan" },
  rejected: { ikon: RotateCcw, kata: "Ditolak" },
  locked: { ikon: Lock, kata: "Belum dibuka" },
  pending: { ikon: Hourglass, kata: "Sedang diperiksa" },
  done: { ikon: Check, kata: "Selesai" },
};

function Baris({ misi, keterangan, onBuka }: { misi: Misi; keterangan: boolean; onBuka: () => void }) {
  const { ikon: Ikon, kata } = TANDA[misi.status];
  const sub = misi.status === "rejected" ? "Ditolak, kirim ulang" : misi.status === "locked" ? "Belum dibuka" : misi.status === "todo" && keterangan ? misi.description : null;
  return <button type="button" className={css.baris} data-status={misi.status} onClick={onBuka}>
    <span className={css.tanda}><Ikon aria-hidden /><SrOnly>{kata}. </SrOnly></span>
    <span className={css.isi}><b>{misi.title}</b>{sub && <small>{sub}</small>}</span>
    <span className={css.nilai}>+{misi.points}</span>
  </button>;
}

const LANGKAH = [
  { judul: "Pilih misi", isi: "Misi kelompok cukup dikirim satu orang untuk satu tim. Misi mandiri kamu kerjakan sendiri." },
  { judul: "Ambil foto dari aplikasi", isi: "Foto dari galeri tidak bisa dipakai. Beberapa misi butuh lokasi menyala; syaratnya tertulis di misinya." },
  { judul: "Tandai teman, lalu kirim", isi: "Hanya bila misinya meminta." },
  { judul: "Tunggu diperiksa", isi: "Poin masuk setelah disetujui. Kalau ditolak, kirim ulang selama batas kirim masih ada." },
];

/** Panduan misi: cara mengerjakan dan cara poin dihitung dalam satu halaman, tanpa angka pribadi. */
export function PanduanRapi({ rules }: { rules: PointRules }) {
  const syukur = `+${rules.gratitudeMin} sampai +${rules.gratitudeMax}`;
  const sumber = [
    { nama: "Misi kelompok", aku: "Dibagi rata", tim: "Utuh" },
    { nama: "Misi mandiri", aku: "Utuh", tim: "Utuh" },
    { nama: "Posting Momen", catatan: `Jeda ${rules.momenCooldownMin} menit`, aku: `+${rules.momenPoints}`, tim: `+${rules.momenPoints}` },
    { nama: "Status rasa syukur", aku: syukur, tim: syukur },
    { nama: "Jejak karbon", catatan: "Sekali", aku: `+${rules.karbonPoints}`, tim: `+${rules.karbonPoints}` },
    { nama: "Game", aku: "Tidak ada", tim: "Utuh" },
  ];
  return <ScreenContent className={css.page}>
    <section className={css.seksi} aria-labelledby="panduan-cara">
      <h2 id="panduan-cara" className={css.judulPanduan}>Cara mengerjakan</h2>
      <ol className={css.langkah}>
        {LANGKAH.map(langkah => <li key={langkah.judul}><b>{langkah.judul}</b><span>{langkah.isi}</span></li>)}
      </ol>
    </section>
    <section className={css.seksi} aria-labelledby="panduan-poin">
      <h2 id="panduan-poin" className={css.judulPanduan}>Cara poin dihitung</h2>
      <p className={css.teks}>Hampir semua yang kamu kerjakan menambah poinmu dan poin tim.</p>
      <table className={css.tabel}>
        <thead><tr><th scope="col">Dari</th><th scope="col">Poinmu</th><th scope="col">Poin tim</th></tr></thead>
        <tbody>{sumber.map(baris => <tr key={baris.nama}>
          <th scope="row">{baris.nama}{baris.catatan && <small>{baris.catatan}</small>}</th><td>{baris.aku}</td><td>{baris.tim}</td>
        </tr>)}</tbody>
      </table>
      <p className={css.contoh}><b>Contoh.</b> Tim 10 orang menyelesaikan misi kelompok 100 poin. Tim dapat 100, kamu dapat 10.</p>
    </section>
  </ScreenContent>;
}

/** Rincian poin: angkanya saja, poinku lalu poin tim, kemudian riwayatnya. */
export function RincianRapi() {
  const poinku = [
    { label: "Misi mandiri", points: POIN_MANDIRI },
    { label: "Bagian misi kelompok", points: BAGIAN },
    { label: "Momen dan rasa syukur", points: 75 },
    { label: "Jejak karbon", points: 30 },
  ];
  const tim = [
    { label: "Misi kelompok", points: TIM_KELOMPOK },
    { label: "Misi mandiri semua anggota", points: TIM_MANDIRI },
  ];
  return <ScreenContent className={css.page}>
    <Rincian judul="Poinmu" total={POINKU} baris={poinku} />
    <Rincian judul="Poin tim OPUS dari Misi" total={POIN_TIM} baris={tim} />
    <section className={css.seksi} aria-labelledby="rincian-riwayat">
      <h2 id="rincian-riwayat" className={css.judulSeksi}>Riwayat poinmu</h2>
      <List inset={16} label="Riwayat poinmu">
        {RIWAYAT.map(row => <ListRow key={row.label + row.at} title={row.label} sub={row.at} value={`+${row.points}`} />)}
      </List>
    </section>
  </ScreenContent>;
}

function Rincian({ judul, total, baris }: { judul: string; total: number; baris: { label: string; points: number }[] }) {
  return <section className={css.rincian} aria-label={judul}>
    <h2 className={css.rincianJudul}>{judul}</h2>
    <p className={css.angka}>{total}</p>
    <dl>{baris.map(row => <div key={row.label}><dt>{row.label}</dt><dd>{row.points}</dd></div>)}</dl>
  </section>;
}
