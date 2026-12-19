import { HARI, SESI, sesiHari } from "./agenda";
import type { HariAcara, KeadaanHari, NomorHari, Peran, Sesi, StatusSesi } from "./types";

/*
 * Pemilih keadaan: semua layar menurunkan "apa yang sedang terjadi" dari dua pilihan demo,
 * peran dan keadaan hari, lewat fungsi di berkas ini. Jangan menghitung status di layar.
 */

export const DAFTAR_PERAN: { id: Peran; label: string }[] = [
  { id: "peserta", label: "Peserta" },
  { id: "panitia", label: "Panitia" },
  { id: "intern", label: "Intern" },
  { id: "bod", label: "BOD" },
  { id: "fotografer", label: "Fotografer" },
  { id: "admin", label: "Admin" },
];

export const DAFTAR_KEADAAN: { id: KeadaanHari; label: string }[] = [
  { id: "h-3", label: "Sebelum acara" },
  { id: "hari-1", label: "Hari 1" },
  { id: "hari-2", label: "Hari 2" },
  { id: "hari-3", label: "Hari 3" },
  { id: "hari-4", label: "Hari 4" },
  { id: "sesudah", label: "Sesudah acara" },
];

/**
 * Hitung mundur Beranda sebelum acara (frame 7672 menulis "21 hari lagi"). Angka desain, tidak dihitung
 * dari tab H-3 di Agenda: keadaan demo "Sebelum acara" mewakili masa persiapan mana pun sebelum 5 Jan.
 */
export const HARI_LAGI_SEBELUM_ACARA = 21;

/** Keadaan bawaan demo: Hari 2 pukul 08.20 (sampel Beranda 613). */
export const KEADAAN_AWAL: { peran: Peran; keadaan: KeadaanHari } = { peran: "peserta", keadaan: "hari-2" };

/** Nomor hari agenda untuk keadaan demo. Sesudah acara memakai Hari 4. */
export function nomorHari(keadaan: KeadaanHari): NomorHari {
  if (keadaan === "h-3") return 0;
  if (keadaan === "sesudah") return 4;
  return Number(keadaan.slice(5)) as NomorHari;
}

export function hariDemo(keadaan: KeadaanHari): HariAcara {
  const n = nomorHari(keadaan);
  return HARI.find((h) => h.nomor === n) ?? HARI[0];
}

/** Jam demo (format "08.20"). Sesudah acara = 23.59 Hari 4, semua sesi selesai. */
export function jamDemo(keadaan: KeadaanHari): string {
  return keadaan === "sesudah" ? "23.59" : hariDemo(keadaan).jamSekarang;
}

/** "08.20" jadi menit sejak tengah malam. Nilai bukan jam (mis. "2 Jan") jadi NaN. */
export function menit(jam: string): number {
  const m = /^(\d{2})\.(\d{2})$/.exec(jam);
  return m ? Number(m[1]) * 60 + Number(m[2]) : Number.NaN;
}

/** Jam selesai sesi: `selesai` bila ada, kalau tidak jam mulai sesi berikutnya di hari itu, kalau tidak +60 menit. */
export function selesaiEfektif(sesi: Sesi): number {
  if (sesi.selesai) return menit(sesi.selesai);
  const mulai = menit(sesi.mulai);
  const lanjut = sesiHari(sesi.hari).map((x) => menit(x.mulai)).filter((m) => m > mulai).sort((a, b) => a - b)[0];
  return lanjut ?? mulai + 60;
}

/**
 * Status sesi pada jam tertentu di harinya sendiri:
 * selesai bila jam selesai <= sekarang; berlangsung bila mulai <= sekarang < selesai;
 * berikutnya = sesi pertama yang mulai sesudah sekarang; sisanya mendatang.
 * Hari lain: hari yang sudah lewat semua selesai, hari yang belum datang semua mendatang.
 */
export function statusSesi(sesi: Sesi, keadaan: KeadaanHari): StatusSesi {
  const hariIni = nomorHari(keadaan);
  if (keadaan === "sesudah") return "selesai";
  if (sesi.hari < hariIni) return "selesai";
  if (sesi.hari > hariIni) return "mendatang";
  const sekarang = menit(jamDemo(keadaan));
  const mulai = menit(sesi.mulai);
  if (Number.isNaN(mulai)) return "berlangsung"; // tab H-3: persiapan sedang berjalan
  if (selesaiEfektif(sesi) <= sekarang) return "selesai";
  if (mulai <= sekarang) return "berlangsung";
  const berikut = sesiBerikutnya(keadaan);
  return berikut?.id === sesi.id ? "berikutnya" : "mendatang";
}

/** Sesi yang sedang berlangsung. Bila ada dua (mis. kereta dan Guess the Spot), yang mulai paling akhir. */
export function sesiSekarang(keadaan: KeadaanHari): Sesi | undefined {
  if (keadaan === "sesudah") return undefined;
  const hari = nomorHari(keadaan);
  const sekarang = menit(jamDemo(keadaan));
  const jalan = sesiHari(hari).filter((x) => {
    const m = menit(x.mulai);
    return !Number.isNaN(m) && m <= sekarang && selesaiEfektif(x) > sekarang;
  });
  return jalan.at(-1);
}

export function sesiBerikutnya(keadaan: KeadaanHari): Sesi | undefined {
  if (keadaan === "sesudah") return undefined;
  const sekarang = menit(jamDemo(keadaan));
  return sesiHari(nomorHari(keadaan)).find((x) => menit(x.mulai) > sekarang);
}

/** Sesi terakhir yang sudah selesai hari ini. */
export function sesiSebelumnya(keadaan: KeadaanHari): Sesi | undefined {
  const sekarang = menit(jamDemo(keadaan));
  return sesiHari(nomorHari(keadaan)).filter((x) => selesaiEfektif(x) <= sekarang).at(-1);
}

/**
 * Tiga kartu carousel Beranda: sebelumnya, sekarang, akan datang.
 * Kartu "akan datang" memilih game berikutnya hari itu bila ada (desain 613: Night Bingo 19.30),
 * kalau tidak sesi berikutnya.
 */
export function sorotanBeranda(keadaan: KeadaanHari): { sebelum?: Sesi; sekarang?: Sesi; nanti?: Sesi } {
  const sekarang = menit(jamDemo(keadaan));
  const sisa = sesiHari(nomorHari(keadaan)).filter((x) => menit(x.mulai) > sekarang);
  return {
    sebelum: sesiSebelumnya(keadaan),
    sekarang: sesiSekarang(keadaan),
    nanti: sisa.find((x) => x.jenis === "Game") ?? sisa[0],
  };
}

/** Kemajuan sesi 0 sampai 1 pada jam demo. */
export function progresSesi(sesi: Sesi, keadaan: KeadaanHari): number {
  const mulai = menit(sesi.mulai);
  const akhir = selesaiEfektif(sesi);
  const sekarang = menit(jamDemo(keadaan));
  if (Number.isNaN(mulai) || akhir <= mulai) return 0;
  return Math.max(0, Math.min(1, (sekarang - mulai) / (akhir - mulai)));
}

/** "08.00 sampai 12.00" atau "07.00" bila tanpa jam selesai. */
export function rentangJam(sesi: Sesi): string {
  return sesi.selesai ? `${sesi.mulai} sampai ${sesi.selesai}` : sesi.mulai;
}

/** Sapaan menurut jam demo: pagi sampai 10.59, siang sampai 14.59, sore sampai 17.59, malam sesudahnya. */
export function sapaan(keadaan: KeadaanHari): "SELAMAT PAGI" | "SELAMAT SIANG" | "SELAMAT SORE" | "SELAMAT MALAM" {
  const m = menit(jamDemo(keadaan));
  if (Number.isNaN(m) || m < 11 * 60) return "SELAMAT PAGI";
  if (m < 15 * 60) return "SELAMAT SIANG";
  if (m < 18 * 60) return "SELAMAT SORE";
  return "SELAMAT MALAM";
}

/** "Hari 2/4  ·  Kota Batu". Tab H-3 dan sesudah acara memakai teks sendiri. */
export function labelHari(keadaan: KeadaanHari): string {
  if (keadaan === "h-3") return "H-3  ·  Kota Batu";
  if (keadaan === "sesudah") return "Sampai jumpa  ·  Kota Batu";
  return `Hari ${nomorHari(keadaan)}/4  ·  Kota Batu`;
}

/** Peran yang memakai shell ponsel. Admin memakai shell desktop. */
export function pakaiShellPonsel(peran: Peran): boolean {
  return peran !== "admin";
}

/** Jumlah semua sesi, untuk tes. */
export const JUMLAH_SESI = SESI.length;
