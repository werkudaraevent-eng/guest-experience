import { sesiHari } from "../../../data/agenda";
import { menit, selesaiEfektif, statusSesi } from "../../../data/keadaan";
import type { KeadaanHari, StatusSesi } from "../../../data/types";
import { UBAHAN_AWAL, type UbahanSesi } from "./data-lokal";

/* Model Rundown live: baris sesi satu hari dari agenda + ubahan panitia, dan hitungan Ubah jam. */

export type Ubahan = UbahanSesi & { mulai?: string; absen?: boolean };

export type Baris = {
  id: string;
  judul: string;
  mulai: string;
  selesai: string;
  tempat: string;
  /** Status dari data/keadaan.ts (jam agenda asli), tidak berubah karena ubah jam. */
  status: StatusSesi;
  batal: boolean;
  absen: boolean;
  diubah?: string;
};

/** Menit sejak tengah malam jadi "08.30". */
export function jam(m: number): string {
  const n = ((m % 1440) + 1440) % 1440;
  return `${String(Math.floor(n / 60)).padStart(2, "0")}.${String(n % 60).padStart(2, "0")}`;
}

/** Isian jam "08.30" atau "8:30" jadi menit; NaN bila bukan jam sah. */
export function bacaJam(isi: string): number {
  const m = /^(\d{1,2})[.:](\d{2})$/.exec(isi.trim());
  if (!m) return Number.NaN;
  const j = Number(m[1]);
  const mn = Number(m[2]);
  return j < 24 && mn < 60 ? j * 60 + mn : Number.NaN;
}

/** Ubahan awal hari 2 (frame 48081), disalin supaya tiap layar mulai dari keadaan yang sama. */
export function ubahanAwal(): Record<string, Ubahan> {
  return Object.fromEntries(Object.entries(UBAHAN_AWAL).map(([k, v]) => [k, { ...v }]));
}

export function barisHari(hari: number, ubahan: Record<string, Ubahan>, keadaan: KeadaanHari): Baris[] {
  return sesiHari(hari).map((sesi) => {
    const u = ubahan[sesi.id] ?? {};
    return {
      id: sesi.id,
      judul: sesi.judul,
      mulai: u.mulai ?? sesi.mulai,
      selesai: u.selesai ?? sesi.selesai ?? jam(selesaiEfektif(sesi)),
      tempat: u.tempat ?? sesi.tempat,
      status: statusSesi(sesi, keadaan),
      batal: Boolean(u.batal),
      absen: u.absen ?? sesi.absen,
      diubah: u.diubah,
    };
  });
}

export type BarisGeser = { baris: Baris; centang: boolean; bentrok: boolean; baru?: { mulai: string; selesai: string } };

export type HasilHitung = {
  sah: boolean;
  berubah: boolean;
  /** Jam selesai lebih awal dari jam mulai: sesi berakhir besok. */
  besok: boolean;
  /** Pergeseran jam selesai dalam menit. */
  geser: number;
  daftar: BarisGeser[];
  adaBentrok: boolean;
};

/**
 * Hitung sesi berikutnya yang ikut bergeser (frame 48317, 48465). Sesi yang tumpang tindih dengan jam baru
 * tercentang bawaan; yang dilepas dan masih tumpang tindih jadi bentrok. Daftar berhenti di sesi pertama
 * yang tetap. Bila ada bentrok, hanya sesi bentrok yang tampil.
 */
export function hitungUbahJam(target: Baris, lanjut: Baris[], mulai: string, selesai: string, centang: Record<string, boolean>): HasilHitung {
  const m0 = menit(target.mulai);
  const s0 = menit(target.selesai);
  const m1 = bacaJam(mulai);
  const s1 = bacaJam(selesai);
  const sah = !Number.isNaN(m1) && !Number.isNaN(s1);
  const berubah = sah && (m1 !== m0 || s1 !== s0);
  const besok = sah && s1 <= m1;
  const geser = sah && !besok ? s1 - s0 : 0;
  const daftar: BarisGeser[] = [];
  if (sah && !besok && geser !== 0) {
    let batas = s1;
    for (const b of lanjut) {
      const bm = menit(b.mulai);
      const bs = menit(b.selesai);
      const cek = centang[b.id] ?? bm < batas;
      if (cek) {
        daftar.push({ baris: b, centang: true, bentrok: false, baru: { mulai: jam(bm + geser), selesai: jam(bs + geser) } });
        batas = bs + geser;
        continue;
      }
      const bentrok = bm < batas;
      daftar.push({ baris: b, centang: false, bentrok });
      if (!bentrok) break;
      batas = Math.max(batas, bs);
    }
  }
  const adaBentrok = daftar.some((d) => d.bentrok);
  return { sah, berubah, besok, geser, daftar: adaBentrok ? daftar.filter((d) => d.bentrok) : daftar, adaBentrok };
}

/** "+30 menit" atau "-15 menit". */
export function teksGeser(geser: number): string {
  return `${geser > 0 ? "+" : "-"}${Math.abs(geser)} menit`;
}
