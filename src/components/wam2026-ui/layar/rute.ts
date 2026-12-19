/*
 * Peta rute aplikasi HP dan admin. Dipakai untuk tautan antar area, supaya agen tidak menebak path
 * layar agen lain. Agen mendaftarkan layarnya dengan pola yang sama persis di registri areanya.
 * Berkas ini milik fondasi; usul rute baru lewat laporan, bukan diubah sendiri.
 */

/*
 * Alamat tautan: /wam2026 (keputusan pemilik 19 Des 2026, next.config.ts menulis ulang ke folder dev-preview/wam2026-ui).
 * Halaman yang sama juga terbuka lewat alamat foldernya; shell membaca layar dari keduanya (lihat `jalurKanonis`).
 */
export const DASAR_APP = "/wam2026";
export const DASAR_ADMIN_RUTE = "/wam2026/admin";
/** Indeks semua layar (daftar layar); akar /wam2026 membuka Beranda. */
export const DAFTAR_LAYAR = "/wam2026/daftar-layar";

/** Alamat folder (src/app/dev-preview/wam2026-ui) ke alamat tautan. Admin dulu: lebih spesifik. */
const ALIAS_DASAR: readonly (readonly [string, string])[] = [
  ["/dev-preview/wam2026-ui/admin", DASAR_ADMIN_RUTE],
  ["/dev-preview/wam2026-ui/app", DASAR_APP],
];

/** Pathname dari alamat mana pun (folder dev-preview atau /wam2026) jadi alamat /wam2026. */
export function jalurKanonis(pathname: string | null | undefined): string {
  const p = pathname ?? "";
  for (const [lama, baru] of ALIAS_DASAR) {
    if (p === lama || p.startsWith(`${lama}/`)) return baru + p.slice(lama.length);
  }
  return p;
}

export const RUTE = {
  // peserta-inti
  beranda: "",
  // Alur masuk contoh. Bukan "masuk": /wam2026/masuk adalah halaman login asli (next.config.ts).
  masuk: "contoh-masuk",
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

/** Path penuh untuk tautan: `app(RUTE.agenda)` jadi "/wam2026/agenda". */
export function app(pola: string): string {
  return pola ? `${DASAR_APP}/${pola}` : DASAR_APP;
}

/** Path penuh admin: `admin("kelompok")`. */
export function admin(pola: string): string {
  return pola ? `${DASAR_ADMIN_RUTE}/${pola}` : DASAR_ADMIN_RUTE;
}
