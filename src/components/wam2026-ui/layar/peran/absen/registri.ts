import type { EntriLayar } from "../../tipe";
import { RP } from "../bersama/rute-peran";
import {
  AbsenSesiBatalkan, AbsenSesiDicatat, AbsenSesiHadir, AbsenSesiKosong, AbsenSesiMemuat, AbsenSesiOffline,
  AbsenSesiPilihSesi, AbsenSesiSemuaHadir, AbsenSesiUtama,
} from "./AbsenSesi";
import {
  AbsenTabletBanyakWajah, AbsenTabletBelumDibuka, AbsenTabletBelumYakin, AbsenTabletBrowser, AbsenTabletCatatManual,
  AbsenTabletDitutup, AbsenTabletIzinDitolak, AbsenTabletKameraDipakai, AbsenTabletKameraTidakAda, AbsenTabletMulai,
  AbsenTabletOffline, AbsenTabletPilihSesi, AbsenTabletPindai, AbsenTabletRingkasan, AbsenTabletTidakAdaWajah,
  AbsenTabletTidakDikenali, AbsenTabletTutupAbsen,
} from "./AbsenTablet";
import { AturAbsen } from "./AturAbsen";

const P = ["panitia"] as EntriLayar["peran"];
const HP = (pola: string, judul: string, komponen: EntriLayar["komponen"], frame: string): EntriLayar =>
  ({ pola, judul: `Panitia · ${judul}`, peran: P, tab: "saya", komponen, frame, keadaan: "hari-2" });
const TAB = (pola: string, judul: string, komponen: EntriLayar["komponen"], frame: string): EntriLayar =>
  ({ pola, judul: `Panitia · Absen tablet, ${judul}`, peran: P, tab: null, komponen, frame, keadaan: "hari-2" });

/** Registri sub-area absen. Diisi agen sub-area ini saja. */
export const LAYAR_ABSEN: EntriLayar[] = [
  // Halaman 29, HP panitia (tab bar Saya menyala seperti desain)
  HP(RP.absen, "Absen sesi, belum hadir", AbsenSesiUtama, "49383"),
  HP(`${RP.absen}/hadir`, "Absen sesi, hadir", AbsenSesiHadir, "49492"),
  HP(`${RP.absen}/pilih-sesi`, "Absen sesi, pilih sesi", AbsenSesiPilihSesi, "49593"),
  HP(`${RP.absen}/dicatat`, "Absen sesi, dicatat hadir dengan Urungkan", AbsenSesiDicatat, "49706"),
  HP(`${RP.absen}/batalkan`, "Absen sesi, batalkan hadir", AbsenSesiBatalkan, "49811"),
  HP(`${RP.absen}/semua-hadir`, "Absen sesi, semua sudah hadir", AbsenSesiSemuaHadir, "49897"),
  HP(`${RP.absen}/belum-ada-sesi`, "Absen sesi, belum ada sesi", AbsenSesiKosong, "49957"),
  HP(`${RP.absen}/memuat`, "Absen sesi, memuat", AbsenSesiMemuat, "49996"),
  HP(`${RP.absen}/offline`, "Absen sesi, offline", AbsenSesiOffline, "50078"),
  HP(RP.aturAbsen, "Atur absen per sesi", AturAbsen, "124145"),
  // Halaman 28, tablet 1180 x 820
  TAB(RP.absenTablet, "mulai", AbsenTabletMulai, "42590"),
  TAB(`${RP.absenTablet}/pilih-sesi`, "pilih sesi", AbsenTabletPilihSesi, "42645"),
  TAB(`${RP.absenTablet}/pindai`, "pindai tiga wajah", AbsenTabletPindai, "42752"),
  TAB(`${RP.absenTablet}/banyak-wajah`, "banyak wajah sekaligus", AbsenTabletBanyakWajah, "42834"),
  TAB(`${RP.absenTablet}/tidak-dikenali`, "wajah tidak dikenali", AbsenTabletTidakDikenali, "42930"),
  TAB(`${RP.absenTablet}/belum-yakin`, "belum yakin", AbsenTabletBelumYakin, "43002"),
  TAB(`${RP.absenTablet}/tidak-ada-wajah`, "tidak ada wajah", AbsenTabletTidakAdaWajah, "43074"),
  TAB(`${RP.absenTablet}/belum-dibuka`, "absen belum dibuka", AbsenTabletBelumDibuka, "43139"),
  TAB(`${RP.absenTablet}/ditutup`, "absen sudah ditutup", AbsenTabletDitutup, "43187"),
  TAB(`${RP.absenTablet}/izin-ditolak`, "izin kamera ditolak", AbsenTabletIzinDitolak, "43259"),
  TAB(`${RP.absenTablet}/browser`, "browser tidak bisa membuka kamera", AbsenTabletBrowser, "47609"),
  TAB(`${RP.absenTablet}/kamera-dipakai`, "kamera sedang dipakai", AbsenTabletKameraDipakai, "47537"),
  TAB(`${RP.absenTablet}/kamera-tidak-ada`, "kamera tidak ditemukan", AbsenTabletKameraTidakAda, "47465"),
  TAB(`${RP.absenTablet}/offline`, "offline, wajah antre", AbsenTabletOffline, "43331"),
  TAB(`${RP.absenTablet}/catat-manual`, "catat manual", AbsenTabletCatatManual, "43417"),
  TAB(`${RP.absenTablet}/tutup-absen`, "tutup absen", AbsenTabletTutupAbsen, "43557"),
  TAB(`${RP.absenTablet}/ringkasan`, "ringkasan sesi", AbsenTabletRingkasan, "43652"),
];
