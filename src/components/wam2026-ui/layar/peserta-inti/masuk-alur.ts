import { RANI_ID } from "../../data/rani";
import { cariOrang } from "../../data/orang";
import { RUTE } from "../rute";

/*
 * Alur masuk (halaman desain 05 Onboarding dan masuk). Tidak ada autentikasi nyata: tidak ada yang dikirim
 * atau disimpan, validasi hanya di klien terhadap akun demo Rani.
 */

export const RUTE_MASUK = {
  masuk: RUTE.masuk,
  passwordAwal: `${RUTE.masuk}/password-awal`,
  memuat: `${RUTE.masuk}/memuat`,
  offline: `${RUTE.masuk}/offline`,
  terkunci: `${RUTE.masuk}/terkunci`,
  galat: `${RUTE.masuk}/galat`,
  lupa: `${RUTE.masuk}/lupa-password`,
  lupaTerkirim: `${RUTE.masuk}/lupa-password/terkirim`,
  lupaHubungiAdmin: `${RUTE.masuk}/lupa-password/hubungi-admin`,
  passwordBaru: `${RUTE.masuk}/password-baru`,
  mulaiNotifikasi: `${RUTE.masuk}/mulai/notifikasi`,
  mulaiIphone: `${RUTE.masuk}/mulai/iphone`,
  mulaiAndroid: `${RUTE.masuk}/mulai/android`,
  mulaiIphoneBelum: `${RUTE.masuk}/mulai/iphone-belum-dipasang`,
  mulaiDitolak: `${RUTE.masuk}/mulai/izin-ditolak`,
  mulaiChromeIphone: `${RUTE.masuk}/mulai/iphone-chrome`,
  mulaiSamsung: `${RUTE.masuk}/mulai/samsung-internet`,
  mulaiChromeLaptop: `${RUTE.masuk}/mulai/laptop-chrome`,
  mulaiEdge: `${RUTE.masuk}/mulai/laptop-edge`,
  mulaiSafariMac: `${RUTE.masuk}/mulai/laptop-safari`,
  mulaiKamera: `${RUTE.masuk}/mulai/kamera`,
} as const;

/** Isian contoh di desain (87401, 6640, 87449). */
export const EMAIL_CONTOH = "rani@werkudara.com";
/** Isian password tiruan 10 karakter, tampil sebagai titik di input password. Bukan password asli. */
export const PASSWORD_TIRUAN = "wam-demo-1";

export const PANGGILAN_RANI = cariOrang(RANI_ID).panggilan;

/** Waktu tiruan memuat sebelum lanjut (ms). */
export const JEDA_MEMUAT = 1200;

/** Email kantor atau nama panggilan yang bentuknya sah. "rani@werkudara" tidak sah (87492). */
export function identitasSah(nilai: string): boolean {
  const v = nilai.trim();
  if (v.includes("@")) return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
  return /^[\p{L}][\p{L} .'-]{1,39}$/u.test(v);
}

/** Akun demo yang bisa masuk: email Rani atau nama panggilannya. Password apa pun diterima. */
export function akunDemo(nilai: string): boolean {
  const v = nilai.trim().toLowerCase();
  return v === EMAIL_CONTOH || v === PANGGILAN_RANI.toLowerCase();
}

/** Sesudah masuk: iPhone perlu memasang WAM ke layar utama dulu, perangkat lain langsung izin notifikasi. */
export function ruteMulai(): string {
  const ua = typeof navigator === "undefined" ? "" : navigator.userAgent;
  return /iPhone|iPad|iPod/.test(ua) ? RUTE_MASUK.mulaiIphone : RUTE_MASUK.mulaiNotifikasi;
}

export function sedangLuring(): boolean {
  return typeof navigator !== "undefined" && navigator.onLine === false;
}
