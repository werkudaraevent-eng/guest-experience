import type { EntriAdmin } from "../../tipe";
import { KelompokAdmin } from "./KelompokAdmin";
import { KelompokBagi } from "./KelompokBagi";
import { KelompokImpor } from "./KelompokImpor";
import { MisiKelompok, MisiMandiri } from "./MisiDaftar";
import { MisiPengaturan } from "./MisiPengaturan";
import { MisiPeringkat } from "./MisiPeringkat";
import { MisiSemuaBukti } from "./MisiSemuaBukti";
import { MisiTinjauan } from "./MisiTinjauan";

/** Bagian registri admin untuk subfolder misi-kelompok. Digabung di ../registri.ts. Satu entri per frame desain. */
export const LAYAR_MISI_KELOMPOK: EntriAdmin[] = [
  // Misi, halaman desain 34
  { pola: "misi", judul: "Misi · Daftar", komponen: MisiKelompok, frame: "63949", menu: { grup: "UNTUK PESERTA", label: "Misi" } },
  { pola: "misi/mandiri", judul: "Misi · Daftar misi mandiri", komponen: MisiMandiri, frame: "120118" },
  { pola: "misi", judul: "Misi · Kosong", komponen: MisiKelompok, frame: "99701", contoh: "misi?keadaan=kosong" },
  { pola: "misi", judul: "Misi · Hapus misi", komponen: MisiKelompok, frame: "99334", contoh: "misi?keadaan=hapus" },
  { pola: "misi", judul: "Misi · Ubah misi", komponen: MisiKelompok, frame: "64316", contoh: "misi?keadaan=ubah" },
  { pola: "misi", judul: "Misi · Ubah dengan lokasi dan jam", komponen: MisiKelompok, frame: "64615", contoh: "misi?keadaan=ubah-lokasi" },
  { pola: "misi/tinjauan", judul: "Misi · Tinjauan", komponen: MisiTinjauan, frame: "64948" },
  { pola: "misi/tinjauan", judul: "Misi · Tolak dengan alasan", komponen: MisiTinjauan, frame: "65063", contoh: "misi/tinjauan?keadaan=tolak" },
  { pola: "misi/tinjauan", judul: "Misi · Tinjauan kosong", komponen: MisiTinjauan, frame: "65183", contoh: "misi/tinjauan?keadaan=kosong" },
  { pola: "misi/semua-bukti", judul: "Misi · Semua bukti", komponen: MisiSemuaBukti, frame: "65236" },
  { pola: "misi/peringkat", judul: "Misi · Peringkat dan poin", komponen: MisiPeringkat, frame: "65372" },
  { pola: "misi/pengaturan", judul: "Misi · Pengaturan", komponen: MisiPengaturan, frame: "65512" },
  { pola: "misi/pengaturan", judul: "Misi · Menunggu pembaruan sistem", komponen: MisiPengaturan, frame: "65584", contoh: "misi/pengaturan?keadaan=menunggu-sistem" },

  // Kelompok (bagian admin), halaman desain 18
  { pola: "kelompok", judul: "Kelompok · Tabel dan panel", komponen: KelompokAdmin, frame: "21189", menu: { grup: "UNTUK PESERTA", label: "Kelompok" } },
  { pola: "kelompok", judul: "Kelompok · Pindahkan satu orang", komponen: KelompokAdmin, frame: "21436", contoh: "kelompok?keadaan=pindah-satu" },
  { pola: "kelompok", judul: "Kelompok · Seret dan lepas", komponen: KelompokAdmin, frame: "21720", contoh: "kelompok?keadaan=seret" },
  { pola: "kelompok", judul: "Kelompok · Pindah massal", komponen: KelompokAdmin, frame: "21977", contoh: "kelompok?keadaan=pindah-massal" },
  { pola: "kelompok/impor", judul: "Kelompok · Impor kelompok", komponen: KelompokImpor, frame: "22257" },
  { pola: "kelompok", judul: "Kelompok · Galat nama kembar dan ukuran", komponen: KelompokAdmin, frame: "22348", contoh: "kelompok?keadaan=galat" },
  { pola: "kelompok", judul: "Kelompok · Memuat", komponen: KelompokAdmin, frame: "22594", contoh: "kelompok?keadaan=memuat" },
  { pola: "kelompok", judul: "Kelompok · Simpan berhasil", komponen: KelompokAdmin, frame: "22702", contoh: "kelompok?keadaan=berhasil" },
  { pola: "kelompok", judul: "Kelompok · Belum ada kelompok", komponen: KelompokAdmin, frame: "22953", contoh: "kelompok?keadaan=kosong" },
  { pola: "kelompok/bagi", judul: "Kelompok · Bagi kelompok, dasar dan pratinjau", komponen: KelompokBagi, frame: "73201" },
  { pola: "kelompok/bagi", judul: "Kelompok · Bagi kelompok, konfirmasi terbitkan", komponen: KelompokBagi, frame: "73404", contoh: "kelompok/bagi?keadaan=terbitkan" },
];
