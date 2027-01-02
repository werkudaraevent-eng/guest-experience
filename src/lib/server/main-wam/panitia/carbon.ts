import "server-only";
import { extraTotals } from "@/lib/main-wam/panitia/carbon-extra";
import { carbonDataFrom, carbonEstimate, nightsBetween, type CarbonResult } from "@/lib/main-wam/panitia/carbon";
import { wibDate } from "@/lib/main-wam/rundown";
import type { MainWamSettings } from "@/lib/main-wam/types";
import { currentForm } from "../../pra-wam/questionnaire";
import { allSessions, listTrips } from "../read";
import { samplePeople } from "@/lib/main-wam/sample";
import { mainWamEventPeople } from "../people";
import { carbonExtras, shownExtras } from "./carbon-extra";
import { sharedRead } from "../../shared-read";
import { db } from "./common";

/*
 * Jejak karbon from what Admin WAM already holds (no form for anyone): the event's people, the
 * rooms of HR's pairing (Kuesioner → Kamar) that have someone in them × the nights between check-in
 * and check-out (or the event's first and last day), the trips' km and buses, the rundown's meals,
 * the hotel's bills once filled in (Info acara), and what the panitia added (carbon-extra.ts). Never throws: null when it cannot be counted.
 */

/** Rooms of HR's pairing with at least one person (0 before the pairing exists). */
async function roomsInUse(failed?: () => void): Promise<number> {
  try {
    const form = await currentForm();
    if (!form) return 0;
    const { data, error } = await db().from("cq_stay_members").select("room_id").eq("form_id", form.id).limit(2000);
    if (error) { failed?.(); return 0; }
    return new Set((data ?? []).map(row => row.room_id as string)).size;
  } catch { failed?.(); return 0; }
}

/** Every seat listed (trip and person): the totals count them per trip, a person's own footprint reads theirs. */
async function seatRows(failed?: () => void): Promise<{ tripId: string; employeeId: string }[]> {
  const { data, error } = await db().from("mw_trip_seats").select("trip_id,employee_id").limit(5000);
  if (error) { failed?.(); return []; }
  return (data ?? []).map(row => ({ tripId: row.trip_id as string, employeeId: row.employee_id as string }));
}

/** Seats listed per trip (people on each leg). */
export function seatsPerTrip(rows: readonly { tripId: string }[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const row of rows) out.set(row.tripId, (out.get(row.tripId) ?? 0) + 1);
  return out;
}

type Facts = [people: Awaited<ReturnType<typeof mainWamEventPeople>>, rooms: number, trips: Awaited<ReturnType<typeof listTrips>>, seats: Awaited<ReturnType<typeof seatRows>>];
/** `failed` is told of a part that could not be read: the count goes on without it. */
const readFacts = (failed?: () => void): Promise<Facts> => Promise.all([mainWamEventPeople(), roomsInUse(failed), listTrips(), seatRows(failed)]);

/** How old the facts behind Beranda's card may be: an estimate of the whole event that moves with a room or a seat, not by the minute. */
export const CARBON_CARD_MS = 60_000;
/** The same facts for everyone's card. A part that fails fails them all, so nothing half read is kept; the card then counts from what it reads itself. */
const sharedFacts = sharedRead(async () => {
  let whole = true;
  const facts = await readFacts(() => { whole = false; });
  if (!whole) throw new Error("main-wam: jejak karbon terbaca sebagian");
  return facts;
}, CARBON_CARD_MS);

/**
 * What the estimate needs from Admin WAM, read once: the event's total and a person's own share both count from it.
 * `card`: for Beranda's card, from facts up to a minute old that everyone shares (the panitia's additions a few seconds); the page and Admin read them now.
 */
export async function gatherCarbon(settings: MainWamSettings, { card = false }: { card?: boolean } = {}) {
  const [[people, rooms, trips, seats], sessions, extras] = await Promise.all([card ? sharedFacts().catch(() => readFacts()) : readFacts(), allSessions(), card ? shownExtras().catch(carbonExtras) : carbonExtras()]);
  const first = settings.event.checkInAt ? wibDate(settings.event.checkInAt) : settings.event.startDate;
  const last = settings.event.checkOutAt ? wibDate(settings.event.checkOutAt) : settings.event.endDate;
  const count = settings.sampleRundown ? Object.keys(samplePeople).length : people.accounts.length;
  const nights = nightsBetween(first, last);
  const data = carbonDataFrom({ people: count, rooms, nights, trips: trips.data, seats: seatsPerTrip(seats), sessions: sessions.data, bills: settings.carbon, extra: extraTotals(extras.list.map(entry => entry.input)) });
  return { people: count, nights, trips: trips.data, seats, sessions: sessions.data, extras: extras.list, result: carbonEstimate(data) };
}

export async function carbonForEvent(settings: MainWamSettings): Promise<CarbonResult | null> {
  try {
    const { result } = await gatherCarbon(settings);
    return result.empty ? null : result;
  } catch { return null; }
}
