import { clockMinutes, bookingWhere, wibDate, wibTime, clockLabel } from "@/lib/pra-wam/appraisal";
import { audienceLabels, type OfficeBooking } from "./rules";

/*
 * Kelola → Semua booking: the filter and what it leaves, shared by the page and its Excel file, so
 * the file always holds exactly the bookings on screen.
 */

export type ManageFilters = { dari?: string; sampai?: string; q?: string; ruang?: string; untuk?: string };
/** At most six weeks at once. */
const MAX_DAYS = 41;

const shift = (date: string, days: number) => {
  const day = new Date(`${date}T12:00:00Z`);
  day.setUTCDate(day.getUTCDate() + days);
  return day.toISOString().slice(0, 10);
};
const isDay = (date?: string): date is string => !!date && /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(Date.parse(`${date}T12:00:00Z`));

/** The days asked for: two weeks from today by default; `cut` when more than six weeks were asked. */
export function manageRange(filters: ManageFilters, today: string): { from: string; to: string; cut: boolean } {
  const from = isDay(filters.dari) ? filters.dari : today;
  const wanted = isDay(filters.sampai) && filters.sampai >= from ? filters.sampai : shift(from, 13);
  const last = shift(from, MAX_DAYS);
  return { from, to: wanted > last ? last : wanted, cut: wanted > last };
}

/** The bookings the filter leaves; WAM sessions only hold a room and are never listed. */
export function filterBookings(bookings: OfficeBooking[], filters: ManageFilters): OfficeBooking[] {
  const query = (filters.q ?? "").trim().toLowerCase();
  return bookings.filter(item => !item.isSession)
    .filter(item => !filters.ruang || item.roomId === filters.ruang)
    .filter(item => !filters.untuk || item.audience === filters.untuk)
    .filter(item => !query || [item.title, item.bookedBy.name, item.bookedBy.fullName ?? "", item.bookedBy.department, item.externalNote].join(" ").toLowerCase().includes(query));
}

const weekday = (date: string) => new Intl.DateTimeFormat("id-ID", { weekday: "long", timeZone: "UTC" }).format(new Date(`${date}T12:00:00Z`));

/** The file's columns, with their widths in Excel. */
const COLUMNS: [string, number][] = [
  ["Tanggal", 12], ["Hari", 10], ["Mulai", 8], ["Selesai", 8], ["Durasi (menit)", 10], ["Ruangan", 24], ["Kegiatan", 36], ["Pemesan", 28],
  ["Departemen", 24], ["Jumlah orang", 10], ["Internal/Eksternal", 12], ["Tamu/perusahaan", 28], ["Dibuat oleh", 28], ["Dibuat di", 18],
];

/** One row per booking under a header row, dates as 2026-12-30 so they sort in Excel. */
export function bookingSheet(bookings: OfficeBooking[], rooms: { id: string; name: string }[]) {
  return {
    name: "Booking", widths: COLUMNS.map(([, width]) => width),
    rows: [COLUMNS.map(([label]) => label), ...bookings.map((item): (string | number | null)[] => {
      const date = wibDate(item.startsAt), start = wibTime(item.startsAt), end = wibTime(item.endsAt);
      const booker = item.bookedBy.fullName ?? item.bookedBy.name;
      return [
        date, weekday(date), clockLabel(start), clockLabel(end), clockMinutes(end) - clockMinutes(start), bookingWhere(item, rooms), item.title, booker,
        item.bookedBy.department, item.participants ? item.participants.length + 1 : null, audienceLabels[item.audience], item.externalNote,
        item.createdBy ?? booker, item.source === "kantor" ? "Booking Ruangan" : "WAM",
      ];
    })],
  };
}
