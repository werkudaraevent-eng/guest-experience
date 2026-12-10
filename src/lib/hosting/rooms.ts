import { overlaps, wibInstant, type Room } from "@/lib/pra-wam/appraisal";
import { roomPeople } from "@/lib/pra-wam/floor-plan";
import { zoneSpan } from "@/lib/pra-wam/zone";
import { TV_DEFAULT_MIN } from "./visit";

/*
 * The room of a visit (10 Dec 2026): picked from the office floor plan that WAM Book and WG Coffee
 * already use (pw_rooms, edited in Admin WAM → Ruang dan denah), with the room's bookings at the
 * visit's hours beside it so two meetings do not land in one room. HR/GA tick which rooms guests may
 * use; the visit still keeps the room as its name (details.venue), so the BEO and old visits read as
 * before. Nothing here books a room: it only shows what is already booked.
 */

/** One booking or Pra WAM session that holds a room during the visit: what it is and who made it (the same Book shows every employee). */
export type RoomUse = { roomId: string; title: string; by: string; startsAt: string; endsAt: string };
/** What /api/hosting/rooms answers: every room of the plan, and the uses of the visit's hours (none without hours). `ready` is false when the rooms cannot be read yet. */
export type RoomsAnswer = { rooms: Room[]; uses: RoomUse[]; ready: boolean };
/** The visit's hours as instants; `estimated` when no end time was given (then two hours, as the lobby TV takes it). */
export type VisitSlot = { startsAt: string; endsAt: string; estimated: boolean };

const minutesOf = (time: string) => { const [hour = 0, minute = 0] = time.split(":").map(Number); return hour * 60 + minute; };
const clock = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

/** "2026-12-10", "10:00", "" → 10:00 to 12:00 WIB (estimated); an end before the start counts as none. */
export function visitSlot(visit: { date: string; time: string; endTime: string }): VisitSlot {
  const start = minutesOf(visit.time);
  const given = visit.endTime ? minutesOf(visit.endTime) : -1;
  const estimated = given <= start;
  const end = Math.min(24 * 60 - 1, estimated ? start + TV_DEFAULT_MIN : given);
  return { startsAt: wibInstant(visit.date, clock(start)), endsAt: wibInstant(visit.date, clock(end)), estimated };
}

/** A schedule entry as daySchedule (src/lib/server/pra-wam/appraisal.ts) gives it, bookings and sessions alike. */
type ScheduleEntry = { roomId: string; title: string; startsAt: string; endsAt: string; bookedBy: { name: string } };
/** The entries that overlap the slot (WAM's own overlap rule), earliest first, as uses. */
export function usesIn(entries: readonly ScheduleEntry[], slot: Pick<VisitSlot, "startsAt" | "endsAt">): RoomUse[] {
  return entries.filter(entry => overlaps(entry, slot)).sort((a, b) => a.startsAt.localeCompare(b.startsAt))
    .map(entry => ({ roomId: entry.roomId, title: entry.title.trim() || "Booking", by: entry.bookedBy.name, startsAt: entry.startsAt, endsAt: entry.endsAt }));
}

export type VenueTone = "free" | "busy";
/** A room's state for the visit: free, or busy with the uses that hold it. `text` is the short word under its name. */
export type VenueStatus = { tone: VenueTone; text: string; uses: RoomUse[] };
/** "10.00–11.00 · Rapat tim (Budi)". */
export const usageLine = (use: RoomUse) => `${zoneSpan(use.startsAt, use.endsAt, "WIB")} · ${use.title}${use.by ? ` (${use.by})` : ""}`;
export function venueStatus(roomId: string, uses: readonly RoomUse[]): VenueStatus {
  const mine = uses.filter(use => use.roomId === roomId);
  if (!mine.length) return { tone: "free", text: "Kosong", uses: [] };
  return { tone: "busy", text: `Terpakai ${zoneSpan(mine[0].startsAt, mine[0].endsAt, "WIB")}${mine.length > 1 ? ` dan ${mine.length - 1} lainnya` : ""}`, uses: mine };
}

/** The ticked rooms, in the plan's own order (pw_rooms.sort_order); an id of a room that is gone is left out. */
export const tickedRooms = (rooms: readonly Room[], ids: readonly string[]): Room[] => rooms.filter(room => ids.includes(room.id));
/**
 * The old free-text list (hosting_settings.venues), kept as quick picks for places outside the plan;
 * a name that is also a ticked room is not offered twice.
 */
export function otherPlaces(venues: readonly string[], ticked: readonly Pick<Room, "name">[]): string[] {
  const names = new Set(ticked.map(room => room.name.trim().toLowerCase()));
  return venues.filter(place => !names.has(place.trim().toLowerCase()));
}
/** "Muat 8 orang · TV, Whiteboard" style line of a room, for the lists beside the plan. */
export const roomLine = (room: Room) => [roomPeople(room), ...(room.facilities ?? []).slice(0, 3)].join(" · ");

/** Made-up rooms for the prototype (/dev-preview/hosting), on their spots of the plan by name. */
export const SAMPLE_ROOMS: Room[] = ([
  ["r-limasan", "Limasan", 30, ["Proyektor", "Sound"]], ["r-vasuki", "Vasuki", 12, ["TV"]], ["r-nagapadma", "Nagapadma", 8, ["TV", "Whiteboard"]],
  ["r-ananta", "CFC Ananta Room", 10, ["TV"]], ["r-antareja", "Antareja", 6, []], ["r-communal", "Communal Space", 20, []],
] as const).map(([id, name, capacity, facilities]) => ({ id, slug: id.slice(2), name, kind: "utama", capacity, bookable: true, minPeople: null, planKey: null, facilities: [...facilities] }));
/** The prototype's rooms for a visit: Vasuki is taken for the first hour of any visit, so the busy state shows. */
export function sampleRooms(slot?: Pick<VisitSlot, "startsAt"> | null): RoomsAnswer {
  if (!slot) return { rooms: SAMPLE_ROOMS, uses: [], ready: true };
  const end = new Date(new Date(slot.startsAt).getTime() + 3_600_000).toISOString();
  return { rooms: SAMPLE_ROOMS, uses: [{ roomId: "r-vasuki", title: "Rapat tim kreatif", by: "Sari Contoh", startsAt: slot.startsAt, endsAt: end }], ready: true };
}
