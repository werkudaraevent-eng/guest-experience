import "server-only";
import type { PeopleGroup } from "@/components/pra-wam/PeoplePicker";
import { nextStart, officeDates, type Audience, type OfficeBooking } from "@/lib/booking/rules";
import { draftHours, wibDate, wibTime, type Person, type Room } from "@/lib/pra-wam/appraisal";
import { participantGroups } from "@/lib/pra-wam/units";
import { ServiceError } from "../config";
import { listPeople, memberDepartments } from "../pra-wam/appraisal";
import type { Member } from "../pra-wam/session";
import { listUnits } from "../pra-wam/units";
import { officeBookingToEdit, officeDay } from "./bookings";

export type RoomFormQuery = { date?: string; room?: string; edit?: string };
export type RoomDraft = {
  date: string; start: string; end: string; roomId: string; title: string; description: string;
  participants: string[]; audience: Audience; externalNote: string;
};

/** Everything the booking form starts with (GET /api/booking/form), for a new booking or one being changed. */
export type RoomFormData = {
  editId?: string;
  /** The booking being changed is already running: its day and start stay as they are. */
  running: boolean;
  initial: RoomDraft; dates: string[]; now: string; rooms: Room[]; dayBookings: OfficeBooking[];
  people: Person[]; groups: PeopleGroup[]; departments: string[];
  /** The day asked for when it could not be booked; `initial.date` is the one offered instead. */
  moved: string | null;
};

/** The days that still have an hour to book: today only until its last half hour has started. */
export const openDates = (now: Date) => officeDates(wibDate(now.toISOString())).filter(date => nextStart(date, now));

export async function roomFormData(member: Member, query: RoomFormQuery, now = new Date()): Promise<RoomFormData> {
  const dates = openDates(now);
  let initial: RoomDraft;
  let moved: string | null = null;
  let running = false;
  if (query.edit) {
    const booking = await officeBookingToEdit(query.edit, member);
    if (new Date(booking.endsAt) <= now) throw new ServiceError(409, "Booking ini sudah selesai, jadi tidak bisa diubah.");
    running = new Date(booking.startsAt) <= now;
    initial = {
      date: wibDate(booking.startsAt), start: wibTime(booking.startsAt), end: wibTime(booking.endsAt), roomId: booking.roomId, title: booking.title,
      description: booking.description, participants: (booking.participants ?? []).map(person => person.id), audience: booking.audience, externalNote: booking.externalNote,
    };
  } else {
    const date = query.date && dates.includes(query.date) ? query.date : dates[0];
    if (query.date && query.date !== date) moved = query.date;
    initial = { date, ...draftHours(date, now), roomId: query.room ?? "", title: "", description: "", participants: [], audience: "internal", externalNote: "" };
  }
  const [day, everyone, units, departments] = await Promise.all([officeDay(initial.date, member), listPeople(), listUnits(), memberDepartments(member.id).catch(() => [])]);
  if (!day.rooms.some(room => room.id === initial.roomId)) initial.roomId = "";
  const people = everyone.filter(person => person.active).map(({ id, name, fullName, department }) => ({ id, name, fullName, department }));
  return {
    editId: query.edit, running, initial, dates: dates.includes(initial.date) ? dates : [initial.date, ...dates], now: now.toISOString(),
    rooms: day.rooms, dayBookings: day.bookings, people, groups: participantGroups(people, member.id, units.units, units.memberships), departments, moved,
  };
}
