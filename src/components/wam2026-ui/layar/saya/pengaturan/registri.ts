import type { Peran } from "../../../data/types";
import type { EntriLayar } from "../../tipe";
import { RUTE } from "../../rute";
import { varian, type AwalPengaturan } from "./Pengaturan";

/** Registri bagian pengaturan area saya. Entri berpola literal (keadaan) diletakkan sebelum entri berparam. */

const PERAN: Peran[] = ["peserta", "panitia", "intern", "bod", "fotografer"];
const P = RUTE.pengaturan;

const entri = (sub: string, judul: string, frame: string, awal: AwalPengaturan): EntriLayar => ({
  pola: sub ? `${P}/${sub}` : P,
  judul: sub ? `Pengaturan · ${judul}` : "Pengaturan",
  peran: PERAN,
  tab: "saya",
  komponen: varian(awal),
  frame,
});

export const LAYAR_PENGATURAN: EntriLayar[] = [
  entri("", "Utama", "37133", {}),
  entri("memuat", "Memuat", "37294", { keadaan: "memuat" }),
  entri("offline", "Offline", "37360", { keadaan: "offline" }),
  entri("password-tersimpan", "Password tersimpan (toast)", "37525", { toastPassword: true }),
  entri("notifikasi-belum-aktif", "Sheet Notifikasi · belum aktif", "37690", { sheet: { jenis: "notifikasi", keadaan: "belum-aktif" } }),
  entri("notifikasi-aktif", "Sheet Notifikasi · aktif, tes", "37848", { sheet: { jenis: "notifikasi", keadaan: "aktif" } }),
  entri("notifikasi-tes-terkirim", "Sheet Notifikasi · tes terkirim", "38012", { sheet: { jenis: "notifikasi", keadaan: "terkirim" } }),
  entri("notifikasi-tes-gagal", "Sheet Notifikasi · tes gagal", "38180", { sheet: { jenis: "notifikasi", keadaan: "gagal" } }),
  entri("notifikasi-tes-ditutup", "Sheet Notifikasi · tes dengan aplikasi ditutup", "38348", { sheet: { jenis: "notifikasi", keadaan: "hitung" } }),
  entri("notifikasi-sudah-muncul", "Sheet Notifikasi · sudah muncul?", "38513", { sheet: { jenis: "notifikasi", keadaan: "muncul" } }),
  entri("notifikasi-iphone-belum-dipasang", "Sheet Notifikasi · iPhone belum dipasang", "38859", { sheet: { jenis: "notifikasi", keadaan: "belum-dipasang" } }),
  entri("notifikasi-ios-lama", "Sheet Notifikasi · iOS lama", "39021", { sheet: { jenis: "notifikasi", keadaan: "ios-lama" } }),
  entri("notifikasi-izin-ditolak", "Sheet Notifikasi · izin ditolak", "41726", { sheet: { jenis: "notifikasi", keadaan: "ditolak" } }),
  entri("ganti-password", "Sheet Ganti password · kosong", "39575", { sheet: { jenis: "password" } }),
  entri("ganti-password-galat", "Sheet Ganti password · galat", "39751", { sheet: { jenis: "password", galat: true } }),
  entri("pasang-iphone", "Sheet Pasang ke layar utama · iPhone", "41358", { sheet: { jenis: "pasang", perangkat: "iphone" } }),
  entri("pasang-android", "Sheet Pasang ke layar utama · Android", "41545", { sheet: { jenis: "pasang", perangkat: "android" } }),
];
