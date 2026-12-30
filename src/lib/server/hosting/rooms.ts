import "server-only";
import { usesIn, visitSlot, type RoomsAnswer } from "@/lib/hosting/rooms";
import type { RoomsQuery } from "@/lib/hosting/schemas";
import { ServiceError } from "../config";
import { daySchedule, listRooms } from "../pra-wam/appraisal";
import type { Member } from "../pra-wam/session";

/*
 * The office rooms for Hosting (10 Dec 2026): every room of the floor plan (pw_rooms, the ones WAM
 * Book and Booking Ruangan use) and, for a visit's hours, the bookings and Pra WAM sessions that hold
 * a room then, read through WAM's own day schedule so the overlap rule is the one Book uses. Titles and
 * bookers are what Book already shows every employee; descriptions and participants never leave here.
 * Before the WAM tables exist the answer is empty and not ready: Hosting still works with typed rooms.
 */

/** All rooms, and the uses of the slot when a date and a start time are given. */
export async function roomsFor(member: Member, query: RoomsQuery): Promise<RoomsAnswer> {
  try {
    const rooms = await listRooms();
    if (!query.date || !query.time) return { rooms, uses: [], ready: true };
    const slot = visitSlot({ date: query.date, time: query.time, endTime: query.end ?? "" });
    const { bookings } = await daySchedule(query.date, member);
    return { rooms, uses: usesIn(bookings, slot), ready: true };
  } catch (error) {
    if (error instanceof ServiceError && error.status === 503) return { rooms: [], uses: [], ready: false };
    throw error;
  }
}

/** Every room for Admin Hosting's Pengaturan (ticking which guests may use); none before the WAM tables exist. */
export async function allRooms() {
  try { return await listRooms(); } catch (error) {
    if (error instanceof ServiceError && error.status === 503) return [];
    throw error;
  }
}
