/*
 * Data dummy Moderasi Momen (halaman 29, frame 51032 sampai 51661). Tidak ada data moderasi di data/peran.ts,
 * jadi isi diambil dari teks desain. Nama hanya tokoh dari data/orang.ts (Rani, Bagas, Laras, Putri, Eko);
 * panitia yang menyembunyikan = Galih (koordinator panitia di orang.ts), seperti tertulis di desain.
 * Foto di desain memakai "Foto contoh" (potongan KV pintu), jadi dipakai kv-shaping-tomorrow.jpg.
 */

export type IdAlasan = "keberatan" | "tidak-pantas" | "data-pribadi";

export const ALASAN: { id: IdAlasan; label: string }[] = [
  { id: "keberatan", label: "Ada yang keberatan" },
  { id: "tidak-pantas", label: "Tidak pantas" },
  { id: "data-pribadi", label: "Data pribadi" },
];

export const labelAlasan = (id: IdAlasan) => ALASAN.find((a) => a.id === id)?.label ?? "";

/** Alasan yang dikabarkan ke pengunggah foto (51173 menulis kalimat lain untuk "Ada yang keberatan"). */
export function alasanKabar(jenis: JenisItem, id: IdAlasan | null): string | null {
  if (!id) return null;
  if (jenis === "foto" && id === "keberatan") return "Ada rekan yang tidak setuju.";
  return `${labelAlasan(id)}.`;
}

export type JenisItem = "foto" | "komentar";

export type ItemModerasi = {
  id: string;
  jenis: JenisItem;
  /** Id orang di orang.ts (pengunggah foto atau penulis komentar). */
  orang: string;
  /** Baris judul foto, mis. "Rani · 07.40". Untuk komentar: "Komentar Eko". */
  judul: string;
  /** Waktu unggah (subjudul sheet Detail foto). */
  waktu: string;
  /** Komentar: baris "Di foto Rani · 10.15" dan isi komentar. */
  sub?: string;
  isiKomentar?: string;
  laporan: number;
  /** Ringkasan alasan laporan, persis desain. */
  alasanLaporan?: string;
  /** Catatan pelapor, ditampilkan dengan tanda kutip. */
  kutipan?: string;
  /** Alasan yang disarankan saat sheet dibuka. */
  saranSembunyi: IdAlasan;
  saranHapus: IdAlasan;
  /** Terisi bila disembunyikan: "Disembunyikan Galih · 09.05 · Tidak pantas". */
  disembunyikan?: { oleh: string; jam: string; alasan: IdAlasan | null };
};

/** Panitia yang bertindak di desain dan jam tindakan baru (108531: 10.30). */
export const MODERATOR = "Galih";
export const JAM_TINDAKAN = "10.30";

export const FOTO_CONTOH = "/dev/wam2026-ui/kv-shaping-tomorrow.jpg";

const RANI: ItemModerasi = {
  id: "foto-rani", jenis: "foto", orang: "rani", judul: "Rani · 07.40", waktu: "07.40", laporan: 3,
  alasanLaporan: "Tidak pantas atau menyinggung · 2 · Saya ada di foto ini dan tidak setuju",
  kutipan: "Ini foto saya tanpa izin", saranSembunyi: "keberatan", saranHapus: "keberatan",
};
const BAGAS: ItemModerasi = {
  id: "foto-bagas", jenis: "foto", orang: "bagas", judul: "Bagas · Kemarin · 21.15", waktu: "Kemarin · 21.15", laporan: 1,
  alasanLaporan: "Memperlihatkan data pribadi atau rahasia", saranSembunyi: "data-pribadi", saranHapus: "data-pribadi",
};
const LARAS: ItemModerasi = {
  id: "foto-laras", jenis: "foto", orang: "laras", judul: "Laras · Kemarin · 20.05", waktu: "Kemarin · 20.05", laporan: 0,
  saranSembunyi: "tidak-pantas", saranHapus: "tidak-pantas",
  disembunyikan: { oleh: MODERATOR, jam: "09.05", alasan: "tidak-pantas" },
};
const PUTRI: ItemModerasi = {
  id: "foto-putri", jenis: "foto", orang: "putri", judul: "Putri · Kemarin · 18.30", waktu: "Kemarin · 18.30", laporan: 1,
  alasanLaporan: "Lainnya", saranSembunyi: "keberatan", saranHapus: "keberatan",
  disembunyikan: { oleh: MODERATOR, jam: "09.10", alasan: "keberatan" },
};
const EKO: ItemModerasi = {
  id: "komentar-eko", jenis: "komentar", orang: "eko", judul: "Komentar Eko", waktu: "10.15",
  sub: "Di foto Rani · 10.15", isiKomentar: "Yang di kiri itu siapa sih, ganggu foto aja", laporan: 2,
  alasanLaporan: "Kasar atau menyinggung · 2", saranSembunyi: "keberatan", saranHapus: "tidak-pantas",
};
const EKO_TERSEMBUNYI: ItemModerasi = { ...EKO, disembunyikan: { oleh: MODERATOR, jam: JAM_TINDAKAN, alasan: "keberatan" } };
const RANI_TERSEMBUNYI: ItemModerasi = { ...RANI, disembunyikan: { oleh: MODERATOR, jam: JAM_TINDAKAN, alasan: "keberatan" } };

export type DataModerasi = { dilaporkan: ItemModerasi[]; disembunyikan: ItemModerasi[] };

/** Isi daftar per keadaan desain. */
export const DATA_MODERASI = {
  /** 51032, 51101, 51173, 51246, 51322, 51588, 51661 */
  awal: { dilaporkan: [RANI, BAGAS], disembunyikan: [LARAS, PUTRI] },
  /** 108320, 108389 */
  adaKomentar: { dilaporkan: [EKO, RANI, BAGAS], disembunyikan: [LARAS, PUTRI] },
  /** 108462, 108531, 108603 */
  komentarDisembunyikan: { dilaporkan: [RANI, BAGAS], disembunyikan: [EKO_TERSEMBUNYI, LARAS, PUTRI] },
  /** 51386 */
  fotoDisembunyikan: { dilaporkan: [BAGAS], disembunyikan: [RANI_TERSEMBUNYI, LARAS, PUTRI] },
  /** 51443 */
  kosongDilaporkan: { dilaporkan: [], disembunyikan: [LARAS, PUTRI] },
  /** 51487 */
  kosongDisembunyikan: { dilaporkan: [RANI, BAGAS], disembunyikan: [] },
} satisfies Record<string, DataModerasi>;

/** Catatan yang sudah diketik di frame sheet desain. */
export const CATATAN_CONTOH = { foto: "Foto lain akan dibahas besok.", komentar: "Sudah diingatkan langsung." };

export const TEKS_MODERASI = {
  judul: "Moderasi Momen",
  kosongDilaporkan: { judul: "Tidak ada laporan", isi: "Foto yang dilaporkan peserta muncul di sini." },
  kosongDisembunyikan: { judul: "Tidak ada foto yang disembunyikan", isi: "Foto yang kamu sembunyikan muncul di sini." },
  offline: "Tidak ada koneksi. Daftar mungkin belum yang terbaru.",
  ditanganiLain: "Foto ini baru saja ditangani panitia lain. Daftar dimuat ulang.",
  hanyaPanitia: "Hanya panitia yang melihat.",
  batasCatatan: 200,
};
