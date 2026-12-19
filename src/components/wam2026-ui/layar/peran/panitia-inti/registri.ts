import type { EntriLayar } from "../../tipe";
import { RP } from "../bersama/rute-peran";
import { BerandaPanitia } from "./BerandaPanitia";
import { GameDanMisi } from "./GameDanMisi";
import { BukanPanitia, Hub, HubMemuatLayar, HubOffline, HubSepi } from "./HubPanitia";
import {
  RundownAlasan, RundownBatalkan, RundownBentrok, RundownDiubahOrangLain, RundownHari2, RundownKosong, RundownMemuatLayar, RundownMenuSesi,
  RundownOffline, RundownPindahTempat, RundownRiwayat, RundownSelesaiBesok, RundownTersimpan, RundownUbahJam,
} from "./Rundown";

/** Registri sub-area panitia-inti (desain 29 Alat panitia). Diisi agen sub-area ini saja. */
const P = ["panitia"] as EntriLayar["peran"];
const H2 = "hari-2" as const;

export const LAYAR_PANITIA_INTI: EntriLayar[] = [
  { pola: RP.beranda, judul: "Beranda · Panitia", peran: P, tab: "beranda", komponen: BerandaPanitia, frame: "85978", keadaan: H2 },
  { pola: RP.hub, judul: "Panitia · Hub", peran: P, tab: "saya", komponen: Hub, frame: "47681", keadaan: H2 },
  { pola: `${RP.hub}/sepi`, judul: "Panitia · Hub sepi, tanpa yang berjalan", peran: P, tab: "saya", komponen: HubSepi, frame: "47802", keadaan: H2 },
  { pola: `${RP.hub}/memuat`, judul: "Panitia · Hub memuat", peran: P, tab: "saya", komponen: HubMemuatLayar, frame: "47883", keadaan: H2 },
  { pola: `${RP.hub}/offline`, judul: "Panitia · Hub offline", peran: P, tab: "saya", komponen: HubOffline, frame: "47922", keadaan: H2 },
  { pola: `${RP.hub}/bukan`, judul: "Panitia · Bukan panitia, halaman tidak ditemukan", peran: ["peserta"], tab: "beranda", komponen: BukanPanitia, frame: "48047", keadaan: H2 },
  { pola: RP.gameMisi, judul: "Panitia · Game dan misi", peran: P, tab: "saya", komponen: GameDanMisi, frame: "124033", keadaan: H2 },
  { pola: RP.rundown, judul: "Rundown live · Hari 2", peran: P, tab: "saya", komponen: RundownHari2, frame: "48081", keadaan: H2 },
  { pola: `${RP.rundown}/menu-sesi`, judul: "Rundown live · Menu sesi, sheet", peran: P, tab: "saya", komponen: RundownMenuSesi, frame: "48201", keadaan: H2 },
  { pola: `${RP.rundown}/pindah-tempat`, judul: "Rundown live · Pindah tempat, sheet", peran: P, tab: "saya", komponen: RundownPindahTempat, frame: "54612", keadaan: H2 },
  { pola: `${RP.rundown}/ubah-jam`, judul: "Ubah jam · Sesi berikutnya ikut bergeser", peran: P, tab: "saya", komponen: RundownUbahJam, frame: "48317", keadaan: H2 },
  { pola: `${RP.rundown}/ubah-jam/alasan`, judul: "Ubah jam · Alasan dan pratinjau notifikasi, sheet", peran: P, tab: "saya", komponen: RundownAlasan, frame: "54833", keadaan: H2 },
  { pola: `${RP.rundown}/ubah-jam/bentrok`, judul: "Ubah jam · Bentrok", peran: P, tab: "saya", komponen: RundownBentrok, frame: "48465", keadaan: H2 },
  { pola: `${RP.rundown}/ubah-jam/diubah-orang-lain`, judul: "Ubah jam · Sesi diubah orang lain", peran: P, tab: "saya", komponen: RundownDiubahOrangLain, frame: "48609", keadaan: H2 },
  { pola: `${RP.rundown}/tersimpan`, judul: "Rundown live · Jadwal tersimpan", peran: P, tab: "saya", komponen: RundownTersimpan, frame: "48762", keadaan: H2 },
  { pola: `${RP.rundown}/riwayat`, judul: "Rundown live · Riwayat perubahan, sheet", peran: P, tab: "saya", komponen: RundownRiwayat, frame: "48894", keadaan: H2 },
  { pola: `${RP.rundown}/batalkan`, judul: "Rundown live · Batalkan sesi, konfirmasi", peran: P, tab: "saya", komponen: RundownBatalkan, frame: "49025", keadaan: H2 },
  { pola: `${RP.rundown}/selesai-besok`, judul: "Rundown live · Selesai keesokan harinya, konfirmasi", peran: P, tab: "saya", komponen: RundownSelesaiBesok, frame: "54728", keadaan: H2 },
  { pola: `${RP.rundown}/offline`, judul: "Rundown live · Offline", peran: P, tab: "saya", komponen: RundownOffline, frame: "49130", keadaan: H2 },
  { pola: `${RP.rundown}/kosong`, judul: "Rundown live · Belum ada sesi", peran: P, tab: "saya", komponen: RundownKosong, frame: "49254", keadaan: H2 },
  { pola: `${RP.rundown}/memuat`, judul: "Rundown live · Memuat", peran: P, tab: "saya", komponen: RundownMemuatLayar, frame: "49310", keadaan: H2 },
];
