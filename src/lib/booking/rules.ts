import { z } from "zod";
import { appraisalRules, bookingInputSchema, clockMinutes, isWorkday, minutesClock, OUTSIDE_ROOM, slotTimes, wibDate, wibInstant, type Booking, type BookingPeriod, type Room } from "@/lib/pra-wam/appraisal";

/*
 * Booking Ruangan (/booking, 10 Nov 2026): the office's own booking app, outside WAM, on the same
 * rooms and bookings as WAM's Book ruang (so the two never clash; migration 202611100006). The
 * room rules are WAM's and the database's: 07.00–22.00, Monday–Friday, half hours, at most 4 hours,
 * 4 active bookings per person a day. What differs is here: no WAM period (any weekday from today,
 * `daysAhead` days on), no "Di luar kantor", and Internal or Eksternal with who the guest is.
 */

export const officeRules = {
  /** How far ahead a room may be booked, in days from today. */
  daysAhead: 30,
  open: appraisalRules.open, close: appraisalRules.close, stepMinutes: appraisalRules.stepMinutes,
  maxMinutes: appraisalRules.maxMinutes, maxPerDay: appraisalRules.maxPerDay,
} as const;

export const MIGRATION_BOOKING_APP = "202611100006_booking_app.sql";

const shift = (date: string, days: number) => {
  const day = new Date(`${date}T12:00:00Z`);
  day.setUTCDate(day.getUTCDate() + days);
  return day.toISOString().slice(0, 10);
};

/** The last day that can be booked today. */
export const officeLastDate = (today: string) => shift(today, officeRules.daysAhead);

/** The days a booking may be on, as bookingProblems() takes them. */
export const officePeriod = (now: Date): BookingPeriod => {
  const today = wibDate(now.toISOString());
  return { start: today, end: officeLastDate(today), message: `Ruangan bisa dipesan dari hari ini sampai ${officeRules.daysAhead} hari ke depan.` };
};

/** Every weekday from today to the last bookable day, for the date picker. */
export function officeDates(today: string): string[] {
  const dates: string[] = [];
  for (let date = today; date <= officeLastDate(today); date = shift(date, 1)) if (isWorkday(date)) dates.push(date);
  return dates;
}

export const AUDIENCES = ["internal", "eksternal"] as const;
export type Audience = (typeof AUDIENCES)[number];
export const audienceLabels: Record<Audience, string> = { internal: "Internal", eksternal: "Eksternal" };

/** What the office app sends: WAM's booking, always in a room, with who it is for. */
export const officeBookingSchema = bookingInputSchema.and(z.object({
  audience: z.enum(AUDIENCES, "Pilih Internal atau Eksternal.").default("internal"),
  externalNote: z.string().trim().max(200, "Keterangan tamu paling panjang 200 karakter.").default(""),
})).superRefine((input, context) => {
  if (input.roomId === OUTSIDE_ROOM) context.addIssue({ code: "custom", path: ["roomId"], message: "Pilih ruangan." });
  if (input.audience === "eksternal" && input.externalNote.length < 2) context.addIssue({ code: "custom", path: ["externalNote"], message: "Isi nama tamu atau perusahaannya." });
}).transform(input => ({ ...input, purpose: "wam" as const }));
export type OfficeBookingInput = z.infer<typeof officeBookingSchema>;

/** A booking as the office app shows it: where it was made, and who it is for (once migrated). */
export type OfficeBooking = Booking & {
  source: "wam" | "kantor"; audience: Audience; externalNote: string; mine: boolean;
  /** The full name of the administration staff member who made it for the booker; absent when the booker did. */
  createdBy?: string;
};

/**
 * Booking Ruangan has no fewest-people rule (11 Nov 2026, the owner): any room may be booked by
 * however few, only its capacity counts. WAM keeps `minPeople` (no one-on-one in the big room).
 */
export const withoutMinimum = <R extends Pick<Room, "minPeople">>(room: R): R => ({ ...room, minPeople: null });

/** "10:00" + 90 → "11:30". */
export const endOf = (start: string, minutes: number) => minutesClock(clockMinutes(start) + minutes);

/** The first half hour on `date` that has not started, or null when the day is over (or the date passed). */
export function nextStart(date: string, now: Date): string | null {
  return slotTimes().slice(0, -1).find(time => new Date(wibInstant(date, time)) > now) ?? null;
}

/** Whether a booking being changed is already running and keeps its start: that start may stay although it has passed. */
export const startKept = (before: { startsAt: string }, input: { date: string; start: string }, now: Date) =>
  new Date(before.startsAt) <= now && Date.parse(before.startsAt) === Date.parse(wibInstant(input.date, input.start));
