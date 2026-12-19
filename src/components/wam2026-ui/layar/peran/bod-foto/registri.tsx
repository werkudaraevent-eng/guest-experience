import type { EntriLayar } from "../../tipe";
import { BerandaBod } from "./BerandaBod";
import { DataBod, DataBodMemuat, DataBodOffline } from "./DataBod";
import { KarbonAcara } from "./KarbonAcara";
import { KehadiranSesi } from "./KehadiranSesi";
import { KuesionerBod, KuesionerKosong } from "./KuesionerBod";
import { MbtiBod } from "./MbtiBod";
import {
  PortalDesktop, PortalFotoDibuka, PortalFotomu, PortalGagal, PortalHapusFoto, PortalMasuk, PortalMemuat, PortalMengunggah,
  PortalOffline, PortalPilihAlbum, PortalSelesai, PortalTautanMati,
} from "./Portal";
import { ProfilPeserta } from "./ProfilPeserta";
import { ProfilSatu } from "./ProfilSatu";
import { SkorPerGame } from "./SkorPerGame";

/** Registri sub-area bod-foto: halaman 32 BOD dan halaman 33 Fotografer (bagian HP dan desktop portal). */
const bod = (pola: string, judul: string, frame: string, komponen: EntriLayar["komponen"], tab: EntriLayar["tab"] = "saya", contoh?: string): EntriLayar => ({
  pola, judul: `BOD · ${judul}`, peran: ["bod"], tab, komponen, frame, keadaan: "hari-3", ...(contoh ? { contoh } : {}),
});
// Portal dibuka lewat tautan sebelum dan selama acara; contoh frame memakai sesi Hari 1 (Selasa, 5 Jan).
const foto = (pola: string, judul: string, frame: string, komponen: EntriLayar["komponen"]): EntriLayar => ({
  pola, judul: `Fotografer · ${judul}`, peran: ["fotografer"], tab: null, komponen, frame, keadaan: "hari-1",
});

export const LAYAR_BOD_FOTO: EntriLayar[] = [
  bod("", "Beranda", "84616", BerandaBod, "beranda"),
  bod("bod/data", "Data BOD", "84724", () => <DataBod />),
  bod("bod/data/memuat", "Data BOD, memuat", "85653", DataBodMemuat),
  bod("bod/data/offline", "Data BOD, offline", "85709", DataBodOffline),
  bod("bod/skor", "Skor per game, langsung", "84837", SkorPerGame),
  bod("bod/kehadiran", "Kehadiran per sesi", "84981", KehadiranSesi),
  bod("bod/kuesioner", "Kuesioner peserta, ringkasan", "85060", () => <KuesionerBod />),
  bod("bod/kuesioner/kosong", "Kuesioner, data belum masuk", "85821", KuesionerKosong),
  bod("bod/mbti", "MBTI, sebaran", "85158", MbtiBod),
  bod("bod/profil", "Profil peserta, per kelompok", "85313", ProfilPeserta),
  bod("bod/profil/:id", "Profil satu peserta", "85453", ProfilSatu, "saya", "bod/profil/sari"),
  bod("bod/jejak-karbon", "Jejak karbon acara, total", "85549", KarbonAcara),

  foto("", "Portal, masuk lewat tautan", "55872", PortalMasuk),
  foto("fotografer/pilih-album", "Pilih album", "55913", PortalPilihAlbum),
  foto("fotografer/mengunggah", "Mengunggah", "55987", PortalMengunggah),
  foto("fotografer/selesai", "Selesai dikirim", "56061", PortalSelesai),
  foto("fotografer/gagal", "Ada yang gagal", "56117", PortalGagal),
  foto("fotografer/fotomu", "Fotomu", "56179", PortalFotomu),
  foto("fotografer/fotomu/foto", "Foto dibuka", "56225", PortalFotoDibuka),
  foto("fotografer/fotomu/hapus", "Hapus foto", "56287", PortalHapusFoto),
  foto("fotografer/fotomu/memuat", "Memuat daftar", "56345", PortalMemuat),
  foto("fotografer/offline", "Offline", "56376", PortalOffline),
  foto("fotografer/tautan-tidak-berlaku", "Tautan tidak berlaku", "56418", PortalTautanMati),
  foto("fotografer/desktop", "Portal, desktop 1024", "58955", PortalDesktop),
];
