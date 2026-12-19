import type { EntriLayar } from "../../tipe";
import { RP } from "../bersama/rute-peran";
import {
  Moderasi, ModerasiAdaKomentar, ModerasiDetailFoto, ModerasiDisembunyikan, ModerasiDisembunyikanAdaKomentar,
  ModerasiDitanganiLain, ModerasiFotoDisembunyikan, ModerasiHapusFoto, ModerasiHapusKomentar, ModerasiKomentarDisembunyikan,
  ModerasiKosongDilaporkan, ModerasiKosongDisembunyikan, ModerasiMemuat, ModerasiOffline, ModerasiSembunyikan,
  ModerasiSembunyikanKomentar,
} from "./Moderasi";

const m = RP.moderasi;
const dasar: Pick<EntriLayar, "peran" | "tab" | "keadaan"> = { peran: ["panitia"], tab: "saya", keadaan: "hari-2" };

/** Registri sub-area moderasi (halaman 29, Moderasi Momen). Desain menyalakan tab Saya di semua frame. */
export const LAYAR_MODERASI: EntriLayar[] = [
  { ...dasar, pola: m, judul: "Panitia · Moderasi Momen, Dilaporkan", komponen: Moderasi, frame: "51032" },
  { ...dasar, pola: `${m}/ada-komentar`, judul: "Panitia · Moderasi, Dilaporkan ada komentar", komponen: ModerasiAdaKomentar, frame: "108320" },
  { ...dasar, pola: `${m}/komentar-disembunyikan`, judul: "Panitia · Moderasi, komentar disembunyikan (toast)", komponen: ModerasiKomentarDisembunyikan, frame: "108462" },
  { ...dasar, pola: `${m}/disembunyikan`, judul: "Panitia · Moderasi, Disembunyikan", komponen: ModerasiDisembunyikan, frame: "51101" },
  { ...dasar, pola: `${m}/disembunyikan-ada-komentar`, judul: "Panitia · Moderasi, Disembunyikan ada komentar", komponen: ModerasiDisembunyikanAdaKomentar, frame: "108531" },
  { ...dasar, pola: `${m}/sembunyikan`, judul: "Panitia · Moderasi, sembunyikan foto (sheet)", komponen: ModerasiSembunyikan, frame: "51173" },
  { ...dasar, pola: `${m}/sembunyikan-komentar`, judul: "Panitia · Moderasi, sembunyikan komentar (sheet)", komponen: ModerasiSembunyikanKomentar, frame: "108389" },
  { ...dasar, pola: `${m}/hapus-foto`, judul: "Panitia · Moderasi, hapus foto (sheet)", komponen: ModerasiHapusFoto, frame: "51246" },
  { ...dasar, pola: `${m}/hapus-komentar`, judul: "Panitia · Moderasi, hapus komentar (sheet)", komponen: ModerasiHapusKomentar, frame: "108603" },
  { ...dasar, pola: `${m}/detail-foto`, judul: "Panitia · Moderasi, detail foto (sheet)", komponen: ModerasiDetailFoto, frame: "51322" },
  { ...dasar, pola: `${m}/foto-disembunyikan`, judul: "Panitia · Moderasi, foto disembunyikan (toast)", komponen: ModerasiFotoDisembunyikan, frame: "51386" },
  { ...dasar, pola: `${m}/kosong-dilaporkan`, judul: "Panitia · Moderasi, kosong Dilaporkan", komponen: ModerasiKosongDilaporkan, frame: "51443" },
  { ...dasar, pola: `${m}/kosong-disembunyikan`, judul: "Panitia · Moderasi, kosong Disembunyikan", komponen: ModerasiKosongDisembunyikan, frame: "51487" },
  { ...dasar, pola: `${m}/memuat`, judul: "Panitia · Moderasi, memuat", komponen: ModerasiMemuat, frame: "51531" },
  { ...dasar, pola: `${m}/offline`, judul: "Panitia · Moderasi, offline", komponen: ModerasiOffline, frame: "51588" },
  { ...dasar, pola: `${m}/ditangani-lain`, judul: "Panitia · Moderasi, ditangani panitia lain", komponen: ModerasiDitanganiLain, frame: "51661" },
];
