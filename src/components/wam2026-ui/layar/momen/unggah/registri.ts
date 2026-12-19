import type { EntriLayar } from "../../tipe";
import { EditorBeberapa, EditorDitandai, EditorTag } from "./Editor";
import { FotoBaruAndroid, FotoBaruGaleri, FotoBaruIphone, FotoBaruKeterangan, FotoBaruTidakBisa } from "./FotoBaru";
import { Fotoku } from "./Fotoku";
import { KameraDibatalkan, KameraDitolak, KameraGaleri, KameraOffline, KameraSiap } from "./Kamera";
import { PemandangFoto, PemandangGagal, PemandangMemuat } from "./Pemandang";

/** Unggah foto (area momen): kamera, Foto baru, editor, Tag orang, Fotoku, pemandang foto. */
export const LAYAR_UNGGAH: EntriLayar[] = [
  { pola: "momen/kamera", judul: "Kamera · siap, Galeri HP mati", peran: ["peserta"], tab: null, komponen: KameraSiap, frame: "13660", keadaan: "hari-1" },
  { pola: "momen/kamera/galeri-hp", judul: "Kamera · Galeri HP aktif", peran: ["peserta"], tab: null, komponen: KameraGaleri, frame: "13682", keadaan: "hari-1" },
  { pola: "momen/kamera/ditolak", judul: "Kamera · belum diizinkan", peran: ["peserta"], tab: null, komponen: KameraDitolak, frame: "13704", keadaan: "hari-1" },
  { pola: "momen/kamera/dibatalkan", judul: "Kamera · foto dibatalkan", peran: ["peserta"], tab: null, komponen: KameraDibatalkan, frame: "45438", keadaan: "hari-1" },
  { pola: "momen/kamera/offline", judul: "Kamera · offline, foto antre", peran: ["peserta"], tab: null, komponen: KameraOffline, frame: "45505", keadaan: "hari-1" },
  { pola: "momen/foto-baru", judul: "Foto baru · Galeri HP aktif", peran: ["peserta"], tab: null, komponen: FotoBaruGaleri, frame: "13419", keadaan: "hari-1" },
  { pola: "momen/foto-baru/keterangan", judul: "Foto baru · keterangan diisi", peran: ["peserta"], tab: null, komponen: FotoBaruKeterangan, frame: "122842", keadaan: "hari-1" },
  { pola: "momen/foto-baru/galeri-android", judul: "Foto baru · sheet Galeri HP (Android)", peran: ["peserta"], tab: null, komponen: FotoBaruAndroid, frame: "13467", keadaan: "hari-1" },
  { pola: "momen/foto-baru/galeri-iphone", judul: "Foto baru · sheet Galeri HP (iPhone)", peran: ["peserta"], tab: null, komponen: FotoBaruIphone, frame: "13571", keadaan: "hari-1" },
  { pola: "momen/foto-baru/tidak-bisa-simpan", judul: "Foto baru · HP tidak bisa menyimpan salinan asli", peran: ["peserta"], tab: null, komponen: FotoBaruTidakBisa, frame: "14462", keadaan: "hari-1" },
  { pola: "momen/editor", judul: "Editor · beberapa foto", peran: ["peserta"], tab: null, komponen: EditorBeberapa, frame: "44997", keadaan: "hari-1" },
  { pola: "momen/editor/ditandai", judul: "Editor · orang ditandai", peran: ["peserta"], tab: null, komponen: EditorDitandai, frame: "45065", keadaan: "hari-1" },
  { pola: "momen/editor/tag", judul: "Editor · Tag orang, daftar terbuka", peran: ["peserta"], tab: null, komponen: EditorTag, frame: "45114", keadaan: "hari-1" },
  { pola: "momen/fotoku", judul: "Galeri · Mozaik dan Fotoku", peran: ["peserta"], tab: "momen", komponen: Fotoku, frame: "45235", keadaan: "hari-1" },
  { pola: "momen/pemandang/memuat", judul: "Pemandang foto · memuat", peran: ["peserta"], tab: null, komponen: PemandangMemuat, frame: "45296", keadaan: "hari-1" },
  { pola: "momen/pemandang/gagal", judul: "Pemandang foto · gagal dimuat", peran: ["peserta"], tab: null, komponen: PemandangGagal, frame: "45311", keadaan: "hari-1" },
  { pola: "momen/foto/:id", judul: "Pemandang foto · simpan satu foto", peran: ["peserta"], tab: null, komponen: PemandangFoto, frame: "14892", contoh: "momen/foto/sari-pemandang", keadaan: "hari-1" },
];

/** Pemandang lewat RUTE.pos (`momen/:id`). Ditaruh paling akhir di registri momen. */
export const LAYAR_POS: EntriLayar[] = [
  { pola: "momen/:id", judul: "Pemandang foto · pos Momen", peran: ["peserta"], tab: null, komponen: PemandangFoto, frame: "14892", contoh: "momen/rani-kereta", keadaan: "hari-1" },
];
