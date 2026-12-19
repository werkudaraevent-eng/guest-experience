/*
 * Peta rute area peran (relatif terhadap app/). Dipakai semua layar area ini supaya tautan antar layar
 * tidak menebak. Varian keadaan (memuat, offline, sheet terbuka, dll.) memakai sub-rute layar induknya,
 * mis. `panitia/rundown/offline`. Beranda Panitia, Intern, BOD, dan Fotografer memakai pola "".
 */
export const RP = {
  beranda: "",
  // Panitia inti
  hub: "panitia",
  gameMisi: "panitia/game-misi",
  rundown: "panitia/rundown",
  // Absen
  absen: "panitia/absen",
  aturAbsen: "panitia/absen/atur",
  absenTablet: "panitia/tablet",
  // Pengumuman dan moderasi
  pengumuman: "panitia/pengumuman",
  pengumumanTerkirim: "panitia/pengumuman/terkirim",
  moderasi: "panitia/moderasi",
  // Kelompok dan misi (halaman 18, 19)
  kelompok: "panitia/kelompok",
  misi: "panitia/misi",
  tvMisi: "tv/misi",
  // Kuis (halaman 28)
  kendaliKuis: "panitia/kuis",
  tvKuis: "tv/kuis",
  misiLapangan: "lapangan/misi",
  // Kendali game (halaman 20 sampai 24)
  kendaliSpot: "panitia/guess-the-spot",
  kendaliKaraoke: "panitia/karaoke",
  kendaliVote: "panitia/vote",
  tinjauBingo: "panitia/night-bingo",
  tinjauWahana: "panitia/wahana",
  finalisasiAward: "panitia/award-night",
  kendaliAward: "panitia/award-night/layar",
  tvKaraoke: "tv/karaoke",
  tvVote: "tv/vote",
  tvBingo: "tv/night-bingo",
  tvAward: "tv/award-night",
  bodKaraoke: "bod/karaoke",
  bodVote: "bod/vote",
  bodKlasemen: "bod/klasemen",
  // Jejak karbon (halaman 30) dan Intern (31)
  karbon: "panitia/jejak-karbon",
  internTugas: "intern/tugas",
  internAgenda: "intern/agenda",
  internUnggah: "intern/unggah",
  internKarbon: "intern/jejak-karbon",
  internGame: "intern/game",
  internSaya: "intern/saya",
  // BOD (32)
  dataBod: "bod/data",
  bodSkor: "bod/skor",
  bodKehadiran: "bod/kehadiran",
  bodKuesioner: "bod/kuesioner",
  bodMbti: "bod/mbti",
  bodProfil: "bod/profil",
  bodKarbon: "bod/jejak-karbon",
  // Fotografer (33)
  portal: "fotografer",
} as const;
