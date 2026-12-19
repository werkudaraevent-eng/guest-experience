import type { EntriAdmin } from "../../tipe";
import { InfoAcara } from "./InfoAcara";
import { Kamar } from "./Kamar";
import { Panduan } from "./Panduan";
import { PanitiaIntern, PanitiaWam } from "./PanitiaWam";
import { Perjalanan } from "./Perjalanan";
import { PermintaanReset } from "./PermintaanReset";
import { Rundown } from "./Rundown";

/** Bagian registri admin untuk subfolder isi-acara (desain 34). Digabung di ../registri.ts. */
export const LAYAR_ISI_ACARA: EntriAdmin[] = [
  // Panitia WAM
  { pola: "panitia-wam", judul: "Panitia WAM · Daftar", komponen: PanitiaWam, frame: "59668", menu: { grup: "PERSIAPAN", label: "Panitia WAM" } },
  { pola: "panitia-wam", judul: "Panitia WAM · Ubah seksi", komponen: PanitiaWam, frame: "59805", contoh: "panitia-wam?keadaan=ubah-seksi" },
  { pola: "panitia-wam", judul: "Panitia WAM · BOD ditolak", komponen: PanitiaWam, frame: "59951", contoh: "panitia-wam?keadaan=bod-ditolak" },
  { pola: "panitia-wam", judul: "Panitia WAM · Kosong", komponen: PanitiaWam, frame: "60071", contoh: "panitia-wam?keadaan=kosong" },
  { pola: "panitia-wam/permintaan-reset", judul: "Panitia WAM · Permintaan reset", komponen: PermintaanReset, frame: "87640" },
  { pola: "panitia-wam/permintaan-reset", judul: "Panitia WAM · Konfirmasi atur ulang password", komponen: PermintaanReset, frame: "87906", contoh: "panitia-wam/permintaan-reset?keadaan=konfirmasi" },
  { pola: "panitia-wam/permintaan-reset", judul: "Panitia WAM · Reset selesai", komponen: PermintaanReset, frame: "88182", contoh: "panitia-wam/permintaan-reset?keadaan=selesai" },
  { pola: "panitia-wam/permintaan-reset", judul: "Panitia WAM · Permintaan reset kosong", komponen: PermintaanReset, frame: "88446", contoh: "panitia-wam/permintaan-reset?keadaan=kosong" },
  { pola: "panitia-wam/intern", judul: "Panitia WAM · Peran Intern dan izin skor (DRAF izin)", komponen: PanitiaIntern, frame: "83872" },
  { pola: "panitia-wam/intern", judul: "Panitia WAM · Izin skor intern dinyalakan (DRAF izin)", komponen: PanitiaIntern, frame: "84047", contoh: "panitia-wam/intern?keadaan=izin-nyala" },

  // Isi acara → Rundown
  { pola: "isi-acara", judul: "Rundown · Sesi per hari", komponen: Rundown, frame: "60150", menu: { grup: "UNTUK PESERTA", label: "Isi acara" } },
  { pola: "isi-acara", judul: "Rundown · Tambah sesi", komponen: Rundown, frame: "60400", contoh: "isi-acara?keadaan=tambah" },
  { pola: "isi-acara", judul: "Rundown · Ubah jam dan kabari", komponen: Rundown, frame: "60785", contoh: "isi-acara?keadaan=ubah" },
  { pola: "isi-acara", judul: "Rundown · Impor dari Excel", komponen: Rundown, frame: "61090", contoh: "isi-acara?keadaan=impor" },
  { pola: "isi-acara", judul: "Rundown · Geser jam", komponen: Rundown, frame: "61414", contoh: "isi-acara?keadaan=geser" },
  { pola: "isi-acara", judul: "Rundown · Ceklis persiapan", komponen: Rundown, frame: "61743", contoh: "isi-acara?keadaan=ceklis" },

  // Isi acara → Kamar
  { pola: "isi-acara/kamar", judul: "Kamar · Daftar", komponen: Kamar, frame: "62110" },
  { pola: "isi-acara/kamar", judul: "Kamar · Mengubah catatan", komponen: Kamar, frame: "62255", contoh: "isi-acara/kamar?keadaan=mengubah" },
  { pola: "isi-acara/kamar", judul: "Kamar · Belum terbit dari HR", komponen: Kamar, frame: "62406", contoh: "isi-acara/kamar?keadaan=belum-terbit" },

  // Isi acara → Perjalanan
  { pola: "isi-acara/perjalanan", judul: "Perjalanan · Daftar", komponen: Perjalanan, frame: "62466" },
  { pola: "isi-acara/perjalanan", judul: "Perjalanan · Tambah langkah", komponen: Perjalanan, frame: "62653", contoh: "isi-acara/perjalanan?keadaan=tambah" },
  { pola: "isi-acara/perjalanan", judul: "Perjalanan · Kursi", komponen: Perjalanan, frame: "62956", contoh: "isi-acara/perjalanan?keadaan=kursi" },

  // Isi acara → Panduan
  { pola: "isi-acara/panduan", judul: "Panduan · Daftar", komponen: Panduan, frame: "63225" },
  { pola: "isi-acara/panduan", judul: "Panduan · Ubah panduan", komponen: Panduan, frame: "63339", contoh: "isi-acara/panduan?keadaan=ubah" },
  { pola: "isi-acara/panduan", judul: "Panduan · Kosong", komponen: Panduan, frame: "63515", contoh: "isi-acara/panduan?keadaan=kosong" },

  // Isi acara → Info acara
  { pola: "isi-acara/info-acara", judul: "Info acara · Tersimpan", komponen: InfoAcara, frame: "63574", contoh: "isi-acara/info-acara?keadaan=tersimpan" },
  { pola: "isi-acara/info-acara", judul: "Info acara · Galat isian", komponen: InfoAcara, frame: "63761", contoh: "isi-acara/info-acara?keadaan=galat" },
];
