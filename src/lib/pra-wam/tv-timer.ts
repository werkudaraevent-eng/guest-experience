/*
 * Hitung mundur (15 Des 2026, diminta pemilik): hitungan mundur ke jam rapat atau acara di layar TV.
 * Tiga cara memakainya, dari satu jenis baris `hitung_mundur`:
 *   - satu tayangan di antrean, dengan angka besar yang berjalan tiap detik;
 *   - tetap di satu sudut layar selama tayangan lain berganti (tidak ikut slide);
 *   - timer: "mulai N menit dari sekarang", dipakai untuk istirahat atau presentasi.
 * Barisnya menyimpan titik waktunya (`extra.at`, satu saat yang utuh); jam yang diketik admin adalah WIB.
 * Aturan di sini murni dan dipakai bersama oleh halaman TV, papan lite, pratinjau admin, dan server.
 */

/**
 * Sudut tempat hitungan tetap berada. Hanya dua sudut bawah: di sudut atas ia menimpa judul dan jam
 * pada kepala tiap jadwal, dan di layar yang berdiri tidak ada tempat untuk keduanya.
 */
export const tvTimerCorners = ["kiri-bawah", "kanan-bawah"] as const;
export type TvTimerCorner = (typeof tvTimerCorners)[number];
export const tvTimerCornerLabels: Record<TvTimerCorner, string> = { "kiri-bawah": "Kiri bawah", "kanan-bawah": "Kanan bawah" };
export const tvTimerCorner = (value: unknown): TvTimerCorner => ((tvTimerCorners as readonly unknown[]).includes(value) ? value as TvTimerCorner : "kiri-bawah");

/** Setelah waktunya tiba, hitungan masih tampil "Waktunya" selama ini, lalu dilewati. */
export const TV_TIMER_GRACE_MS = 10 * 60_000;
/** Timer: paling singkat 1 menit, paling lama 12 jam. */
export const TV_TIMER_MINUTES = { least: 1, most: 720 } as const;
/** Pilihan cepat untuk timer, dalam menit. */
export const tvTimerQuick = [5, 10, 15, 30, 60] as const;

/*
 * Tampilan hitungan sebagai tayangan (15 Des 2026, permintaan pemilik): digital (kotak angka, bawaan),
 * jam pasir dengan angka, atau jam analog. Jam pasir dan analog menggambar bagian waktu yang tersisa:
 * dari saat hitungan dipasang (`extra.from`) sampai waktu tujuannya. Disimpan di `extra.style`.
 */
export const tvTimerStyles = ["digital", "jam_pasir", "analog"] as const;
export type TvTimerStyle = (typeof tvTimerStyles)[number];
export const tvTimerStyleLabels: Record<TvTimerStyle, string> = { digital: "Digital", jam_pasir: "Jam pasir dengan angka", analog: "Jam analog" };
export const tvTimerStyleHints: Record<TvTimerStyle, string> = {
  digital: "Kotak angka hari, jam, menit, dan detik.",
  jam_pasir: "Pasirnya turun sesuai sisa waktu, angkanya di samping.",
  analog: "Bagian berwarna di jam menunjukkan sisa waktu, angkanya di bawah.",
};
export const tvTimerStyle = (value: unknown): TvTimerStyle => ((tvTimerStyles as readonly unknown[]).includes(value) ? value as TvTimerStyle : "digital");
/**
 * Bagian waktu yang masih tersisa, 0 sampai 1: dari `from` (saat hitungan dipasang) sampai `at`.
 * Tanpa `from` yang terbaca, dihitung dari satu jam.
 */
export function timerShare(at: string, now: number, from?: string): number {
  const target = Date.parse(at);
  if (!Number.isFinite(target)) return 0;
  const start = from ? Date.parse(from) : NaN;
  const whole = Number.isFinite(start) && start < target ? target - start : 3_600_000;
  return Math.min(1, Math.max(0, (target - now) / whole));
}

/** Hitungan yang tetap di sudut layar, seperti yang diterima TV. */
export type TvTimerPin = { id: string; title: string; note: string; at: string; corner: TvTimerCorner };

export type TvTimerParts = { days: number; hours: number; minutes: number; seconds: number; done: boolean };
/** Sisa waktu ke `at`, dibulatkan ke atas per detik: 0,2 detik lagi masih tampil 1 detik. */
export function timerParts(at: string, now: number): TvTimerParts {
  const target = Date.parse(at);
  const total = Number.isFinite(target) ? Math.max(0, Math.ceil((target - now) / 1000)) : 0;
  return {
    days: Math.floor(total / 86_400), hours: Math.floor((total % 86_400) / 3_600),
    minutes: Math.floor((total % 3_600) / 60), seconds: total % 60, done: total === 0,
  };
}
/** Waktunya sudah lewat dan masa "Waktunya" juga habis: tayangannya dilewati. */
export const timerExpired = (at: string, now: number) => !Number.isFinite(Date.parse(at)) || now - Date.parse(at) >= TV_TIMER_GRACE_MS;

const two = (value: number) => String(value).padStart(2, "0");
/** Bagian yang digambar sebagai angka besar: hari hanya bila ada, lalu jam, menit, detik. */
export function timerUnits(parts: TvTimerParts): { value: string; unit: string }[] {
  return [
    ...(parts.days > 0 ? [{ value: String(parts.days), unit: "hari" }] : []),
    ...(parts.days > 0 || parts.hours > 0 ? [{ value: two(parts.hours), unit: "jam" }] : []),
    { value: two(parts.minutes), unit: "menit" },
    { value: two(parts.seconds), unit: "detik" },
  ];
}
/** Sisa waktu untuk kotak kecil di sudut: "05:09", "1:05:09", atau "2 hari 03:15" (detik tidak muat bersama hari). */
export function timerClock(parts: TvTimerParts): string {
  if (parts.done) return "Waktunya";
  if (parts.days > 0) return `${parts.days} hari ${two(parts.hours)}:${two(parts.minutes)}`;
  if (parts.hours > 0) return `${parts.hours}:${two(parts.minutes)}:${two(parts.seconds)}`;
  return `${two(parts.minutes)}:${two(parts.seconds)}`;
}
/** Sisa waktu dalam satu kalimat pendek, untuk papan lite dan pembaca layar. */
export function timerWords(parts: TvTimerParts): string {
  if (parts.done) return "Waktunya tiba";
  if (parts.days > 0) return `${parts.days} hari ${parts.hours} jam lagi`;
  if (parts.hours > 0) return `${parts.hours} jam ${parts.minutes} menit lagi`;
  if (parts.minutes > 0) return `${parts.minutes} menit lagi`;
  return `${parts.seconds} detik lagi`;
}

const dayFormat = new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Jakarta" });
const clockFormat = new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "Asia/Jakarta" });
/** "Rabu, 16 Desember · 14.00 WIB", titik waktu hitungan dalam kata. */
export function timerWhen(at: string): string {
  const moment = new Date(at);
  if (Number.isNaN(moment.getTime())) return "";
  return `${dayFormat.format(moment)} · ${clockFormat.format(moment).replace(":", ".")} WIB`;
}
