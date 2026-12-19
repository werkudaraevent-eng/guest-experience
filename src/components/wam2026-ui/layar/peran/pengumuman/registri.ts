import type { EntriLayar } from "../../tipe";
import { RP } from "../bersama/rute-peran";
import {
  PengumumanDaftar, PengumumanDepartemen, PengumumanDetail, PengumumanGalat, PengumumanHapus, PengumumanKelompok,
  PengumumanKonfirmasi, PengumumanKosong, PengumumanMemuat, PengumumanOffline, PengumumanPilihDepartemen,
  PengumumanPilihKelompok, PengumumanPilihOrang, PengumumanTerkirimHasil,
} from "./Pengumuman";

const dasar = { tab: "saya", keadaan: "hari-2" } as const;
const u = RP.pengumuman;
const t = RP.pengumumanTerkirim;

/** Registri sub-area pengumuman (halaman 29, Alat panitia). Diisi agen sub-area ini saja. */
export const LAYAR_PENGUMUMAN: EntriLayar[] = [
  { ...dasar, peran: ["panitia"], pola: u, judul: "Panitia · Pengumuman, formulir kosong", komponen: PengumumanKosong, frame: "50193" },
  { ...dasar, peran: ["panitia"], pola: `${u}/departemen`, judul: "Panitia · Pengumuman, Departemen tertentu", komponen: PengumumanDepartemen, frame: "50279" },
  { ...dasar, peran: ["panitia"], pola: `${u}/kelompok`, judul: "Panitia · Pengumuman, Kelompok tertentu, pratinjau notifikasi", komponen: PengumumanKelompok, frame: "54981" },
  { ...dasar, peran: ["panitia"], pola: `${u}/pilih-penerima`, judul: "Panitia · Pengumuman, Pilih penerima (sheet)", komponen: PengumumanPilihOrang, frame: "50374" },
  { ...dasar, peran: ["panitia"], pola: `${u}/pilih-kelompok`, judul: "Panitia · Pengumuman, Pilih kelompok (sheet)", komponen: PengumumanPilihKelompok, frame: "55221" },
  { ...dasar, peran: ["panitia"], pola: `${u}/pilih-departemen`, judul: "Panitia · Pengumuman, Pilih departemen (sheet)", komponen: PengumumanPilihDepartemen, frame: "55081" },
  { ...dasar, peran: ["panitia"], pola: `${u}/konfirmasi`, judul: "Panitia · Pengumuman, konfirmasi kirim", komponen: PengumumanKonfirmasi, frame: "50509" },
  { ...dasar, peran: ["panitia"], pola: `${u}/hasil`, judul: "Panitia · Pengumuman terkirim, hasil", komponen: PengumumanTerkirimHasil, frame: "50589" },
  { ...dasar, peran: ["panitia"], pola: `${u}/galat`, judul: "Panitia · Pengumuman, galat kirim", komponen: PengumumanGalat, frame: "50668" },
  { ...dasar, peran: ["panitia"], pola: t, judul: "Panitia · Pengumuman, daftar terkirim", komponen: PengumumanDaftar, frame: "50767" },
  { ...dasar, peran: ["panitia"], pola: `${t}/detail`, judul: "Panitia · Pengumuman, detail terkirim (sheet)", komponen: PengumumanDetail, frame: "50820" },
  { ...dasar, peran: ["panitia"], pola: `${t}/hapus`, judul: "Panitia · Pengumuman, hapus (konfirmasi)", komponen: PengumumanHapus, frame: "50863" },
  { ...dasar, peran: ["panitia"], pola: `${u}/offline`, judul: "Panitia · Pengumuman, offline", komponen: PengumumanOffline, frame: "50901" },
  { ...dasar, peran: ["panitia"], pola: `${u}/memuat`, judul: "Panitia · Pengumuman, memuat", komponen: PengumumanMemuat, frame: "50991" },
];
