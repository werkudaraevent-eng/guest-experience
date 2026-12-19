import type { EntriLayar } from "../tipe";
import { LAYAR_KARBON } from "./karbon/registri";
import {
  MomenGalat, MomenInstan, MomenInstanBerikutnya, MomenInstanGagalSimpan, MomenInstanGalat, MomenInstanKomentar, MomenInstanKosong,
  MomenInstanMemuat, MomenInstanOffline, MomenInstanTerkirim, MomenKomentar, MomenKomentarHapus, MomenKomentarKosong,
  MomenKomentarLaporkan, MomenKomentarMembalas, MomenKomentarOffline, MomenKosong, MomenMemuat, MomenMengunggah, MomenOffline,
  MomenPilihReaksi, MomenReaksi, MomenTimeline, MomenUnggahanBaru,
} from "./Momen";
import {
  MozaikAturan, MozaikBelumAda, MozaikBerjalan, MozaikCaraKerja, MozaikDitandai, MozaikGalat, MozaikLengkap, MozaikMemuat,
} from "./Mozaik";
import { LAYAR_POS, LAYAR_UNGGAH } from "./unggah/registri";
import { LAYAR_WRAPPED } from "./wrapped/registri";

const P = ["peserta"] as EntriLayar["peran"];
const e = (pola: string, judul: string, komponen: EntriLayar["komponen"], frame: string, tab: EntriLayar["tab"] = "momen"): EntriLayar =>
  ({ pola, judul, peran: P, tab, komponen, frame, keadaan: "hari-1" });

/** Feed Momen (halaman 13: Timeline v01 sampai v16, Instan i01 sampai i07, m23, m24) dan Mozaik (13, 14, 26). */
const LAYAR_FEED: EntriLayar[] = [
  e("momen", "Momen · Timeline", MomenTimeline, "106251"),
  e("momen/pilih-reaksi", "Momen · Timeline, tahan Suka untuk reaksi lain", MomenPilihReaksi, "106428"),
  e("momen/unggahan-baru", "Momen · Timeline, 3 unggahan baru", MomenUnggahanBaru, "106533"),
  e("momen/mengunggah", "Momen · Timeline, mengunggah 2 foto", MomenMengunggah, "106626"),
  e("momen/memuat", "Momen · Timeline, memuat", MomenMemuat, "106726"),
  e("momen/kosong", "Momen · Timeline, belum ada momen", MomenKosong, "106777"),
  e("momen/offline", "Momen · Timeline, offline", MomenOffline, "106828"),
  e("momen/galat", "Momen · Timeline, gagal dimuat", MomenGalat, "106894"),
  e("momen/komentar", "Momen · sheet komentar", MomenKomentar, "106942"),
  e("momen/komentar/membalas", "Momen · sheet komentar, membalas Raka", MomenKomentarMembalas, "107118"),
  e("momen/komentar/hapus", "Momen · hapus komentarmu", MomenKomentarHapus, "107286"),
  e("momen/komentar/laporkan", "Momen · laporkan komentar", MomenKomentarLaporkan, "107474"),
  e("momen/komentar/kosong", "Momen · sheet komentar kosong", MomenKomentarKosong, "107680"),
  e("momen/komentar/offline", "Momen · sheet komentar, offline", MomenKomentarOffline, "107933"),
  e("momen/reaksi", "Momen · sheet reaksi", MomenReaksi, "107760"),
  e("momen/instan", "Momen · Instan", MomenInstan, "122108"),
  e("momen/instan/berikutnya", "Momen · Instan, sesudah digeser", MomenInstanBerikutnya, "122197"),
  e("momen/instan/memuat", "Momen · Instan, memuat", MomenInstanMemuat, "122286"),
  e("momen/instan/kosong", "Momen · Instan, belum ada momen", MomenInstanKosong, "122337"),
  e("momen/instan/offline", "Momen · Instan, offline", MomenInstanOffline, "122385"),
  e("momen/instan/galat", "Momen · Instan, gagal dimuat", MomenInstanGalat, "122451"),
  e("momen/instan/komentar", "Momen · Instan, sheet komentar", MomenInstanKomentar, "122499"),
  e("momen/instan/terkirim", "Momen · Instan, toast terkirim dan tersimpan", MomenInstanTerkirim, "124237"),
  e("momen/instan/gagal-simpan", "Momen · Instan, toast salinan asli gagal disimpan", MomenInstanGagalSimpan, "124307"),
  e("momen/mozaik", "Mozaik · 842 dari 1.200 foto", MozaikBerjalan, "14920"),
  e("momen/mozaik/belum-ada", "Mozaik · fotomu belum ada", MozaikBelumAda, "14973"),
  e("momen/mozaik/lengkap", "Mozaik · lengkap 1.200 foto", MozaikLengkap, "45326"),
  e("momen/mozaik/ditandai", "Mozaik · fotoku ditandai", MozaikDitandai, "45370"),
  e("momen/mozaik/cara-kerja", "Mozaik · Cara kerja", MozaikCaraKerja, "17951", null),
  e("momen/mozaik/aturan", "Mozaik · Aturan main", MozaikAturan, "18006", null),
  e("momen/mozaik/memuat", "Mozaik · memuat", MozaikMemuat, "18085", null),
  e("momen/mozaik/galat", "Mozaik · gagal memuat", MozaikGalat, "18103", null),
];

/**
 * Semua layar area momen. Pola tetap lebih dulu; `momen/:id` (LAYAR_POS) paling akhir
 * karena `cariEntri` memakai pola pertama yang cocok.
 */
export const LAYAR_MOMEN: EntriLayar[] = [...LAYAR_FEED, ...LAYAR_WRAPPED, ...LAYAR_KARBON, ...LAYAR_UNGGAH, ...LAYAR_POS];
