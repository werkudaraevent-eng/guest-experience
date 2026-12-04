/*
 * Theme Natal (3 Des 2026): the greeting on Beranda and Ringkasan BoD follows the date (WIB), so no
 * one is wished a merry Christmas in early December.
 *   1–23 Des    Desember sudah tiba
 *   24–26 Des   Selamat Natal
 *   27–31 Des   Sebentar lagi tahun baru
 *   Januari     Selamat Tahun Baru <tahun>
 * Any other month (the theme picked early): the December words.
 */
export type SeasonWords = { title: string; text: string };

/** The words for a WIB date, "YYYY-MM-DD". */
export function seasonGreeting(date: string): SeasonWords {
  const [year, month, day] = date.split("-").map(Number);
  if (month === 1) return { title: `Selamat Tahun Baru ${year}`, text: "Semoga tahun ini penuh langkah baik." };
  if (month === 12 && day >= 27) return { title: "Sebentar lagi tahun baru", text: "Tutup tahun ini dengan semangat yang hangat." };
  if (month === 12 && day >= 24) return { title: "Selamat Natal", text: "Semoga damai dan hangat bersama orang terkasih." };
  return { title: "Desember sudah tiba", text: "Udara dingin, semangat tetap hangat." };
}
