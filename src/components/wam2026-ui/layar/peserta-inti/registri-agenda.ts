import type { EntriLayar } from "../tipe";
import {
  AgendaBelumTerbit, AgendaCeklisKosong, AgendaDibatalkan, AgendaJadwalBerubah, AgendaLayar, AgendaMemuat, AgendaOffline, AgendaTanpaSesi,
} from "./Agenda";
import {
  CeklisLayar, CeklisOffline, CeklisSemua, DetailSesiBerikutnya, DetailSesiBerlangsung, DetailSesiDibatalkan, DetailSesiHadir, DetailSesiJadwalBerubah, DetailSesiLayar,
  DetailSesiMemuat, DetailSesiTidakHadir,
} from "./DetailSesi";

/*
 * Registri bagian Agenda (halaman desain 08, 09, 10). Pola literal didahulukan sebelum `agenda/:id`.
 * Detail sesi digambar desain sebagai sheet di atas Agenda, jadi tab Agenda tetap menyala di belakang scrim.
 */
const P = ["peserta"] as EntriLayar["peran"];

export const LAYAR_AGENDA: EntriLayar[] = [
  // 08 Agenda: satu entri per hari demo (pola sama, keadaan berbeda)
  { pola: "agenda", judul: "Agenda · tab H-3", peran: P, tab: "agenda", komponen: AgendaLayar, frame: "8387", keadaan: "h-3" },
  { pola: "agenda", judul: "Agenda · Hari 1 (berangkat)", peran: P, tab: "agenda", komponen: AgendaLayar, frame: "8150", keadaan: "hari-1" },
  { pola: "agenda", judul: "Agenda · Hari 2", peran: P, tab: "agenda", komponen: AgendaLayar, frame: "8240", keadaan: "hari-2" },
  { pola: "agenda", judul: "Agenda · Hari 3", peran: P, tab: "agenda", komponen: AgendaLayar, frame: "8289", keadaan: "hari-3" },
  { pola: "agenda", judul: "Agenda · Hari 4", peran: P, tab: "agenda", komponen: AgendaLayar, frame: "8338", keadaan: "hari-4" },
  // 08 keadaan (literal, sebelum agenda/:id)
  { pola: "agenda/memuat", judul: "Agenda · memuat", peran: P, tab: "agenda", komponen: AgendaMemuat, frame: "8534", keadaan: "hari-1" },
  { pola: "agenda/offline", judul: "Agenda · offline", peran: P, tab: "agenda", komponen: AgendaOffline, frame: "8583", keadaan: "hari-1" },
  { pola: "agenda/belum-terbit", judul: "Agenda · belum terbit", peran: P, tab: "agenda", komponen: AgendaBelumTerbit, frame: "8485", keadaan: "hari-1" },
  { pola: "agenda/tanpa-sesi", judul: "Agenda · hari tanpa sesi", peran: P, tab: "agenda", komponen: AgendaTanpaSesi, frame: "8436", keadaan: "hari-4" },
  { pola: "agenda/jadwal-berubah", judul: "Agenda · jadwal berubah", peran: P, tab: "agenda", komponen: AgendaJadwalBerubah, frame: "8632", keadaan: "hari-2" },
  { pola: "agenda/dibatalkan", judul: "Agenda · sesi dibatalkan", peran: P, tab: "agenda", komponen: AgendaDibatalkan, frame: "8681", keadaan: "hari-2" },
  { pola: "agenda/ceklis-kosong", judul: "Ceklis · kosong (tab H-3)", peran: P, tab: "agenda", komponen: AgendaCeklisKosong, frame: "10860", keadaan: "h-3" },
  // 09 Detail sesi, keadaan lewat sub-rute
  { pola: "agenda/:id/memuat", judul: "Detail sesi · memuat", peran: P, tab: "agenda", komponen: DetailSesiMemuat, frame: "9991", contoh: "agenda/h2-pemaparan/memuat", keadaan: "hari-2" },
  { pola: "agenda/:id/dibatalkan", judul: "Detail sesi · dibatalkan", peran: P, tab: "agenda", komponen: DetailSesiDibatalkan, frame: "9882", contoh: "agenda/h2-sesi-kelompok/dibatalkan", keadaan: "hari-2" },
  { pola: "agenda/:id/jadwal-berubah", judul: "Detail sesi · jadwal berubah", peran: P, tab: "agenda", komponen: DetailSesiJadwalBerubah, frame: "9773", contoh: "agenda/h2-sesi-kelompok/jadwal-berubah", keadaan: "hari-2" },
  { pola: "agenda/:id/hadir", judul: "Detail sesi · hadir tercatat", peran: P, tab: "agenda", komponen: DetailSesiHadir, frame: "9555", contoh: "agenda/h2-pemaparan/hadir", keadaan: "hari-2" },
  { pola: "agenda/:id/tidak-hadir", judul: "Detail sesi · tidak tercatat hadir, sheet hubungi panitia", peran: P, tab: "agenda", komponen: DetailSesiTidakHadir, frame: "9664, 11054", contoh: "agenda/h2-pemaparan/tidak-hadir", keadaan: "hari-3" },
  { pola: "agenda/:id/berikutnya", judul: "Detail sesi · berikutnya, absen menyala, sheet jendela absen", peran: P, tab: "agenda", komponen: DetailSesiBerikutnya, frame: "9299, 10933", contoh: "agenda/h2-pemaparan/berikutnya", keadaan: "hari-2" },
  { pola: "agenda/:id/berlangsung", judul: "Detail sesi · dengan ceklis, sedang berlangsung", peran: P, tab: "agenda", komponen: DetailSesiBerlangsung, frame: "10100", contoh: "agenda/h3-siapkan-award/berlangsung", keadaan: "hari-3" },
  { pola: "agenda/:id/berlangsung", judul: "Detail sesi · game Night Bingo berlangsung", peran: P, tab: "agenda", komponen: DetailSesiBerlangsung, frame: "123218", contoh: "agenda/h2-bingo/berlangsung", keadaan: "hari-2" },
  { pola: "agenda/:id/berlangsung", judul: "Detail sesi · game Karaoke Battle berlangsung", peran: P, tab: "agenda", komponen: DetailSesiBerlangsung, frame: "123374", contoh: "agenda/h2-karaoke/berlangsung", keadaan: "hari-2" },
  // 10 Ceklis
  { pola: "agenda/:idSesi/ceklis/offline", judul: "Ceklis · offline", peran: P, tab: "agenda", komponen: CeklisOffline, frame: "10716", contoh: "agenda/h0-persiapan/ceklis/offline", keadaan: "h-3" },
  { pola: "agenda/:idSesi/ceklis/semua", judul: "Ceklis · semua tercentang", peran: P, tab: "agenda", komponen: CeklisSemua, frame: "10569", contoh: "agenda/h0-persiapan/ceklis/semua", keadaan: "h-3" },
  { pola: "agenda/:idSesi/ceklis", judul: "Ceklis · persiapan berangkat (2 dari 5)", peran: P, tab: "agenda", komponen: CeklisLayar, frame: "10385", contoh: "agenda/h0-persiapan/ceklis", keadaan: "h-3" },
  // 09 Detail sesi biasa
  { pola: "agenda/:id", judul: "Detail sesi · game Guess the Spot", peran: P, tab: "agenda", komponen: DetailSesiLayar, frame: "123089", contoh: "agenda/h1-gts-1", keadaan: "hari-1" },
  { pola: "agenda/:id", judul: "Detail sesi · game Wahana Jatim Park 1", peran: P, tab: "agenda", komponen: DetailSesiLayar, frame: "123510", contoh: "agenda/h3-wahana", keadaan: "hari-3" },
  { pola: "agenda/:id", judul: "Detail sesi · makan malam, absen mati", peran: P, tab: "agenda", komponen: DetailSesiLayar, frame: "10209", contoh: "agenda/h1-dinner", keadaan: "hari-1" },
];
