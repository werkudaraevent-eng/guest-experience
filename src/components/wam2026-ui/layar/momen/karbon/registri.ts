import type { EntriLayar } from "../../tipe";
import { JejakKarbon, JejakKarbonBacaSaja, JejakKarbonKatalog, JejakKarbonKeseluruhan, JejakKarbonMemuat, JejakKarbonMenunggu, JejakKarbonOffline, TUR_PER_LANGKAH } from "./JejakKarbon";
import { PANDUAN_PER_BAGIAN, PanduanBelumTersedia, PanduanSemuaBagian } from "./Panduan";
import { PratinjauKartuBeranda } from "./KartuBeranda";
import { IsiKarbon } from "./IsiKarbon";

/**
 * Jejak karbon peserta (desain halaman 14, id halaman 44939). Digabung ke LAYAR_MOMEN oleh agen area momen.
 * Rute tetap di atas rute berparameter.
 */
const J = "momen/jejak-karbon";
const dasar = { peran: ["peserta"], tab: null, keadaan: "hari-2" } as const;

const FRAME_PANDUAN = ["46073", "46109", "46175", "46237", "46310", "46372", "46434", "46495", "46559"];
const JUDUL_PANDUAN = ["Apa itu jejak karbon", "Cara membaca kartumu", "Perjalanan, kamar, dan makan", "Perangkat", "Berangkat sendiri", "Detail keseluruhan dan Katalog", "Langkah kecil", "Pertanyaan umum", "Cek pemahaman"];

export const LAYAR_KARBON: EntriLayar[] = [
  { ...dasar, peran: ["peserta"], pola: J, judul: "Jejak karbon · Rincian dan langkah kecil", komponen: JejakKarbon, frame: "45535" },
  { ...dasar, peran: ["peserta"], pola: `${J}/baca-saja`, judul: "Jejak karbon · Terisi panitia, baca saja", komponen: JejakKarbonBacaSaja, frame: "81741" },
  // Isian peserta diminta pemilik 19 Des. Desain 14 tidak punya formulir peserta; acuan terdekat [81931] Isi jejak karbon (desain 30, panitia).
  { ...dasar, peran: ["peserta"], pola: `${J}/isi`, judul: "Jejak karbon · Isi sendiri (peserta)", komponen: IsiKarbon, frame: "81931" },
  { ...dasar, peran: ["peserta"], pola: `${J}/keseluruhan`, judul: "Jejak karbon · Detail keseluruhan", komponen: JejakKarbonKeseluruhan, frame: "45606" },
  { ...dasar, peran: ["peserta"], pola: `${J}/katalog`, judul: "Jejak karbon · Katalog emisi", komponen: JejakKarbonKatalog, frame: "45669" },
  { ...dasar, peran: ["peserta"], pola: `${J}/memuat`, judul: "Jejak karbon · Memuat", komponen: JejakKarbonMemuat, frame: "47076" },
  { ...dasar, peran: ["peserta"], pola: `${J}/menunggu`, judul: "Jejak karbon · Menunggu data", komponen: JejakKarbonMenunggu, frame: "47101" },
  { ...dasar, peran: ["peserta"], pola: `${J}/offline`, judul: "Jejak karbon · Offline", komponen: JejakKarbonOffline, frame: "47292" },
  { ...dasar, peran: ["peserta"], pola: `${J}/belum-tersedia`, judul: "Panduan · Belum tersedia", komponen: PanduanBelumTersedia, frame: "44940", tab: "saya" },
  { ...dasar, peran: ["peserta"], pola: `${J}/panduan`, judul: "Panduan Jejak karbon · Semua bagian", komponen: PanduanSemuaBagian, frame: "46614" },
  ...FRAME_PANDUAN.map((frame, i): EntriLayar => ({ ...dasar, peran: ["peserta"], pola: `${J}/panduan/${i + 1}`, judul: `Panduan Jejak karbon · ${JUDUL_PANDUAN[i]}`, komponen: PANDUAN_PER_BAGIAN[i], frame })),
  { ...dasar, peran: ["peserta"], pola: `${J}/tur/1`, judul: "Jejak karbon · Tur 1 dari 4", komponen: TUR_PER_LANGKAH[0], frame: "46698" },
  { ...dasar, peran: ["peserta"], pola: `${J}/tur/2`, judul: "Jejak karbon · Tur 2 dari 4", komponen: TUR_PER_LANGKAH[1], frame: "46795" },
  { ...dasar, peran: ["peserta"], pola: `${J}/tur/3`, judul: "Jejak karbon · Tur 3 dari 4", komponen: TUR_PER_LANGKAH[2], frame: "46892" },
  { ...dasar, peran: ["peserta"], pola: `${J}/tur/4`, judul: "Jejak karbon · Tur 4 dari 4", komponen: TUR_PER_LANGKAH[3], frame: "46979" },
  { ...dasar, peran: ["peserta"], pola: `${J}/kartu-beranda/:keadaan`, contoh: `${J}/kartu-beranda/terisi`, judul: "Beranda · Kartu Jejak karbon, sudah terisi", komponen: PratinjauKartuBeranda, frame: "45892", tab: "beranda" },
  { ...dasar, peran: ["peserta"], pola: `${J}/kartu-beranda/:keadaan`, contoh: `${J}/kartu-beranda/menunggu`, judul: "Beranda · Kartu Jejak karbon, menunggu panitia", komponen: PratinjauKartuBeranda, frame: "45778", tab: "beranda" },
  { ...dasar, peran: ["peserta"], pola: `${J}/kartu-beranda/:keadaan`, contoh: `${J}/kartu-beranda/memuat`, judul: "Beranda · Kartu Jejak karbon, memuat", komponen: PratinjauKartuBeranda, frame: "45964", tab: "beranda" },
  { ...dasar, peran: ["peserta"], pola: `${J}/kartu-beranda/:keadaan`, contoh: `${J}/kartu-beranda/offline`, judul: "Beranda · Kartu Jejak karbon, offline", komponen: PratinjauKartuBeranda, frame: "45995", tab: "beranda" },
];
