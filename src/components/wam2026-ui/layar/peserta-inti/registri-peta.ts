import { createElement } from "react";
import { RUTE } from "../rute";
import type { EntriLayar, PropsLayar } from "../tipe";
import { KondisiBatu } from "./KondisiBatu";
import { Peta, type TampilPeta } from "./Peta";

/*
 * Bagian PETA (halaman desain 11 Peta sekitar hotel, id 2537) dan KONDISI BATU (halaman 12, id 86408).
 * Peta tanpa tab bar (punya bilah atas sendiri). Kondisi Batu dengan tab Saya menyala.
 * Pola literal didahulukan, pola berparam `peta/:idTempat` paling akhir.
 */

const peta = (tampil: TampilPeta) => function LayarPeta(p: PropsLayar) { return createElement(Peta, { ...p, tampil }); };
const kondisi = (tampil: "hujan" | "cerah" | "memuat" | "offline" | "gagal" | "belum") => function LayarKondisiBatu(p: PropsLayar) { return createElement(KondisiBatu, { ...p, tampil }); };

const peserta: EntriLayar["peran"] = ["peserta"];

export const LAYAR_PETA: EntriLayar[] = [
  { pola: RUTE.peta, judul: "Peta sekitar hotel · normal dan filter kategori", peran: peserta, tab: null, komponen: Peta, frame: "2702, 3697" },
  { pola: `${RUTE.peta}/daftar`, judul: "Peta · daftar urut jarak", peran: peserta, tab: null, komponen: peta("daftar"), frame: "3903" },
  { pola: `${RUTE.peta}/memuat`, judul: "Peta · memuat", peran: peserta, tab: null, komponen: peta("memuat"), frame: "5184" },
  { pola: `${RUTE.peta}/gagal`, judul: "Peta · gagal dimuat", peran: peserta, tab: null, komponen: peta("gagal"), frame: "5350" },
  { pola: `${RUTE.peta}/offline`, judul: "Peta · offline (Arah nonaktif)", peran: peserta, tab: null, komponen: peta("offline"), frame: "5716" },
  { pola: `${RUTE.peta}/kosong`, judul: "Peta · kategori kosong", peran: peserta, tab: null, komponen: peta("kosong"), frame: "5516" },
  { pola: `${RUTE.peta}/lokasi-izin`, judul: "Peta · Lokasiku: izin", peran: peserta, tab: null, komponen: peta("lokasi-izin"), frame: "4548, 4132" },
  { pola: `${RUTE.peta}/lokasi-aktif`, judul: "Peta · Lokasiku: aktif", peran: peserta, tab: null, komponen: peta("lokasi-aktif"), frame: "3343" },
  { pola: `${RUTE.peta}/lokasi-ditolak`, judul: "Peta · Lokasiku: izin ditolak", peran: peserta, tab: null, komponen: peta("lokasi-ditolak"), frame: "4132" },
  { pola: `${RUTE.peta}/lokasi-luar`, judul: "Peta · Lokasiku: di luar peta", peran: peserta, tab: null, komponen: peta("lokasi-luar"), frame: "4132" },
  { pola: `${RUTE.peta}/:idTempat`, judul: "Peta · sheet tempat (pin terpilih)", peran: peserta, tab: null, komponen: Peta, frame: "3039, 3038", contoh: `${RUTE.peta}/jatim-park-1` },

  { pola: RUTE.kondisiBatu, judul: "Batu hari ini · sesuai hari demo (normal Rab 6 Jan)", peran: peserta, tab: "saya", komponen: KondisiBatu, frame: "86409", keadaan: "hari-2" },
  { pola: `${RUTE.kondisiBatu}/hujan`, judul: "Batu hari ini · hari hujan (Sel 5 Jan)", peran: peserta, tab: "saya", komponen: kondisi("hujan"), frame: "86551", keadaan: "hari-1" },
  { pola: `${RUTE.kondisiBatu}/cerah`, judul: "Batu hari ini · hari cerah (Jum 8 Jan)", peran: peserta, tab: "saya", komponen: kondisi("cerah"), frame: "86693", keadaan: "hari-4" },
  { pola: `${RUTE.kondisiBatu}/memuat`, judul: "Batu hari ini · memuat", peran: peserta, tab: "saya", komponen: kondisi("memuat"), frame: "86835" },
  { pola: `${RUTE.kondisiBatu}/offline`, judul: "Batu hari ini · offline (data terakhir 08.20)", peran: peserta, tab: "saya", komponen: kondisi("offline"), frame: "86886", keadaan: "hari-2" },
  { pola: `${RUTE.kondisiBatu}/gagal`, judul: "Batu hari ini · gagal dimuat", peran: peserta, tab: "saya", komponen: kondisi("gagal"), frame: "87032" },
  { pola: `${RUTE.kondisiBatu}/belum-tersedia`, judul: "Batu hari ini · belum tersedia (juga H-3)", peran: peserta, tab: "saya", komponen: kondisi("belum"), frame: "87076", keadaan: "h-3" },
];
