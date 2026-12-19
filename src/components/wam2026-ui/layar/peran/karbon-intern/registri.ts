import type { EntriLayar } from "../../tipe";
import { RP } from "../bersama/rute-peran";
import { AgendaIntern } from "./AgendaIntern";
import { InternBeranda, InternBerandaMemuat, InternBerandaOffline } from "./BerandaIntern";
import { KarbonBukanPetugas, KarbonDaftar, KarbonIntern, KarbonMemuat, KarbonOffline, KarbonSemuaTerisi, KarbonTersimpan } from "./DaftarKarbon";
import { KarbonBerangkatSendiri, KarbonFormulir, KarbonGalatSimpan } from "./FormulirKarbon";
import { InternGame, InternGameDibuka } from "./GameIntern";
import { KarbonRombongan } from "./RombonganKarbon";
import { InternSaya } from "./SayaIntern";
import { InternDetailTugas, InternTugasku, InternTugaskuKosong } from "./TugasIntern";
import { InternUnggah, InternUnggahOffline } from "./UnggahFoto";

/*
 * Registri sub-area karbon-intern: halaman 30 (Jejak karbon diisi panitia dan intern) dan 31 (Intern).
 * Pola statis didahulukan dari pola berparam yang bisa cocok dengannya (intern/tugas/kosong sebelum :id).
 */
const K = RP.karbon;
const H2 = "hari-2" as const;

export const LAYAR_KARBON_INTERN: EntriLayar[] = [
  // 30 Jejak karbon
  { pola: K, judul: "Isi jejak karbon · daftar, belum lengkap", peran: ["panitia"], tab: "saya", komponen: KarbonDaftar, frame: "81827", keadaan: H2 },
  { pola: K, judul: "Isi jejak karbon · bukan panitia atau intern", peran: ["peserta"], tab: "saya", komponen: KarbonBukanPetugas, frame: "82621", keadaan: H2 },
  { pola: `${K}/tersimpan`, judul: "Isi jejak karbon · tersimpan, daftar Terisi", peran: ["panitia"], tab: "saya", komponen: KarbonTersimpan, frame: "82100", keadaan: H2 },
  { pola: `${K}/offline`, judul: "Isi jejak karbon · offline, antre kirim", peran: ["panitia"], tab: "saya", komponen: KarbonOffline, frame: "82402", keadaan: H2 },
  { pola: `${K}/memuat`, judul: "Isi jejak karbon · memuat", peran: ["panitia"], tab: "saya", komponen: KarbonMemuat, frame: "82505", keadaan: H2 },
  { pola: `${K}/semua-terisi`, judul: "Isi jejak karbon · semua terisi", peran: ["panitia"], tab: "saya", komponen: KarbonSemuaTerisi, frame: "82567", keadaan: H2 },
  { pola: `${K}/rombongan`, judul: "Isi jejak karbon · perjalanan rombongan", peran: ["panitia"], tab: "saya", komponen: KarbonRombongan, frame: "82218", keadaan: H2 },
  { pola: `${K}/isi/:id/berangkat-sendiri`, judul: "Isi jejak karbon · berangkat sendiri", peran: ["panitia", "intern"], tab: "saya", komponen: KarbonBerangkatSendiri, frame: "82028", contoh: `${K}/isi/nanda/berangkat-sendiri`, keadaan: H2 },
  { pola: `${K}/isi/:id/galat`, judul: "Isi jejak karbon · galat simpan", peran: ["panitia", "intern"], tab: "saya", komponen: KarbonGalatSimpan, frame: "82296", contoh: `${K}/isi/rani/galat`, keadaan: H2 },
  { pola: `${K}/isi/:id`, judul: "Isi jejak karbon · formulir per orang, ikut rombongan", peran: ["panitia", "intern"], tab: "saya", komponen: KarbonFormulir, frame: "81931", contoh: `${K}/isi/rani`, keadaan: H2 },

  // 31 Intern
  { pola: RP.beranda, judul: "Intern · Beranda", peran: ["intern"], tab: "beranda", komponen: InternBeranda, frame: "82668", keadaan: H2 },
  { pola: "intern/beranda/memuat", judul: "Intern · Beranda, memuat", peran: ["intern"], tab: "beranda", komponen: InternBerandaMemuat, frame: "83736", keadaan: H2 },
  { pola: "intern/beranda/offline", judul: "Intern · Beranda, offline", peran: ["intern"], tab: "beranda", komponen: InternBerandaOffline, frame: "83791", keadaan: H2 },
  { pola: RP.internAgenda, judul: "Intern · Agenda lengkap, Hari 2", peran: ["intern"], tab: "agenda", komponen: AgendaIntern, frame: "82781", keadaan: H2 },
  { pola: RP.internTugas, judul: "Intern · Tugasku", peran: ["intern"], tab: "beranda", komponen: InternTugasku, frame: "82958", keadaan: H2 },
  { pola: `${RP.internTugas}/kosong`, judul: "Intern · Tugasku, belum ada tugas", peran: ["intern"], tab: "beranda", komponen: InternTugaskuKosong, frame: "83138", keadaan: H2 },
  { pola: `${RP.internTugas}/:id`, judul: "Intern · Detail tugas", peran: ["intern"], tab: "beranda", komponen: InternDetailTugas, frame: "83062", contoh: `${RP.internTugas}/pos-bingo`, keadaan: H2 },
  { pola: RP.internUnggah, judul: "Intern · Unggah foto dokumentasi", peran: ["intern"], tab: "momen", komponen: InternUnggah, frame: "83182", keadaan: H2 },
  { pola: `${RP.internUnggah}/offline`, judul: "Intern · Unggah foto, antre offline", peran: ["intern"], tab: "momen", komponen: InternUnggahOffline, frame: "83267", keadaan: H2 },
  { pola: RP.internKarbon, judul: "Intern · Isi jejak karbon, kelompok tugasku", peran: ["intern"], tab: "beranda", komponen: KarbonIntern, frame: "83349", keadaan: H2 },
  { pola: RP.internGame, judul: "Intern · Game, petugas game", peran: ["intern"], tab: "agenda", komponen: InternGame, frame: "83440", keadaan: H2 },
  { pola: `${RP.internGame}/dibuka`, judul: "Intern · Game, skor dibuka panitia (DRAF)", peran: ["intern"], tab: "agenda", komponen: InternGameDibuka, frame: "83525", keadaan: H2 },
  { pola: RP.internSaya, judul: "Intern · Saya", peran: ["intern"], tab: "saya", komponen: InternSaya, frame: "83620", keadaan: H2 },
];
