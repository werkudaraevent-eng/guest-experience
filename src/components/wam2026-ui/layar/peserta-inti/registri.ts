import { createElement, type ComponentType } from "react";
import type { EntriLayar, PropsLayar } from "../tipe";
import { BerandaPeserta, type TampilBeranda } from "./Beranda";
import { LAYAR_AGENDA } from "./registri-agenda";
import { LAYAR_MASUK } from "./registri-masuk";
import { LAYAR_PETA } from "./registri-peta";

/**
 * Registri area peserta-inti: masuk, Beranda, Agenda, Detail sesi, ceklis, Kondisi Batu, Peta.
 * Hanya agen area ini yang mengubah berkas ini. Keadaan desain dibuka lewat sub-rute (mis. `beranda/memuat`).
 */
const P = ["peserta"] as EntriLayar["peran"];

const beranda = (tampil: TampilBeranda): ComponentType<PropsLayar> => {
  const K = (p: PropsLayar) => createElement(BerandaPeserta, { ...p, tampil });
  K.displayName = `Beranda_${tampil}`;
  return K;
};

const LAYAR_BERANDA: EntriLayar[] = [
  // 06 dan 07: pola "" memilih tampilan dari keadaan hari demo.
  { pola: "", judul: "Beranda · Sedang berlangsung (Hari 2)", peran: P, tab: "beranda", komponen: BerandaPeserta, frame: "613, 5892, 45892", keadaan: "hari-2" },
  { pola: "", judul: "Beranda · H-minus (tab H-3)", peran: P, tab: "beranda", komponen: BerandaPeserta, frame: "7672", keadaan: "h-3" },
  { pola: "", judul: "Beranda · Hari berangkat (Hari 1)", peran: P, tab: "beranda", komponen: BerandaPeserta, frame: "7360", keadaan: "hari-1" },
  { pola: "", judul: "Beranda · Hari 3 (Wahana)", peran: P, tab: "beranda", komponen: BerandaPeserta, frame: "613, 77679", keadaan: "hari-3" },
  { pola: "", judul: "Beranda · Hari 4", peran: P, tab: "beranda", komponen: BerandaPeserta, frame: "613", keadaan: "hari-4" },
  { pola: "", judul: "Beranda · Sesudah acara, WAM Wrapped dibuka", peran: P, tab: "beranda", komponen: BerandaPeserta, frame: "12193", keadaan: "sesudah" },
  { pola: "beranda/berakhir", judul: "Beranda · Acara berakhir (survei evaluasi)", peran: P, tab: "beranda", komponen: beranda("berakhir"), frame: "7776", keadaan: "hari-4" },
  { pola: "beranda/kosong", judul: "Beranda · Agenda belum terbit", peran: P, tab: "beranda", komponen: beranda("kosong"), frame: "833", keadaan: "hari-2" },
  { pola: "beranda/selesai", judul: "Beranda · Hari ini selesai", peran: P, tab: "beranda", komponen: beranda("selesai"), frame: "732", keadaan: "hari-2" },
  { pola: "beranda/absen", judul: "Beranda · Absen wajah menyala", peran: P, tab: "beranda", komponen: beranda("absen"), frame: "7568", keadaan: "hari-2" },
  { pola: "beranda/kumpul-berubah", judul: "Beranda · Kumpul besok berubah", peran: P, tab: "beranda", komponen: beranda("kumpul-berubah"), frame: "7880", keadaan: "hari-2" },
  { pola: "beranda/malam", judul: "Beranda · Malam (Night Bingo)", peran: P, tab: "beranda", komponen: beranda("malam"), frame: "7464, 76281", keadaan: "hari-2" },
  { pola: "beranda/gts", judul: "Beranda · Guess the Spot dibuka", peran: P, tab: "beranda", komponen: beranda("gts"), frame: "73672", keadaan: "hari-1" },
  { pola: "beranda/karaoke", judul: "Beranda · Karaoke Battle", peran: P, tab: "beranda", komponen: beranda("karaoke"), frame: "75024", keadaan: "hari-2" },
  { pola: "beranda/vote", judul: "Beranda · Vote Karaoke dibuka", peran: P, tab: "beranda", komponen: beranda("vote"), frame: "108755", keadaan: "hari-2" },
  { pola: "beranda/memuat", judul: "Beranda · memuat", peran: P, tab: "beranda", komponen: beranda("memuat"), frame: "7152", keadaan: "hari-2" },
  { pola: "beranda/gagal", judul: "Beranda · gagal memuat", peran: P, tab: "beranda", komponen: beranda("gagal"), frame: "7256", keadaan: "hari-2" },
  { pola: "beranda/offline", judul: "Beranda · offline", peran: P, tab: "beranda", komponen: beranda("offline"), frame: "7048", keadaan: "hari-2" },
];

export const LAYAR_PESERTA_INTI: EntriLayar[] = [...LAYAR_BERANDA, ...LAYAR_MASUK, ...LAYAR_AGENDA, ...LAYAR_PETA];
