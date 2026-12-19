import type { EntriLayar } from "../../tipe";
import { RUTE_GTS as R } from "./alur";
import { HasilTingkatGtsBenar, HasilTingkatGtsSalah, HasilTingkatGtsTawaranBonus } from "./HasilTingkatGts";
import { HubGtsBelumDibuka, HubGtsDibuka, HubGtsFotoBelumTerunduh } from "./HubGts";
import {
  FotoUtuhGts, MenyusunGts1, MenyusunGts2, MenyusunGts3, MenyusunGts4, MenyusunGtsBonus, MenyusunGtsIntip, MenyusunGtsLewatTarget,
} from "./MenyusunGts";
import { PembukaGtsRincian, PembukaGtsRingkas } from "./PembukaGts";
import { RangkumanGtsDenganBonus, RangkumanGtsTanpaBonus } from "./RangkumanGts";
import { TebakGtsBenar, TebakGtsLayar, TebakGtsSalah } from "./TebakGts";

/**
 * Registri Guess the Spot peserta, halaman 20 (Hari 1, di kereta).
 * Alur main: Hub, Pembuka, Menyusun tingkat 1 sampai 4, Foto utuh, Tebak, Hasil tingkat, tawaran bonus, Rangkuman.
 * P01 (73672) hanya komponen KartuBerandaGts, tidak didaftarkan. Frame Panitia (74779, 74890, 104988) dilewati.
 */
const peran: EntriLayar["peran"] = ["peserta"];
const keadaan: EntriLayar["keadaan"] = "hari-1";

export const LAYAR_GTS: EntriLayar[] = [
  { pola: R.hub, judul: "Guess the Spot · Hub 2 sesi", peran, tab: "agenda", komponen: HubGtsDibuka, frame: "73732", keadaan },
  { pola: R.hubBelumDibuka, judul: "Guess the Spot · Belum dibuka", peran, tab: "agenda", komponen: HubGtsBelumDibuka, frame: "74537", keadaan },
  { pola: R.hubFotoBelumTerunduh, judul: "Guess the Spot · Foto belum terunduh", peran, tab: "agenda", komponen: HubGtsFotoBelumTerunduh, frame: "74604", keadaan },
  { pola: R.pembuka, judul: "Guess the Spot · Pembuka sesi", peran, tab: null, komponen: PembukaGtsRingkas, frame: "73903", keadaan },
  { pola: R.pembukaRincian, judul: "Guess the Spot · Pembuka, rincian poin terbuka", peran, tab: null, komponen: PembukaGtsRincian, frame: "74421", keadaan },
  { pola: R.susun(1), judul: "Guess the Spot · Menyusun tingkat 1", peran, tab: null, komponen: MenyusunGts1, frame: "103498", keadaan },
  { pola: R.susun(2), judul: "Guess the Spot · Menyusun tingkat 2", peran, tab: null, komponen: MenyusunGts2, frame: "73975", keadaan },
  { pola: R.susunIntip, judul: "Guess the Spot · Menyusun, tahan intip", peran, tab: null, komponen: MenyusunGtsIntip, frame: "104736", keadaan },
  { pola: R.susunLewatTarget, judul: "Guess the Spot · Sesudah intip dan lewat target", peran, tab: null, komponen: MenyusunGtsLewatTarget, frame: "104781", keadaan },
  { pola: R.susun(3), judul: "Guess the Spot · Menyusun tingkat 3", peran, tab: null, komponen: MenyusunGts3, frame: "103843", keadaan },
  { pola: R.susun(4), judul: "Guess the Spot · Menyusun tingkat 4", peran, tab: null, komponen: MenyusunGts4, frame: "103964", keadaan },
  { pola: R.susun("bonus"), judul: "Guess the Spot · Menyusun tingkat bonus", peran, tab: null, komponen: MenyusunGtsBonus, frame: "104149", keadaan },
  { pola: R.fotoUtuh(":tingkat"), judul: "Guess the Spot · Foto utuh", peran, tab: null, komponen: FotoUtuhGts, frame: "103575", contoh: R.fotoUtuh(1), keadaan },
  { pola: R.tebak(":tingkat"), judul: "Guess the Spot · Tebak", peran, tab: null, komponen: TebakGtsLayar, frame: "90754", contoh: R.tebak(1), keadaan },
  { pola: R.tebakBenar(":tingkat"), judul: "Guess the Spot · Tebakan benar", peran, tab: null, komponen: TebakGtsBenar, frame: "90773", contoh: R.tebakBenar(1), keadaan },
  { pola: R.tebakSalah(":tingkat"), judul: "Guess the Spot · Tebakan salah", peran, tab: null, komponen: TebakGtsSalah, frame: "90799", contoh: R.tebakSalah(2), keadaan },
  { pola: R.hasil(":tingkat", true), judul: "Guess the Spot · Hasil tingkat, benar", peran, tab: null, komponen: HasilTingkatGtsBenar, frame: "74038", contoh: R.hasil(1, true), keadaan },
  { pola: R.hasil(":tingkat", false), judul: "Guess the Spot · Hasil tingkat, salah", peran, tab: null, komponen: HasilTingkatGtsSalah, frame: "74075", contoh: R.hasil(2, false), keadaan },
  { pola: R.tawaranBonus(":jawaban"), judul: "Guess the Spot · Hasil tingkat 4, tawaran bonus", peran, tab: null, komponen: HasilTingkatGtsTawaranBonus, frame: "74107", contoh: R.tawaranBonus("benar"), keadaan },
  { pola: R.rangkuman, judul: "Guess the Spot · Rangkuman sesi, dengan bonus", peran, tab: null, komponen: RangkumanGtsDenganBonus, frame: "74141", keadaan },
  { pola: R.rangkumanTanpaBonus, judul: "Guess the Spot · Rangkuman sesi, tanpa bonus", peran, tab: null, komponen: RangkumanGtsTanpaBonus, frame: "74354", keadaan },
];
