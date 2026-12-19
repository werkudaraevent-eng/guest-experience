import type { EntriLayar } from "../../tipe";
import { KelompokmuTampil } from "./KelompokmuTampil";
import { PenilaianKaraokeCara, PenilaianKaraokeKosong, PenilaianKaraokeTerisi } from "./PenilaianKaraoke";
import { POLA } from "./teks-lokal";
import { TerkirimKaraoke } from "./TerkirimKaraoke";
import { VoteDitutupKaraoke } from "./VoteDitutupKaraoke";
import { PilihKostum, PilihKostumGagal } from "./vote/PilihSatuOrang";
import { SkalaFoto } from "./vote/SkalaFoto";
import { SliderIde } from "./vote/SliderIde";
import { TerkirimVote } from "./vote/TerkirimVote";
import { VoteBelumDibuka } from "./vote/VoteBelumDibuka";
import { VoteDitutup } from "./vote/VoteDitutup";

/**
 * Layar peserta Karaoke Battle (desain 21) dan Vote (desain 21b). Kartu Beranda (75024, 108755) diekspor dari
 * KartuBerandaKaraoke.tsx dan vote/KartuBerandaVote.tsx, tidak didaftarkan. Panitia, BOD, dan TV dilewati.
 * Tab bar mengikuti desain: P02b, P03, P03b, P06, P07, P08 menampilkan tab bar dengan Agenda menyala.
 */
export const LAYAR_KARAOKE: EntriLayar[] = [
  { pola: POLA.karaoke, judul: "Karaoke · Penilaian 3 slider, awal kosong", peran: ["peserta"], tab: null, komponen: PenilaianKaraokeKosong, frame: "75080", keadaan: "hari-2" },
  { pola: POLA.karaokeTerisi, judul: "Karaoke · Penilaian 3 slider, terisi", peran: ["peserta"], tab: null, komponen: PenilaianKaraokeTerisi, frame: "75181", keadaan: "hari-2" },
  { pola: POLA.karaokeCara, judul: "Karaoke · Sheet cara penilaian", peran: ["peserta"], tab: null, komponen: PenilaianKaraokeCara, frame: "75283", keadaan: "hari-2" },
  { pola: POLA.karaokeKelompokmu, judul: "Karaoke · Kelompokmu sedang tampil", peran: ["peserta"], tab: "agenda", komponen: KelompokmuTampil, frame: "75352", keadaan: "hari-2" },
  { pola: POLA.karaokeTerkirim, judul: "Karaoke · Terkirim rahasia dan urutan tampil", peran: ["peserta"], tab: "agenda", komponen: TerkirimKaraoke, frame: "75416", keadaan: "hari-2" },
  { pola: POLA.karaokeDitutup, judul: "Karaoke · Vote ditutup", peran: ["peserta"], tab: "agenda", komponen: VoteDitutupKaraoke, frame: "75541", keadaan: "hari-2" },

  { pola: POLA.vote, judul: "Vote · Pilih satu orang (Kostum terbaik)", peran: ["peserta"], tab: null, komponen: PilihKostum, frame: "109196", keadaan: "hari-3" },
  { pola: POLA.voteGagal, judul: "Vote · Gagal kirim", peran: ["peserta"], tab: null, komponen: PilihKostumGagal, frame: "109433", keadaan: "hari-3" },
  { pola: POLA.voteTerkirim, judul: "Vote · Terkirim rahasia", peran: ["peserta"], tab: "agenda", komponen: TerkirimVote, frame: "108913", keadaan: "hari-3" },
  { pola: POLA.voteDitutup, judul: "Vote · Ditutup", peran: ["peserta"], tab: "agenda", komponen: VoteDitutup, frame: "109316", keadaan: "hari-3" },
  { pola: POLA.voteFoto, judul: "Vote · Skala 1 sampai 5 (Foto terbaik)", peran: ["peserta"], tab: null, komponen: SkalaFoto, frame: "109265", keadaan: "hari-3" },
  { pola: POLA.voteFotoBelum, judul: "Vote · Belum dibuka (Foto terbaik)", peran: ["peserta"], tab: "agenda", komponen: VoteBelumDibuka, frame: "109363", keadaan: "hari-3" },
  { pola: POLA.voteIde, judul: "Vote · Slider kriteria, pemilih BOD (Ide terbaik)", peran: ["peserta", "bod"], tab: null, komponen: SliderIde, frame: "108811", keadaan: "hari-3" },
];
