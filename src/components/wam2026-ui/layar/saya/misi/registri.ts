import { createElement, type ComponentType } from "react";
import type { EntriLayar, PropsLayar } from "../../tipe";
import { AturanMain } from "./AturanMain";
import { DaftarMisi } from "./DaftarMisi";
import { DariFoto } from "./DariFoto";
import { DetailMisi } from "./DetailMisi";
import { Kamera } from "./Kamera";
import { KeadaanLayar, type JenisKeadaan } from "./KeadaanLayar";
import { Periksa } from "./Periksa";
import { ProgresKelompok } from "./ProgresKelompok";
import { TandaiAnggota } from "./TandaiAnggota";
import type { KeadaanDaftar } from "./data-lokal";

/* Varian keadaan sebagai komponen tetap (registri butuh ComponentType<PropsLayar>). */
const daftar = (keadaan: KeadaanDaftar): ComponentType<PropsLayar> => {
  const K = (p: PropsLayar) => createElement(DaftarMisi, { ...p, keadaan });
  K.displayName = `DaftarMisi(${keadaan})`;
  return K;
};
const keadaanLayar = (jenis: JenisKeadaan): ComponentType<PropsLayar> => {
  const K = (p: PropsLayar) => createElement(KeadaanLayar, { ...p, jenis });
  K.displayName = `KeadaanMisi(${jenis})`;
  return K;
};
const MisiMandiri = (p: PropsLayar) => createElement(DaftarMisi, { ...p, tab: "mandiri" });
const DetailBelumDikirim = (p: PropsLayar) => createElement(DetailMisi, { ...p, idMisi: "foto-kelompok-lengkap", paksaBelum: true });
const DetailSate = (p: PropsLayar) => createElement(DetailMisi, { ...p, idMisi: "sate-pertama" });
const KameraKenyamanan = (p: PropsLayar) => createElement(Kamera, { ...p, idMisi: "foto-kelompok-lengkap", kenyamanan: true });
const TandaiSate = (p: PropsLayar) => createElement(TandaiAnggota, { ...p, idMisi: "sate-pertama" });
const TandaiTigaKelompok = (p: PropsLayar) => createElement(TandaiAnggota, { ...p, idMisi: "tiga-kelompok" });

const P = ["peserta"] as EntriLayar["peran"];

/**
 * Registri bagian misi area saya (halaman 19, peserta). Entri berpola literal (keadaan) diletakkan sebelum entri berparam.
 * Alur: daftar, kartu misi, Detail misi, Ambil foto, kamera tiruan, Tandai anggota, Periksa, Kirim, Foto terkirim.
 */
export const LAYAR_MISI: EntriLayar[] = [
  { pola: "saya/misi", judul: "Misi kelompok · Daftar misi", peran: P, tab: null, komponen: DaftarMisi, frame: "23111" },
  { pola: "saya/misi/mandiri", judul: "Misi mandiri · Daftar misi mandiri", peran: P, tab: null, komponen: MisiMandiri, frame: "119802" },
  { pola: "saya/misi/progres", judul: "Misi kelompok · Progres kelompok, peringkat terkunci", peran: P, tab: null, komponen: ProgresKelompok, frame: "23434" },
  { pola: "saya/misi/dari-foto", judul: "Misi kelompok · Dari fotomu dan dari foto kelompok", peran: P, tab: null, komponen: DariFoto, frame: "23379" },
  { pola: "saya/misi/aturan-main", judul: "Misi kelompok · Aturan main", peran: P, tab: null, komponen: AturanMain, frame: "24576" },
  { pola: "saya/misi/offline", judul: "Misi kelompok · Offline", peran: P, tab: null, komponen: daftar("offline"), frame: "23753" },
  { pola: "saya/misi/tanpa-kiriman", judul: "Misi kelompok · Kelompok tanpa kiriman", peran: P, tab: null, komponen: daftar("tanpa-kiriman"), frame: "23660" },
  { pola: "saya/misi/filter-kosong", judul: "Misi kelompok · Filter tanpa isi", peran: P, tab: null, komponen: daftar("filter-kosong"), frame: "37002" },
  { pola: "saya/misi/baru-pindah", judul: "Misi kelompok · Baru pindah kelompok", peran: P, tab: null, komponen: daftar("baru-pindah"), frame: "23583" },
  { pola: "saya/misi/tanpa-kelompok", judul: "Misi kelompok · Tanpa kelompok", peran: P, tab: null, komponen: keadaanLayar("tanpa-kelompok"), frame: "23566" },
  { pola: "saya/misi/kerja-bagus", judul: "Misi kelompok · Kerja bagus untuk pengirim", peran: P, tab: null, komponen: keadaanLayar("kerja-bagus"), frame: "34789" },
  { pola: "saya/misi/berhasil", judul: "Misi kelompok · Misi berhasil", peran: P, tab: null, komponen: keadaanLayar("berhasil"), frame: "34768" },
  { pola: "saya/misi/terkirim", judul: "Misi kelompok · Foto terkirim", peran: P, tab: null, komponen: keadaanLayar("terkirim"), frame: "34747" },
  { pola: "saya/misi/peringkat", judul: "Misi kelompok · Peringkat belum dibuka", peran: P, tab: null, komponen: keadaanLayar("peringkat"), frame: "34726" },
  { pola: "saya/misi/galat", judul: "Misi kelompok · Misi belum bisa dimuat", peran: P, tab: null, komponen: keadaanLayar("galat"), frame: "34705" },
  { pola: "saya/misi/sinyal-lemah", judul: "Misi kelompok · Sinyal sedang lemah", peran: P, tab: null, komponen: keadaanLayar("sinyal-lemah"), frame: "34684" },
  { pola: "saya/misi/belum-dibuka", judul: "Misi kelompok · Misi belum dibuka", peran: P, tab: null, komponen: keadaanLayar("belum-dibuka"), frame: "34663" },
  { pola: "saya/misi/belum-dikirim", judul: "Misi kelompok · Detail belum dikirim", peran: P, tab: null, komponen: DetailBelumDikirim, frame: "24350" },
  { pola: "saya/misi/sate-pertama", judul: "Misi kelompok · Detail dikirim anggota lain", peran: P, tab: null, komponen: DetailSate, frame: "24630" },
  { pola: "saya/misi/:id", judul: "Misi kelompok · Detail misi (ditolak)", peran: P, tab: null, komponen: DetailMisi, frame: "24425", contoh: "saya/misi/tiga-kelompok" },
  // Empat segmen: literal dulu, lalu berparam.
  { pola: "saya/misi/foto-kelompok-lengkap/kenyamanan", judul: "Misi kelompok · Kamera, soal foto dan kenyamanan", peran: P, tab: null, komponen: KameraKenyamanan, frame: "34578" },
  { pola: "saya/misi/sate-pertama/tandai", judul: "Misi kelompok · Tandai anggota, teman sekelompok", peran: P, tab: null, komponen: TandaiSate, frame: "34514" },
  { pola: "saya/misi/tiga-kelompok/tandai", judul: "Misi kelompok · Tandai anggota, kelompok lain", peran: P, tab: null, komponen: TandaiTigaKelompok, frame: "24780" },
  { pola: "saya/misi/:id/kamera", judul: "Misi kelompok · Kamera", peran: P, tab: null, komponen: Kamera, frame: "24504", contoh: "saya/misi/foto-kelompok-lengkap/kamera" },
  { pola: "saya/misi/:id/tandai", judul: "Misi kelompok · Tandai anggota, kelompok penuh", peran: P, tab: null, komponen: TandaiAnggota, frame: "24709", contoh: "saya/misi/foto-kelompok-lengkap/tandai" },
  { pola: "saya/misi/:id/periksa", judul: "Misi kelompok · Periksa sebelum kirim", peran: P, tab: null, komponen: Periksa, frame: "24522", contoh: "saya/misi/foto-kelompok-lengkap/periksa" },
];
