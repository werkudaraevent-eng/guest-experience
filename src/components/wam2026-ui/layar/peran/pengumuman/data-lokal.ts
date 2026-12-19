import { KELOMPOK, PANITIA, PESERTA, anggotaKelompok, cariOrang } from "../../../data/orang";
import type { IdKelompok, Orang } from "../../../data/types";

/*
 * Data lokal layar Pengumuman (halaman 29). Angka departemen persis desain 55081 (Finance 8, IT 13,
 * Pemasaran 10, Operasional 12, Sales 9, Kreatif 8 = 60). Pembagian "hanya di lonceng" (8 orang, tanpa
 * notifikasi HP) dipilih supaya angka desain cocok: Semua 52 + 8, Finance dan IT 19 + 2,
 * Kayutangan dan Tugu 19 + 1, Rani Bagas Laras 3 + 0. Nama hanya dari data/orang.ts.
 */

export type ModePenerima = "semua" | "departemen" | "kelompok" | "panitia" | "orang";

export const PILIHAN_PENERIMA: { mode: ModePenerima; label: string }[] = [
  { mode: "semua", label: "Semua" },
  { mode: "departemen", label: "Departemen tertentu" },
  { mode: "kelompok", label: "Kelompok tertentu" },
  { mode: "panitia", label: "Panitia saja" },
  { mode: "orang", label: "Pilih orang" },
];

/** Delapan orang yang hanya menerima di lonceng (tanpa perangkat dengan notifikasi HP). */
export const HANYA_LONCENG: string[] = ["salsa", "andi", "siska", "ayu", "wulan", "bima", "hendra", "irfan"];

export type DepartemenDesain = { id: string; nama: string; orang: number; lonceng: string[] };

export const DEPARTEMEN_DESAIN: DepartemenDesain[] = [
  { id: "finance", nama: "Finance", orang: 8, lonceng: ["salsa"] },
  { id: "it", nama: "IT", orang: 13, lonceng: ["andi"] },
  { id: "pemasaran", nama: "Pemasaran", orang: 10, lonceng: ["ayu", "wulan"] },
  { id: "operasional", nama: "Operasional", orang: 12, lonceng: ["bima", "hendra"] },
  { id: "sales", nama: "Sales", orang: 9, lonceng: ["irfan"] },
  { id: "kreatif", nama: "Kreatif", orang: 8, lonceng: ["siska"] },
];

/** Urutan kelompok di sheet Pilih kelompok (55221). */
export const URUTAN_KELOMPOK: IdKelompok[] = ["kayutangan", "tugu", "paralayang", "jodipan", "coban-rondo", "cangar"];

/** Urutan orang di sheet Pilih penerima (50374): lima orang desain dulu, sisanya peserta lain. */
const DEPAN = ["rani", "bagas", "laras", "dimas", "putri"];
export const ORANG_PILIHAN: Orang[] = [...DEPAN.map(cariOrang), ...PESERTA.filter((o) => !DEPAN.includes(o.id))];

export const PILIHAN_SAMPAI = [
  { nilai: "rab-6", label: "Rab, 6 Jan", petunjuk: "Hari ini" },
  { nilai: "kam-7", label: "Kam, 7 Jan", petunjuk: "Besok" },
  { nilai: "jum-8", label: "Jum, 8 Jan", petunjuk: "Lusa" },
];

export type Pilihan = { mode: ModePenerima; departemen: string[]; kelompok: IdKelompok[]; orang: string[] };

export type Jangkauan = { orang: number; notifikasi: number; lonceng: number; tanpaPerangkat: string[] };

const lonceng = (ids: string[]) => ids.filter((id) => HANYA_LONCENG.includes(id));

/** Hitung jangkauan pengumuman dari pilihan penerima. */
export function hitungJangkauan(p: Pilihan): Jangkauan {
  let orang = 0;
  let tanpa: string[] = [];
  if (p.mode === "semua") {
    orang = PESERTA.length;
    tanpa = [...HANYA_LONCENG];
  } else if (p.mode === "departemen") {
    const dipilih = DEPARTEMEN_DESAIN.filter((d) => p.departemen.includes(d.id));
    orang = dipilih.reduce((n, d) => n + d.orang, 0);
    tanpa = dipilih.flatMap((d) => d.lonceng);
  } else if (p.mode === "kelompok") {
    const ids = p.kelompok.flatMap((k) => anggotaKelompok(k).map((o) => o.id));
    orang = ids.length;
    tanpa = lonceng(ids);
  } else if (p.mode === "panitia") {
    const ids = PANITIA.map((o) => o.id);
    orang = ids.length;
    tanpa = lonceng(ids);
  } else {
    orang = p.orang.length;
    tanpa = lonceng(p.orang);
  }
  return { orang, notifikasi: orang - tanpa.length, lonceng: tanpa.length, tanpaPerangkat: tanpa };
}

/** Keterangan di bawah pilihan yang aktif (50279, 54981, 50374). */
export function keteranganPilihan(p: Pilihan, j: Jangkauan): string | null {
  if (p.mode === "semua") return `${PESERTA.length} orang`;
  if (p.mode === "panitia") return `${j.orang} orang`;
  if (p.mode === "orang") return `${p.orang.length} dipilih`;
  if (p.mode === "departemen") {
    const nama = DEPARTEMEN_DESAIN.filter((d) => p.departemen.includes(d.id)).map((d) => d.nama).join(", ");
    return `${nama}  ·  ${j.orang} orang`;
  }
  const nama = URUTAN_KELOMPOK.filter((k) => p.kelompok.includes(k)).map((k) => KELOMPOK.find((x) => x.id === k)?.nama).join(", ");
  return `${nama}  ·  ${j.orang} orang`;
}

/** Kalimat jangkauan. Desain 54981 memakai jarak ganda di sekitar titik tengah untuk mode kelompok. */
export function kalimatJangkauan(p: Pilihan, j: Jangkauan): string {
  const t = p.mode === "kelompok" ? "  ·  " : " · ";
  return `Menjangkau ${j.orang} orang${t}${j.notifikasi} dengan notifikasi HP aktif${t}${j.lonceng} hanya di lonceng`;
}
