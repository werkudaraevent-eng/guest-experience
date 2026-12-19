import type { EntriLayar } from "../../tipe";
import { RUTE } from "../../rute";
import { KelompokkuBelumDitentukan, KelompokkuLayar } from "./Kelompokku";
import { NotifikasiGalat, NotifikasiHpMati, NotifikasiKosong, NotifikasiLayar, NotifikasiMemuat, NotifikasiPengumuman } from "./Notifikasi";
import { SayaBod, SayaFotoProfil, SayaGalat, SayaKeluar, SayaMemuatLayar, SayaOffline, SayaPanitia, SayaPeserta } from "./Saya";

/** Registri bagian profil area saya: Saya (tiga peran dan keadaannya), Notifikasi, Kelompokku peserta. */
export const LAYAR_PROFIL: EntriLayar[] = [
  // Halaman 16: Saya
  { pola: RUTE.saya, judul: "Saya · Peserta", peran: ["peserta"], tab: "saya", komponen: SayaPeserta, frame: "39934" },
  { pola: RUTE.saya, judul: "Saya · Panitia", peran: ["panitia"], tab: "saya", komponen: SayaPanitia, frame: "40061" },
  { pola: RUTE.saya, judul: "Saya · BOD", peran: ["bod"], tab: "saya", komponen: SayaBod, frame: "40200" },
  { pola: `${RUTE.saya}/memuat`, judul: "Saya · Memuat", peran: ["peserta"], tab: "saya", komponen: SayaMemuatLayar, frame: "40331" },
  { pola: `${RUTE.saya}/offline`, judul: "Saya · Offline", peran: ["peserta"], tab: "saya", komponen: SayaOffline, frame: "40396" },
  { pola: `${RUTE.saya}/galat`, judul: "Saya · Galat", peran: ["peserta"], tab: "saya", komponen: SayaGalat, frame: "40527" },
  { pola: `${RUTE.saya}/foto-profil`, judul: "Saya · Sheet Foto profil", peran: ["peserta"], tab: "saya", komponen: SayaFotoProfil, frame: "40561" },
  { pola: `${RUTE.saya}/keluar`, judul: "Saya · Dialog Keluar", peran: ["peserta"], tab: "saya", komponen: SayaKeluar, frame: "40699" },
  // Halaman 16: Notifikasi
  { pola: RUTE.notifikasi, judul: "Notifikasi · Daftar lengkap", peran: ["peserta"], tab: null, komponen: NotifikasiLayar, frame: "40818" },
  { pola: `${RUTE.notifikasi}/kosong`, judul: "Notifikasi · Kosong", peran: ["peserta"], tab: null, komponen: NotifikasiKosong, frame: "40930" },
  { pola: `${RUTE.notifikasi}/hp-mati`, judul: "Notifikasi · HP mati", peran: ["peserta"], tab: null, komponen: NotifikasiHpMati, frame: "40947" },
  { pola: `${RUTE.notifikasi}/memuat`, judul: "Notifikasi · Memuat", peran: ["peserta"], tab: null, komponen: NotifikasiMemuat, frame: "41006" },
  { pola: `${RUTE.notifikasi}/galat`, judul: "Notifikasi · Galat", peran: ["peserta"], tab: null, komponen: NotifikasiGalat, frame: "41042" },
  { pola: `${RUTE.notifikasi}/pengumuman`, judul: "Notifikasi · Sheet pengumuman", peran: ["peserta"], tab: null, komponen: NotifikasiPengumuman, frame: "41057" },
  // Halaman 18: Kelompokku peserta
  { pola: RUTE.kelompok, judul: "Kelompokku", peran: ["peserta"], tab: null, komponen: KelompokkuLayar, frame: "23000" },
  { pola: `${RUTE.kelompok}/belum-ditentukan`, judul: "Kelompokku · Belum ditentukan", peran: ["peserta"], tab: null, komponen: KelompokkuBelumDitentukan, frame: "23091" },
];
