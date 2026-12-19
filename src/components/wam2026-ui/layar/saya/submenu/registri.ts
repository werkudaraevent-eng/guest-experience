import type { EntriLayar } from "../../tipe";
import { RUTE } from "../../rute";
import { Bantuan } from "./Bantuan";
import {
  Kamar, KamarBantuan, KamarBantuanTanpaNomor, KamarBelum, KamarMemuat, KamarOffline,
  KamarProfil, KamarProfilBelum, KamarProfilGagal, KamarProfilMemuat,
} from "./Kamar";
import {
  DaftarPanduan, PanduanBelumAdaPanitia, PanduanDenahVenue, PanduanDressCode,
  PanduanHotelFasilitas, PanduanMenunggu, PanduanOffline, PanduanTataTertib,
} from "./Panduan";
import {
  Perjalanan, PerjalananBelum, PerjalananHubungi, PerjalananKumpulBerubah, PerjalananMemuat,
  PerjalananOffline, PerjalananPulang,
} from "./Perjalanan";

/** Registri bagian submenu area saya (desain 15). Entri berpola literal (keadaan) diletakkan sebelum entri berparam. */
const P = ["peserta"] as EntriLayar["peran"];
const e = (pola: string, judul: string, komponen: EntriLayar["komponen"], frame: string): EntriLayar => ({ pola, judul, peran: P, tab: "saya", komponen, frame });

export const LAYAR_SUBMENU: EntriLayar[] = [
  e(RUTE.kamar, "Kamar", Kamar, "34958"),
  e(`${RUTE.kamar}/belum-diterbitkan`, "Kamar · Belum diterbitkan", KamarBelum, "35029"),
  e(`${RUTE.kamar}/memuat`, "Kamar · Memuat", KamarMemuat, "35068"),
  e(`${RUTE.kamar}/offline`, "Kamar · Offline", KamarOffline, "35119"),
  e(`${RUTE.kamar}/profil-teman`, "Kamar · Profil teman · Terisi", KamarProfil, "35194"),
  e(`${RUTE.kamar}/profil-teman-memuat`, "Kamar · Profil teman · Memuat", KamarProfilMemuat, "35299"),
  e(`${RUTE.kamar}/profil-teman-gagal`, "Kamar · Profil teman · Gagal", KamarProfilGagal, "35399"),
  e(`${RUTE.kamar}/profil-teman-belum-mengisi`, "Kamar · Profil teman · Belum mengisi", KamarProfilBelum, "35490"),
  e(`${RUTE.kamar}/bantuan`, "Kamar · Bantuan kamar", KamarBantuan, "35582"),
  e(`${RUTE.kamar}/bantuan-nomor-belum-ada`, "Kamar · Bantuan kamar · Nomor belum ada", KamarBantuanTanpaNomor, "35680"),

  e(RUTE.perjalanan, "Perjalanan · Berangkat", Perjalanan, "35771"),
  e(`${RUTE.perjalanan}/pulang`, "Perjalanan · Pulang", PerjalananPulang, "35882"),
  e(`${RUTE.perjalanan}/belum-diisi`, "Perjalanan · Belum diisi", PerjalananBelum, "35980"),
  e(`${RUTE.perjalanan}/kumpul-berubah`, "Perjalanan · Jam kumpul berubah", PerjalananKumpulBerubah, "36019"),
  e(`${RUTE.perjalanan}/memuat`, "Perjalanan · Memuat", PerjalananMemuat, "36134"),
  e(`${RUTE.perjalanan}/offline`, "Perjalanan · Offline", PerjalananOffline, "36186"),
  e(`${RUTE.perjalanan}/hubungi`, "Perjalanan · Hubungi koordinator", PerjalananHubungi, "36301"),

  e(RUTE.panduan, "Panduan · Daftar", DaftarPanduan, "36440"),
  e(`${RUTE.panduan}/belum-ada-panitia`, "Panduan · Belum ada panduan panitia", PanduanBelumAdaPanitia, "36652"),
  e(`${RUTE.panduan}/offline`, "Panduan · Offline", PanduanOffline, "36696"),
  e(`${RUTE.panduan}/menunggu`, "Panduan · Menunggu pembaruan", PanduanMenunggu, "36789"),
  e(`${RUTE.panduan}/denah-venue`, "Panduan · Denah venue", PanduanDenahVenue, "36519"),
  e(`${RUTE.panduan}/hotel-fasilitas`, "Panduan · Hotel dan fasilitas", PanduanHotelFasilitas, "36554"),
  e(`${RUTE.panduan}/dress-code`, "Panduan · Dress code", PanduanDressCode, "36586"),
  e(`${RUTE.panduan}/tata-tertib`, "Panduan · Tata tertib", PanduanTataTertib, "36618"),

  e(RUTE.bantuan, "Bantuan", Bantuan, "36823"),
];
