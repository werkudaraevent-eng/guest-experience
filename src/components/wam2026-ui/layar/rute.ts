/*
 * Peta rute aplikasi HP dan admin. Dipakai untuk tautan antar area, supaya agen tidak menebak path
 * layar agen lain. Agen mendaftarkan layarnya dengan pola yang sama persis di registri areanya.
 * Berkas ini milik fondasi; usul rute baru lewat laporan, bukan diubah sendiri.
 */

export const DASAR_APP = "/dev-preview/wam2026-ui/app";
export const DASAR_ADMIN_RUTE = "/dev-preview/wam2026-ui/admin";

export const RUTE = {
  // peserta-inti
  beranda: "",
  masuk: "masuk",
  agenda: "agenda",
  sesi: (id: string) => `agenda/${id}`,
  ceklis: (idSesi: string) => `agenda/${idSesi}/ceklis`,
  kondisiBatu: "kondisi-batu",
  peta: "peta",
  // momen
  momen: "momen",
  pos: (id: string) => `momen/${id}`,
  mozaik: "momen/mozaik",
  wrapped: "momen/wrapped",
  jejakKarbon: "momen/jejak-karbon",
  // saya
  saya: "saya",
  pengaturan: "saya/pengaturan",
  kelompok: "saya/kelompok",
  misi: "saya/misi",
  detailMisi: (id: string) => `saya/misi/${id}`,
  awardNight: "saya/award-night",
  klasemen: "saya/klasemen",
  notifikasi: "saya/notifikasi",
  bantuan: "saya/bantuan",
  kamar: "saya/kamar",
  perjalanan: "saya/perjalanan",
  panduan: "saya/panduan",
  // game
  guessTheSpot: "game/guess-the-spot",
  nightBingo: "game/night-bingo",
  karaoke: "game/karaoke",
  vote: "game/vote",
  wahana: "game/wahana",
  kuis: "game/kuis",
  // peran (Beranda peran lain memakai pola "" dengan peran berbeda)
  panitia: "panitia",
  intern: "intern",
  bod: "bod",
  fotografer: "fotografer",
} as const;

/** Path penuh untuk tautan: `app(RUTE.agenda)` jadi "/dev-preview/wam2026-ui/app/agenda". */
export function app(pola: string): string {
  return pola ? `${DASAR_APP}/${pola}` : DASAR_APP;
}

/** Path penuh admin: `admin("kelompok")`. */
export function admin(pola: string): string {
  return pola ? `${DASAR_ADMIN_RUTE}/${pola}` : DASAR_ADMIN_RUTE;
}
