/*
 * "Reset hasil uji" (owner, 29 Dec 2026: "agar aku bisa langsung reset dan jadi bersih selama menguji"): Admin WAM 2026,
 * Pengaturan. What it clears is one list in the database, mw_uji_targets() (migration 202612290050); this file only says
 * it in words, so the two lists below must follow that one (reset-uji.test.ts reads the migration).
 */

export type UjiResetState = {
  /** false: the migration has not run yet. */
  migrated: boolean;
  /** People with results who are neither a listed penguji nor Panitia WAM: above 0 the reset is refused. */
  outsiders: number;
  /** Rows per part of mw_uji_targets(), and `game_dibuka`. */
  counts: Record<string, number>;
  /** The last reset, or null. */
  last: string | null;
};

type Part = { key: string; unit: string };
/** One line of "Yang dibersihkan"; a line without a count above 0 says "kosong". */
export const UJI_CLEARED: readonly { label: string; parts: readonly Part[] }[] = [
  { label: "Guess the Spot dan Guess the Person", parts: [{ key: "gts", unit: "jawaban" }] },
  { label: "BNS dan The Time Bank Race", parts: [{ key: "bingo", unit: "foto misi BNS" }, { key: "wahana", unit: "foto wahana" }, { key: "foto_bebas", unit: "foto di luar daftar" }, { key: "wahana_slot", unit: "slot wahana" }] },
  { label: "Karaoke dan Vote", parts: [{ key: "karaoke", unit: "nilai Karaoke" }, { key: "vote", unit: "suara Vote" }, { key: "award", unit: "suara Awarding" }] },
  { label: "Skor olahraga dan nilai manual", parts: [{ key: "olahraga", unit: "hasil" }, { key: "nilai_manual", unit: "nilai manual" }] },
  { label: "Misi, absen, Jejak karbon, dan isian Pasar", parts: [{ key: "misi", unit: "misi" }, { key: "absen", unit: "absen" }, { key: "karbon", unit: "isian karbon" }, { key: "pasar", unit: "isian Pasar" }] },
  { label: "Kuis live", parts: [{ key: "kuis", unit: "permainan" }] },
  { label: "Momen", parts: [{ key: "foto", unit: "foto" }, { key: "komentar", unit: "komentar" }, { key: "reaksi", unit: "reaksi" }] },
  { label: "Poin pribadi", parts: [{ key: "poin", unit: "catatan poin" }] },
  { label: "Notifikasi WAM 2026 di lonceng", parts: [{ key: "notifikasi", unit: "notifikasi" }] },
  { label: "Kiriman spesial yang sudah dicoba", parts: [{ key: "kiriman", unit: "kartu penguji" }] },
  { label: "Game yang dibuka kembali ke belum dibuka", parts: [{ key: "game_dibuka", unit: "game" }] },
];

/** Rows that go along with a line above and need no line of their own. */
export const UJI_SILENT: readonly string[] = ["karaoke_setelan", "kuis_jawaban", "kuis_pemain", "deteksi", "laporan", "dilihat", "tanda", "sinyal", "mozaik", "moderasi", "pembuka", "lonceng"];

export const UJI_KEPT: readonly string[] = [
  "Rundown, kelompok, kamar, kursi, dan meja Award Night",
  "Soal, daftar misi dan wahana, urutan Karaoke, dan semua pengaturan",
  "Vote menu makan, pilihan olahraga pagi, dan ceklis bawaan",
  "Album fotografer, Silent Meeting, tambahan karbon dari panitia, tugas dan catatan Navigator",
  "Pra WAM, Data karyawan, dan aplikasi lain",
];

/** "12 foto, 6 komentar", or "kosong". */
export function ujiCountText(parts: readonly Part[], counts: Record<string, number>): string {
  const some = parts.filter(part => (counts[part.key] ?? 0) > 0);
  return some.length ? some.map(part => `${counts[part.key].toLocaleString("id-ID")} ${part.unit}`).join(", ") : "kosong";
}

/** Is there anything to clear? */
export const ujiHasResults = (counts: Record<string, number>): boolean => Object.values(counts).some(count => count > 0);

export const OUTSIDERS_TEXT = (count: number) =>
  `Ada hasil dari ${count} orang di luar daftar penguji, jadi reset ditahan supaya data mereka tidak hilang. Kalau mereka memang ikut menguji, tambahkan dulu ke Penguji.`;
