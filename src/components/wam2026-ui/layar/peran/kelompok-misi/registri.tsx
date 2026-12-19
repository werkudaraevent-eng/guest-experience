import type { EntriLayar } from "../../tipe";
import { RP } from "../bersama/rute-peran";
import { BagiKelompok } from "./BagiKelompok";
import { BelumPunyaKelompok } from "./BelumPunyaKelompok";
import { CariPesertaContoh } from "./CariPeserta";
import { DaftarKelompok, DaftarKelompokMemuat } from "./DaftarKelompok";
import { DetailDipindahkan, DetailGantiNama, DetailGantiNamaGalat, DetailKelompok, DetailKoordinator } from "./DetailKelompok";
import { DetailKiriman, DetailKirimanTolak } from "./DetailKiriman";
import { MenuKelompok, MenuMisi } from "./MenuPanitia";
import { PapanMisiTv } from "./PapanMisiTv";
import { PersetujuanDisetujui, PersetujuanMisi } from "./PersetujuanMisi";
import { PindahKonfirmasi, PindahTujuan, PindahTukar } from "./Pindahkan";
import { PratinjauKonfirmasi, PratinjauPembagian } from "./PratinjauPembagian";
import { RiwayatPerubahan } from "./RiwayatPerubahan";

const K = RP.kelompok;
const M = RP.misi;
const P: EntriLayar["peran"] = ["panitia"];
const H = "hari-2" as const;

/**
 * Registri sub-area kelompok-misi: halaman 18 Kelompok (frame Panitia) dan 19 Misi per kelompok (Panitia dan TV).
 * Pola literal didahulukan sebelum pola berparam (`panitia/kelompok/:id`).
 */
export const LAYAR_KELOMPOK_MISI: EntriLayar[] = [
  // Halaman 18 Kelompok
  { pola: `${K}/menu`, judul: "Panitia · Menu Kelompok", peran: P, tab: "saya", komponen: MenuKelompok, frame: "19780", keadaan: H },
  { pola: K, judul: "Panitia · Kelompok · Daftar", peran: P, tab: "saya", komponen: () => <DaftarKelompok />, frame: "19827", keadaan: H },
  { pola: `${K}/memuat`, judul: "Panitia · Kelompok · Memuat", peran: P, tab: "saya", komponen: DaftarKelompokMemuat, frame: "21116", keadaan: H },
  { pola: `${K}/cari`, judul: "Panitia · Cari peserta", peran: P, tab: "saya", komponen: CariPesertaContoh, frame: "20886", keadaan: H },
  { pola: `${K}/belum-punya`, judul: "Panitia · Belum punya kelompok", peran: P, tab: "saya", komponen: BelumPunyaKelompok, frame: "20995", keadaan: H },
  { pola: `${K}/riwayat`, judul: "Panitia · Riwayat perubahan", peran: P, tab: "saya", komponen: RiwayatPerubahan, frame: "21055", keadaan: H },
  { pola: `${K}/bagi`, judul: "Panitia · Bagi kelompok · Dasar pembagian", peran: P, tab: "saya", komponen: BagiKelompok, frame: "72870", keadaan: H },
  { pola: `${K}/bagi/pratinjau`, judul: "Panitia · Bagi kelompok · Pratinjau keseimbangan", peran: P, tab: null, komponen: () => <PratinjauPembagian />, frame: "72956", keadaan: H },
  { pola: `${K}/bagi/pratinjau/terbitkan`, judul: "Panitia · Bagi kelompok · Konfirmasi terbitkan", peran: P, tab: null, komponen: PratinjauKonfirmasi, frame: "73108", keadaan: H },
  { pola: `${K}/:id`, judul: "Panitia · Kelompok · Detail", peran: P, tab: "saya", komponen: DetailKelompok, frame: "19990", contoh: `${K}/paralayang`, keadaan: H },
  { pola: `${K}/:id/ganti-nama`, judul: "Panitia · Ganti nama · Sheet", peran: P, tab: "saya", komponen: DetailGantiNama, frame: "20106", contoh: `${K}/paralayang/ganti-nama`, keadaan: H },
  { pola: `${K}/:id/ganti-nama-galat`, judul: "Panitia · Ganti nama · Galat", peran: P, tab: "saya", komponen: DetailGantiNamaGalat, frame: "20242", contoh: `${K}/paralayang/ganti-nama-galat`, keadaan: H },
  { pola: `${K}/:id/koordinator`, judul: "Panitia · Atur koordinator · Sheet", peran: P, tab: "saya", komponen: DetailKoordinator, frame: "20705", contoh: `${K}/paralayang/koordinator`, keadaan: H },
  { pola: `${K}/:id/dipindahkan`, judul: "Panitia · Kelompok · Dipindahkan (toast Batalkan)", peran: P, tab: "saya", komponen: DetailDipindahkan, frame: "20592", contoh: `${K}/paralayang/dipindahkan`, keadaan: H },
  { pola: `${K}/:id/pindah/:orang`, judul: "Panitia · Pindahkan · Pilih tujuan", peran: P, tab: null, komponen: PindahTujuan, frame: "20382", contoh: `${K}/paralayang/pindah/rani`, keadaan: H },
  { pola: `${K}/:id/pindah/:orang/tukar/:ke`, judul: "Panitia · Pindahkan · Di luar 9 sampai 11 dan Tukar dengan", peran: P, tab: null, komponen: PindahTukar, frame: "20464", contoh: `${K}/paralayang/pindah/rani/tukar/coban-rondo`, keadaan: H },
  { pola: `${K}/:id/pindah/:orang/tukar/:ke/konfirmasi`, judul: "Panitia · Pindahkan · Konfirmasi", peran: P, tab: null, komponen: PindahKonfirmasi, frame: "20522", contoh: `${K}/paralayang/pindah/rani/tukar/coban-rondo/konfirmasi`, keadaan: H },

  // Halaman 19 Misi per kelompok
  { pola: `${M}/menu`, judul: "Panitia · Menu dengan Persetujuan Misi", peran: P, tab: "saya", komponen: MenuMisi, frame: "23854", keadaan: H },
  { pola: M, judul: "Panitia · Persetujuan Misi · Antrean per kelompok", peran: P, tab: "saya", komponen: () => <PersetujuanMisi />, frame: "23911", keadaan: H },
  { pola: `${M}/disetujui`, judul: "Panitia · Persetujuan Misi · Disetujui, toast Batalkan", peran: P, tab: "saya", komponen: PersetujuanDisetujui, frame: "24159", keadaan: H },
  { pola: `${M}/:kelompok/:misi`, judul: "Panitia · Detail kiriman", peran: P, tab: null, komponen: DetailKiriman, frame: "24016", contoh: `${M}/paralayang/sate-pertama`, keadaan: H },
  { pola: `${M}/:kelompok/:misi/tolak`, judul: "Panitia · Tolak kiriman", peran: P, tab: null, komponen: DetailKirimanTolak, frame: "24073", contoh: `${M}/paralayang/sate-pertama/tolak`, keadaan: H },
  { pola: RP.tvMisi, judul: "TV · Papan Misi kelompok", peran: P, tab: null, komponen: PapanMisiTv, frame: "24262", keadaan: H },
];
