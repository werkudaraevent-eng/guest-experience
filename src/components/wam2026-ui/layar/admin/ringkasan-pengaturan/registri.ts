import type { EntriAdmin } from "../../tipe";
import { Fotografer } from "./Fotografer";
import { FotograferDetail } from "./FotograferDetail";
import { JejakKarbon, KarbonBerangkatSendiri, KarbonPengaturan } from "./JejakKarbon";
import { Pengaturan } from "./Pengaturan";
import { PetaSekitarHotel } from "./PetaSekitarHotel";
import { Ringkasan } from "./Ringkasan";

/**
 * Bagian registri admin untuk subfolder ringkasan-pengaturan (desain halaman 33). Digabung di ../registri.ts.
 * Satu entri per frame desain; entri pertama tiap pola adalah keadaan normal.
 * Pengaturan tidak punya tab di desain: Modul dan Tema dan KV adalah bagian di halaman yang sama (#modul, #tema).
 * Jejak karbon tidak punya item menu samping di desain, jadi entrinya tanpa `menu`.
 */
export const LAYAR_RINGKASAN_PENGATURAN: EntriAdmin[] = [
  // Ringkasan
  { pola: "ringkasan", judul: "Ringkasan · Normal", komponen: Ringkasan, frame: "57349", menu: { grup: "IKHTISAR", label: "Ringkasan" } },
  { pola: "ringkasan", judul: "Ringkasan · Belum ada acara", komponen: Ringkasan, frame: "57548", contoh: "ringkasan?keadaan=belum-ada-acara" },

  // Pengaturan
  { pola: "pengaturan", judul: "Pengaturan · Mode dan penguji", komponen: Pengaturan, frame: "57747", menu: { grup: "PERSIAPAN", label: "Pengaturan" } },
  { pola: "pengaturan", judul: "Pengaturan · Modul", komponen: Pengaturan, frame: "57874", contoh: "pengaturan#modul" },
  { pola: "pengaturan", judul: "Pengaturan · Modul diubah", komponen: Pengaturan, frame: "57990", contoh: "pengaturan?keadaan=modul-diubah#modul" },
  { pola: "pengaturan", judul: "Pengaturan · Tema dan KV", komponen: Pengaturan, frame: "58114", contoh: "pengaturan#tema" },

  // Fotografer
  { pola: "fotografer", judul: "Fotografer · Daftar", komponen: Fotografer, frame: "56427", menu: { grup: "UNTUK PESERTA", label: "Fotografer" } },
  { pola: "fotografer", judul: "Fotografer · Tambah", komponen: Fotografer, frame: "56573", contoh: "fotografer?keadaan=tambah" },
  { pola: "fotografer", judul: "Fotografer · Tautan unggah", komponen: Fotografer, frame: "56756", contoh: "fotografer?keadaan=tautan" },
  { pola: "fotografer/:id", judul: "Fotografer · Detail", komponen: FotograferDetail, frame: "56931", contoh: "fotografer/rizky" },
  { pola: "fotografer", judul: "Fotografer · Cabut tautan", komponen: Fotografer, frame: "57148", contoh: "fotografer?keadaan=cabut" },
  { pola: "fotografer", judul: "Fotografer · Kosong", komponen: Fotografer, frame: "57304", contoh: "fotografer?keadaan=kosong" },

  // Peta sekitar hotel
  { pola: "peta-sekitar-hotel", judul: "Peta sekitar hotel · Daftar", komponen: PetaSekitarHotel, frame: "58219", menu: { grup: "UNTUK PESERTA", label: "Peta sekitar hotel" } },
  { pola: "peta-sekitar-hotel", judul: "Peta sekitar hotel · Tambah titik", komponen: PetaSekitarHotel, frame: "58423", contoh: "peta-sekitar-hotel?keadaan=tambah" },
  { pola: "peta-sekitar-hotel", judul: "Peta sekitar hotel · Titik di luar 3 km", komponen: PetaSekitarHotel, frame: "58689", contoh: "peta-sekitar-hotel?keadaan=luar-3-km" },

  // Jejak karbon (tanpa menu samping)
  { pola: "jejak-karbon", judul: "Jejak karbon · Ringkasan", komponen: JejakKarbon, frame: "59077" },
  { pola: "jejak-karbon/berangkat-sendiri", judul: "Jejak karbon · Berangkat sendiri", komponen: KarbonBerangkatSendiri, frame: "59206", contoh: "jejak-karbon/berangkat-sendiri?keadaan=kembalikan" },
  { pola: "jejak-karbon/pengaturan-acara", judul: "Jejak karbon · Pengaturan acara", komponen: KarbonPengaturan, frame: "59318" },
  { pola: "jejak-karbon", judul: "Jejak karbon · Memuat", komponen: JejakKarbon, frame: "59499", contoh: "jejak-karbon?keadaan=memuat" },
  { pola: "jejak-karbon", judul: "Jejak karbon · Belum diatur", komponen: JejakKarbon, frame: "59549", contoh: "jejak-karbon?keadaan=belum-diatur" },
];
