import type { EntriLayar } from "../../tipe";
import { RP } from "../bersama/rute-peran";
import { FotoSesiSpot } from "./FotoSesiSpot";
import { KendaliKaraoke, KendaliKaraokeBodBelum, KendaliKaraokeSelesai } from "./KendaliKaraoke";
import { KendaliSpot, KendaliSpotKonfirmasi } from "./KendaliSpot";
import { KendaliVote, KendaliVoteDitutup, KendaliVoteGagal, KendaliVoteKonfirmasiBuka, KendaliVoteKonfirmasiTutup } from "./KendaliVote";
import { PenilaianBodKaraoke } from "./PenilaianBodKaraoke";
import { PenilaianBodVote } from "./PenilaianBodVote";
import { TvKaraoke, TvKaraokePenutup } from "./TvKaraoke";
import { TvVote, TvVoteHasil } from "./TvVote";

/** Registri sub-area kendali-a: kendali Guess the Spot (20), Karaoke Battle (21), Vote (21b), penilaian BOD, layar TV. */
export const LAYAR_KENDALI_A: EntriLayar[] = [
  // 20 Guess the Spot
  { pola: RP.kendaliSpot, judul: "Panitia · Guess the Spot, kendali 2 sesi", peran: ["panitia"], tab: "saya", komponen: KendaliSpot, frame: "74779", keadaan: "hari-1" },
  { pola: `${RP.kendaliSpot}/konfirmasi-tutup`, judul: "Panitia · Guess the Spot, konfirmasi tutup dan simpan", peran: ["panitia"], tab: "saya", komponen: KendaliSpotKonfirmasi, frame: "104988", keadaan: "hari-1" },
  { pola: `${RP.kendaliSpot}/foto-sesi`, judul: "Panitia · Guess the Spot, foto sesi", peran: ["panitia"], tab: "saya", komponen: FotoSesiSpot, frame: "74890", keadaan: "hari-1" },

  // 21 Karaoke Battle
  { pola: RP.kendaliKaraoke, judul: "Panitia · Karaoke, kendali live", peran: ["panitia"], tab: "saya", komponen: KendaliKaraoke, frame: "75783", keadaan: "hari-2" },
  { pola: `${RP.kendaliKaraoke}/bod-belum-lengkap`, judul: "Panitia · Karaoke, BOD belum lengkap", peran: ["panitia"], tab: "saya", komponen: KendaliKaraokeBodBelum, frame: "75917", keadaan: "hari-2" },
  { pola: `${RP.kendaliKaraoke}/selesai`, judul: "Panitia · Karaoke, semua penampilan selesai", peran: ["panitia"], tab: "saya", komponen: KendaliKaraokeSelesai, frame: "76055", keadaan: "hari-2" },
  { pola: RP.bodKaraoke, judul: "BOD · Karaoke, penilaian BOD", peran: ["bod"], tab: null, komponen: PenilaianBodKaraoke, frame: "75660", keadaan: "hari-2" },
  { pola: RP.tvKaraoke, judul: "TV · Karaoke, penghitung tanpa nilai", peran: ["panitia"], tab: null, komponen: TvKaraoke, frame: "76166", keadaan: "hari-2" },
  { pola: `${RP.tvKaraoke}/penutup`, judul: "TV · Karaoke, penutup sesi", peran: ["panitia"], tab: null, komponen: TvKaraokePenutup, frame: "76201", keadaan: "hari-2" },

  // 21b Vote
  { pola: RP.kendaliVote, judul: "Panitia · Vote, kendali vote", peran: ["panitia"], tab: "saya", komponen: KendaliVote, frame: "109507", keadaan: "hari-2" },
  { pola: `${RP.kendaliVote}/konfirmasi-buka`, judul: "Panitia · Vote, konfirmasi buka vote", peran: ["panitia"], tab: "saya", komponen: KendaliVoteKonfirmasiBuka, frame: "109587", keadaan: "hari-2" },
  { pola: `${RP.kendaliVote}/konfirmasi-tutup`, judul: "Panitia · Vote, konfirmasi tutup vote", peran: ["panitia"], tab: "saya", komponen: KendaliVoteKonfirmasiTutup, frame: "109658", keadaan: "hari-2" },
  { pola: `${RP.kendaliVote}/ditutup`, judul: "Panitia · Vote, ditutup dan hasil siap", peran: ["panitia"], tab: "saya", komponen: KendaliVoteDitutup, frame: "109729", keadaan: "hari-2" },
  { pola: `${RP.kendaliVote}/gagal-menutup`, judul: "Panitia · Vote, gagal menutup", peran: ["panitia"], tab: "saya", komponen: KendaliVoteGagal, frame: "109810", keadaan: "hari-2" },
  { pola: RP.bodVote, judul: "BOD · Vote, slider kriteria (Ide terbaik)", peran: ["bod"], tab: null, komponen: PenilaianBodVote, frame: "108811", keadaan: "hari-2" },
  { pola: RP.tvVote, judul: "TV · Vote, penghitung tanpa nilai", peran: ["panitia"], tab: null, komponen: TvVote, frame: "109038", keadaan: "hari-2" },
  { pola: `${RP.tvVote}/hasil`, judul: "TV · Vote, hasil dibuka MC", peran: ["panitia"], tab: null, komponen: TvVoteHasil, frame: "109073", keadaan: "hari-2" },
];
