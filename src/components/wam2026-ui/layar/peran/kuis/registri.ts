import type { EntriLayar } from "../../tipe";
import { RP } from "../bersama/rute-peran";
import {
  KendaliKuis, KendaliKuisDibatalkan, KendaliKuisDijeda, KendaliKuisJawaban, KendaliKuisKonfirmasiBatal,
  KendaliKuisLobiMenunggu, KendaliKuisLobiSiap, KendaliKuisOffline, KendaliKuisPodium, KendaliKuisSelesai,
  KendaliKuisSkor, KendaliKuisSoal,
} from "./KendaliKuis";
import {
  KuisTv, KuisTvDibatalkan, KuisTvDijeda, KuisTvHitung, KuisTvJuara, KuisTvLevel, KuisTvSebaran, KuisTvSkor,
  KuisTvSoal, KuisTvWaktuHabis,
} from "./KuisTv";
import {
  MisiLapangan, MisiLapanganBatas, MisiLapanganDitutup, MisiLapanganIzinDitolak, MisiLapanganKameraBelum,
  MisiLapanganLokasiMati,
} from "./MisiLapangan";

const P = ["panitia"] as EntriLayar["peran"];
const K = RP.kendaliKuis;
const T = RP.tvKuis;
const M = RP.misiLapangan;

/** Registri sub-area kuis (halaman 28). Diisi agen sub-area ini saja. */
export const LAYAR_KUIS: EntriLayar[] = [
  // Kendali kuis di HP panitia
  { pola: K, judul: "Panitia · Kendali kuis, belum dibuka", peran: P, tab: null, komponen: KendaliKuis, frame: "44338", keadaan: "hari-2" },
  { pola: `${K}/lobi`, judul: "Panitia · Kendali kuis, lobi menunggu pemain", peran: P, tab: null, komponen: KendaliKuisLobiMenunggu, frame: "44361", keadaan: "hari-2" },
  { pola: `${K}/lobi-siap`, judul: "Panitia · Kendali kuis, lobi siap mulai", peran: P, tab: null, komponen: KendaliKuisLobiSiap, frame: "44384", keadaan: "hari-2" },
  { pola: `${K}/soal`, judul: "Panitia · Kendali kuis, soal berjalan", peran: P, tab: null, komponen: KendaliKuisSoal, frame: "44407", keadaan: "hari-2" },
  { pola: `${K}/jawaban`, judul: "Panitia · Kendali kuis, jawaban dibuka", peran: P, tab: null, komponen: KendaliKuisJawaban, frame: "44457", keadaan: "hari-2" },
  { pola: `${K}/papan-skor`, judul: "Panitia · Kendali kuis, papan skor", peran: P, tab: null, komponen: KendaliKuisSkor, frame: "44502", keadaan: "hari-2" },
  { pola: `${K}/dijeda`, judul: "Panitia · Kendali kuis, dijeda", peran: P, tab: null, komponen: KendaliKuisDijeda, frame: "44525", keadaan: "hari-2" },
  { pola: `${K}/batalkan-soal`, judul: "Panitia · Kendali kuis, batalkan soal (konfirmasi)", peran: P, tab: null, komponen: KendaliKuisKonfirmasiBatal, frame: "44575", keadaan: "hari-2" },
  { pola: `${K}/soal-dibatalkan`, judul: "Panitia · Kendali kuis, soal dibatalkan", peran: P, tab: null, komponen: KendaliKuisDibatalkan, frame: "44637", keadaan: "hari-2" },
  { pola: `${K}/podium`, judul: "Panitia · Kendali kuis, podium buka juara", peran: P, tab: null, komponen: KendaliKuisPodium, frame: "44660", keadaan: "hari-2" },
  { pola: `${K}/selesai`, judul: "Panitia · Kendali kuis, kuis selesai", peran: P, tab: null, komponen: KendaliKuisSelesai, frame: "44683", keadaan: "hari-2" },
  { pola: `${K}/offline`, judul: "Panitia · Kendali kuis, offline", peran: P, tab: null, komponen: KendaliKuisOffline, frame: "44706", keadaan: "hari-2" },

  // Kuis di layar TV 1920 x 1080
  { pola: T, judul: "TV · Kuis, lobi dan cara gabung", peran: P, tab: null, komponen: KuisTv, frame: "43731", keadaan: "hari-2" },
  { pola: `${T}/kartu-level`, judul: "TV · Kuis, kartu level", peran: P, tab: null, komponen: KuisTvLevel, frame: "43884", keadaan: "hari-2" },
  { pola: `${T}/hitung-mundur`, judul: "TV · Kuis, hitung mundur", peran: P, tab: null, komponen: KuisTvHitung, frame: "43914", keadaan: "hari-2" },
  { pola: `${T}/soal`, judul: "TV · Kuis, soal berjalan", peran: P, tab: null, komponen: KuisTvSoal, frame: "43936", keadaan: "hari-2" },
  { pola: `${T}/waktu-habis`, judul: "TV · Kuis, waktu habis", peran: P, tab: null, komponen: KuisTvWaktuHabis, frame: "43991", keadaan: "hari-2" },
  { pola: `${T}/sebaran`, judul: "TV · Kuis, jawaban dibuka dan sebaran", peran: P, tab: null, komponen: KuisTvSebaran, frame: "44048", keadaan: "hari-2" },
  { pola: `${T}/papan-skor`, judul: "TV · Kuis, papan skor kelompok", peran: P, tab: null, komponen: KuisTvSkor, frame: "44132", keadaan: "hari-2" },
  { pola: `${T}/juara`, judul: "TV · Kuis, juara", peran: P, tab: null, komponen: KuisTvJuara, frame: "44200", keadaan: "hari-2" },
  { pola: `${T}/dijeda`, judul: "TV · Kuis, dijeda", peran: P, tab: null, komponen: KuisTvDijeda, frame: "44250", keadaan: "hari-2" },
  { pola: `${T}/soal-dibatalkan`, judul: "TV · Kuis, soal dibatalkan", peran: P, tab: null, komponen: KuisTvDibatalkan, frame: "44312", keadaan: "hari-2" },

  // Misi kelompok di lapangan (peserta)
  { pola: M, judul: "Peserta · Kerjakan misi, di luar area misi", peran: ["peserta"], tab: null, komponen: MisiLapangan, frame: "44761", keadaan: "hari-2" },
  { pola: `${M}/izin-lokasi-ditolak`, judul: "Peserta · Kerjakan misi, izin lokasi ditolak", peran: ["peserta"], tab: null, komponen: MisiLapanganIzinDitolak, frame: "44786", keadaan: "hari-2" },
  { pola: `${M}/lokasi-mati`, judul: "Peserta · Kerjakan misi, lokasi mati", peran: ["peserta"], tab: null, komponen: MisiLapanganLokasiMati, frame: "44811", keadaan: "hari-2" },
  { pola: `${M}/kamera-belum-diizinkan`, judul: "Peserta · Kerjakan misi, kamera belum diizinkan", peran: ["peserta"], tab: null, komponen: MisiLapanganKameraBelum, frame: "44836", keadaan: "hari-2" },
  { pola: `${M}/sudah-ditutup`, judul: "Peserta · Detail misi, sudah ditutup", peran: ["peserta"], tab: null, komponen: MisiLapanganDitutup, frame: "44862", keadaan: "hari-2" },
  { pola: `${M}/batas-kirim`, judul: "Peserta · Detail misi, batas kirim tercapai", peran: ["peserta"], tab: null, komponen: MisiLapanganBatas, frame: "44898", keadaan: "hari-2" },
];
