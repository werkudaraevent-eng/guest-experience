import { NO_DETAILS, type Details } from "@/lib/hosting/fields";
import type { FoodAnswer, Guest, GuestState, LogEntry, Minisite, Rsvp, Visit, FirstVisit, GuestMode, Meal, TvSetting } from "@/lib/hosting/visit";

/*
 * Rows of the Hosting tables to the Visit the app draws, and back to what a stranger may see
 * (8 Dec 2026). Pure, no database: the rules of who sees what live here so they can be tested.
 */

export type VisitRow = {
  id: string; owner_id: string; owner_name: string; title: string; visit_date: string; start_time: string; end_time: string; place: string; pic: string;
  mode: GuestMode; minisite: Minisite; purpose: string; meal: Meal; meal_note: string; companions: string; first_visit: FirstVisit; company: string;
  details: Partial<Details> | null; tv: Partial<TvSetting> | null; ga_sent: boolean; status: "aktif" | "batal";
};
export type GuestRow = {
  id: string; visit_id: string; sort_order: number; name: string; phone: string; contact: string; people: number | null; position: string; state: GuestState; food: FoodAnswer | null; token: string; code?: string | null; rsvp: "" | Rsvp; reply: { partySize?: number } | null;
};
export type LogRow = { visit_id: string; at: string; text: string };

/** "2026-12-08T02:15:00Z" → "2026-12-08T09:15", the local (WIB) time the app writes history in. */
export function wib(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(date).map(part => [part.type, part.value]));
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}
/** Today in WIB, "2026-12-08". */
export const todayWib = (now: Date = new Date()): string => wib(now.toISOString()).slice(0, 10);

export function toVisit(row: VisitRow, guests: GuestRow[], log: LogRow[]): Visit {
  return {
    id: row.id, title: row.title, date: row.visit_date, time: row.start_time, endTime: row.end_time, place: row.place, pic: row.pic, owner: row.owner_name,
    mode: row.mode, minisite: row.minisite, purpose: row.purpose, meal: row.meal, mealNote: row.meal_note, companions: row.companions, firstVisit: row.first_visit, company: row.company,
    gaSent: row.ga_sent, details: { ...NO_DETAILS, ...(row.details ?? {}) }, tv: row.tv && Object.keys(row.tv).length ? row.tv : undefined,
    guests: [...guests].sort((a, b) => a.sort_order - b.sort_order).map((guest): Guest => ({
      id: guest.id, name: guest.name, phone: guest.phone, state: guest.state,
      ...(guest.contact ? { contact: guest.contact } : {}), ...(guest.people ? { people: guest.people } : {}), ...(guest.position ? { position: guest.position } : {}), ...(guest.food ? { food: guest.food } : {}),
      token: guest.code ?? guest.token, ...(guest.rsvp ? { rsvp: guest.rsvp } : {}), ...(guest.rsvp === "ya" && guest.reply?.partySize && guest.reply.partySize > 1 ? { party: guest.reply.partySize } : {}),
    })),
    log: [...log].sort((a, b) => a.at.localeCompare(b.at)).map((entry): LogEntry => ({ at: wib(entry.at), text: entry.text })),
  };
}

/**
 * What a person who is neither the owner nor HR/GA gets of someone else's visit (decided 8 Dec 2026:
 * guests, their numbers and the notes are read only by the owner and HR/GA): when, where, who made
 * it, how many guests and how far the invitations are. Guests come as "Tamu 1", "Tamu 2" … with
 * only their state, so counts and the progress bar still work.
 */
export function redact(visit: Visit): Visit {
  return {
    ...visit, purpose: "", mealNote: "", companions: "", company: "", details: { ...NO_DETAILS }, log: [], tv: undefined,
    guests: visit.guests.map((guest, index) => ({ id: guest.id, name: `${visit.mode === "perusahaan" ? "Perusahaan" : "Tamu"} ${index + 1}`, phone: "", state: guest.state })),
  };
}

export type Viewer = { id: string; manager: boolean };
export const canSee = (viewer: Viewer, ownerId: string): boolean => viewer.manager || viewer.id === ownerId;
/** The visit as this viewer may read it. */
export const forViewer = (viewer: Viewer, ownerId: string, visit: Visit): Visit => canSee(viewer, ownerId) ? visit : redact(visit);
