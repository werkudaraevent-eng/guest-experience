import type { EntriLayar } from "../../tipe";
import { RP } from "../bersama/rute-peran";
import { DetailFotoBingo, DetailFotoBingoBatalkan } from "./DetailFotoBingo";
import { FinalisasiAntrean, FinalisasiKonfirmasi, FinalisasiSiap } from "./FinalisasiAward";
import { KendaliAwardKonfirmasi, KendaliAwardUtama } from "./KendaliAward";
import { KlasemenBod } from "./KlasemenBod";
import { StatusWahana } from "./StatusWahana";
import { TinjauanBingoAudit, TinjauanBingoTolak, TinjauanBingoUtama } from "./TinjauanBingo";
import { TinjauanWahana } from "./TinjauanWahana";
import { TvGrandReveal, TvRevealGame } from "./TvAward";
import { TvBingo } from "./TvBingo";

/** Registri sub-area kendali-b: halaman 22 Night Bingo, 23 Wahana, 24 Award Night (panitia, BOD, layar besar). */
export const LAYAR_KENDALI_B: EntriLayar[] = [
  // 22 Night Bingo
  { pola: RP.tinjauBingo, judul: "Panitia · Night Bingo · A01 Antrean tinjauan, ragu dan banding", peran: ["panitia"], tab: "saya", komponen: TinjauanBingoUtama, frame: "77301", keadaan: "hari-2" },
  { pola: `${RP.tinjauBingo}/tolak`, judul: "Panitia · Night Bingo · A01b Sheet tolak", peran: ["panitia"], tab: null, komponen: TinjauanBingoTolak, frame: "77394", keadaan: "hari-2" },
  { pola: `${RP.tinjauBingo}/audit`, judul: "Panitia · Night Bingo · A02 Audit lolos AI", peran: ["panitia"], tab: "saya", komponen: TinjauanBingoAudit, frame: "77458", keadaan: "hari-2" },
  {
    pola: `${RP.tinjauBingo}/audit/:kelompok/:misi`, judul: "Panitia · Night Bingo · A02b Detail foto lolos AI", peran: ["panitia"], tab: null,
    komponen: DetailFotoBingo, frame: "77553", contoh: `${RP.tinjauBingo}/audit/paralayang/lampion-check`, keadaan: "hari-2",
  },
  {
    pola: `${RP.tinjauBingo}/audit/:kelompok/:misi/batalkan`, judul: "Panitia · Night Bingo · A02b Batalkan persetujuan", peran: ["panitia"], tab: null,
    komponen: DetailFotoBingoBatalkan, frame: "77553", contoh: `${RP.tinjauBingo}/audit/paralayang/lampion-check/batalkan`, keadaan: "hari-2",
  },
  { pola: RP.tvBingo, judul: "Night Bingo TV · S01 Momen terbaru dan progres", peran: ["panitia"], tab: null, komponen: TvBingo, frame: "77591", keadaan: "hari-2" },

  // 23 Wahana
  { pola: RP.tinjauWahana, judul: "Panitia · Wahana · A01 Antrean tinjauan", peran: ["panitia"], tab: "saya", komponen: TinjauanWahana, frame: "78784", keadaan: "hari-3" },
  { pola: `${RP.tinjauWahana}/status`, judul: "Panitia · Wahana · A02 Status wahana dan slot", peran: ["panitia"], tab: "saya", komponen: StatusWahana, frame: "78904", keadaan: "hari-3" },

  // 24 Award Night
  { pola: RP.finalisasiAward, judul: "Panitia · Award Night · A01 Finalisasi, masih ada antrean", peran: ["panitia"], tab: "saya", komponen: FinalisasiAntrean, frame: "79733", keadaan: "hari-3" },
  { pola: `${RP.finalisasiAward}/siap`, judul: "Panitia · Award Night · A01b Finalisasi, semua siap", peran: ["panitia"], tab: "saya", komponen: FinalisasiSiap, frame: "79823", keadaan: "hari-3" },
  { pola: `${RP.finalisasiAward}/siap/konfirmasi`, judul: "Panitia · Award Night · A01c Konfirmasi kunci skor", peran: ["panitia"], tab: null, komponen: FinalisasiKonfirmasi, frame: "79909", keadaan: "hari-3" },
  { pola: RP.kendaliAward, judul: "Panitia · Award Night · A02 Kendali layar Award Night", peran: ["panitia"], tab: "saya", komponen: KendaliAwardUtama, frame: "79959", keadaan: "hari-3" },
  { pola: `${RP.kendaliAward}/konfirmasi`, judul: "Panitia · Award Night · A02b Konfirmasi buka tahap 3", peran: ["panitia"], tab: null, komponen: KendaliAwardKonfirmasi, frame: "80063", keadaan: "hari-3" },
  { pola: RP.bodKlasemen, judul: "BOD · Klasemen · B01 Klasemen langsung sebelum Award Night", peran: ["bod"], tab: "saya", komponen: KlasemenBod, frame: "79596", keadaan: "hari-3" },
  { pola: RP.tvAward, judul: "Award Night TV · S01 Reveal juara per game (Game 2 Night Bingo)", peran: ["panitia"], tab: null, komponen: TvRevealGame, frame: "80124", keadaan: "hari-3" },
  { pola: `${RP.tvAward}/grand-reveal`, judul: "Award Night TV · S02 Grand Reveal juara umum dan klasemen", peran: ["panitia"], tab: null, komponen: TvGrandReveal, frame: "80180", keadaan: "hari-3" },
];
