import type { MwTrip, MwTripSeat, TripGuest } from "../types";

/*
 * Detail kursi (Perjalanan, 23 Dec 2026): the seat map of one train step, coach by coach, columns
 * A B | lorong | C D. A coach that fits KAI's eksekutif layout is drawn whole (EXECUTIVE_COACH), any
 * other one from row 1 to the highest row used. The seat text is read with the same rules
 * as the ticket (ticketOf: "Gerbong EKS-4 · Kursi 12C"). Only the name and department of each person
 * travel to the phone (no ids, no questionnaire data). Pure.
 */

export const SEAT_LETTERS = ["A", "B", "C", "D"] as const;
export type SeatLetter = (typeof SEAT_LETTERS)[number];

/** A typo such as "120A" must not draw 120 rows: past this the seat is listed under "Kursi lain". */
export const MAX_SEAT_ROW = 40;

/** The other seat on the same side of the aisle. */
export const SEATMATE_LETTER: Record<SeatLetter, SeatLetter> = { A: "B", B: "A", C: "D", D: "C" };

/**
 * KAI's eksekutif coach (50 seats): 13 rows, and at the two doors a single seat, so 1D and 13A do not
 * exist. Source: https://keretaapikita.com/denah-kursi-kereta-eksekutif-ss-new-generation/
 */
export const EXECUTIVE_COACH = { rows: 13, missing: ["1D", "13A"] as readonly string[] };

export type SeatPerson = { name: string; department: string };
/**
 * Whose seat it is. `ours`: someone of WAM sits there. `empty`: next to someone of WAM, with no name on
 * our list. `outside`: any other seat, so not on our list and for other passengers. `none`: no such seat.
 */
export type SeatStatus = "ours" | "empty" | "outside" | "none";
export type SeatCell = { code: string; row: number; letter: SeatLetter; status: SeatStatus; person: SeatPerson | null; me: boolean; mate: boolean };
/** One coach: `rows[i]` is row i + 1, always four cells in the order A, B, C, D; `ours` is where WAM sits in it. */
export type CoachMap = { coach: string; rows: SeatCell[][]; ours: { count: number; from: number; to: number } };
export type OtherSeat = { name: string; seat: string; me: boolean };
export type SeatMap = {
  coaches: CoachMap[];
  /** The viewer's own seat on this train, when it can be read. */
  mine: { coach: string; code: string } | null;
  /** The seat on the viewer's own ticket, only when the map has them on another one. */
  ticket: { coach: string; code: string } | null;
  /** Who sits next to the viewer (same coach, row and side of the aisle); null when that seat is empty. */
  mate: SeatPerson | null;
  /** The viewer's seat stands alone: there is no seat next to it. */
  single: boolean;
  /** Seats whose text cannot be read as coach + row + letter. */
  others: OtherSeat[];
};

/** "Gerbong EKS-4 · Kursi 12C" → coach "EKS-4", row 12, letter "C"; null without a coach or a row + letter A to D. */
export function trainSeatOf(text: string): { coach: string; row: number; letter: SeatLetter; code: string } | null {
  const coach = /gerbong\s*([\w-]+)/i.exec(text)?.[1] ?? "";
  const chair = /kursi\s*([\w-]+)/i.exec(text)?.[1] ?? "";
  const parts = /^(\d{1,3})([A-Da-d])$/.exec(chair);
  if (!coach || !parts) return null;
  const row = Number(parts[1]);
  if (row < 1 || row > MAX_SEAT_ROW) return null;
  const letter = parts[2].toUpperCase() as SeatLetter;
  return { coach: coach.toUpperCase(), row, letter, code: `${row}${letter}` };
}

const byText = (a: string, b: string) => a.localeCompare(b, "id", { numeric: true, sensitivity: "base" });

/** Every seat of one coach, each with whose it is. */
function coachOf(coach: string, cells: ReadonlyMap<string, SeatCell>, executive: boolean): CoachMap {
  const taken = [...cells.values()].map(cell => cell.row);
  const from = Math.min(...taken), to = Math.max(...taken);
  const whole = executive && to <= EXECUTIVE_COACH.rows && !EXECUTIVE_COACH.missing.some(code => cells.has(code));
  const missing = whole ? EXECUTIVE_COACH.missing : [];
  const rows = Array.from({ length: whole ? EXECUTIVE_COACH.rows : to }, (_, index) => SEAT_LETTERS.map((letter): SeatCell => {
    const row = index + 1, code = `${row}${letter}`;
    const status = missing.includes(code) ? "none" : cells.has(`${row}${SEATMATE_LETTER[letter]}`) ? "empty" : "outside";
    return cells.get(code) ?? { code, row, letter, status, person: null, me: false, mate: false };
  }));
  return { coach, rows, ours: { count: cells.size, from, to } };
}

/**
 * The seat map of one trip: every seat on it, the viewer marked "me", their seatmate marked "mate".
 * `executive`: its coaches may be drawn with KAI's eksekutif layout. `guests`: who else travels with WAM
 * (photographers, crew), on the map by name like everyone. `ticketSeat`: the seat text on the viewer's own ticket.
 */
export function seatMapOf(tripId: string, seats: readonly MwTripSeat[], meId: string, people: ReadonlyMap<string, SeatPerson>, executive = true, guests: readonly TripGuest[] = [], ticketSeat = ""): SeatMap {
  const seen = new Set<string>();
  const onTrip = seats.filter(seat => {
    if (seat.tripId !== tripId || !seat.seat.trim() || seen.has(seat.employeeId)) return false;
    seen.add(seat.employeeId);
    return true;
  });
  const personOf = (id: string): SeatPerson => { const found = people.get(id); return { name: found?.name ?? "", department: found?.department ?? "" }; };
  const coaches = new Map<string, Map<string, SeatCell>>();
  const others: OtherSeat[] = [];
  let mine: SeatMap["mine"] = null;
  const travellers = [
    ...onTrip.map(seat => ({ seat: seat.seat, me: seat.employeeId === meId, person: personOf(seat.employeeId) })),
    ...guests.filter(guest => guest.seat.trim()).map(guest => ({ seat: guest.seat, me: false, person: { name: guest.name, department: "" } })),
  ];
  for (const seat of travellers) {
    const { me, person } = seat;
    const parsed = trainSeatOf(seat.seat);
    const cells = parsed ? coaches.get(parsed.coach) ?? new Map<string, SeatCell>() : null;
    if (!parsed || !cells || cells.has(parsed.code)) { others.push({ name: person.name, seat: seat.seat.trim(), me }); continue; }
    cells.set(parsed.code, { code: parsed.code, row: parsed.row, letter: parsed.letter, status: "ours", person, me, mate: false });
    coaches.set(parsed.coach, cells);
    if (me) mine = { coach: parsed.coach, code: parsed.code };
  }
  let mate: SeatPerson | null = null;
  if (mine) {
    const own = coaches.get(mine.coach)!.get(mine.code)!;
    const next = coaches.get(mine.coach)!.get(`${own.row}${SEATMATE_LETTER[own.letter]}`);
    if (next?.person) { next.mate = true; mate = next.person; }
  }
  const drawn = [...coaches.entries()].sort(([a], [b]) => byText(a, b)).map(([coach, cells]) => coachOf(coach, cells, executive));
  const ownRow = drawn.find(item => item.coach === mine?.coach)?.rows.find(row => row.some(cell => cell.me));
  const own = ownRow?.find(cell => cell.me);
  const printed = trainSeatOf(ticketSeat);
  return {
    coaches: drawn,
    mine,
    ticket: printed && mine && (printed.coach !== mine.coach || printed.code !== mine.code) ? { coach: printed.coach, code: printed.code } : null,
    mate,
    single: !!own && ownRow!.some(cell => cell.letter === SEATMATE_LETTER[own.letter] && cell.status === "none"),
    others: others.sort((a, b) => Number(b.me) - Number(a.me) || byText(a.name, b.name) || byText(a.seat, b.seat)),
  };
}

/** A train step whose text names another class has other coaches than eksekutif. */
const OTHER_CLASS = /\b(ekonomi|bisnis|premium|luxury|panoramic|compartment)\b/i;

/** The seat map of every train step that has at least one seat on the map, by trip id. `tickets`: the seat on each person's ticket, by trip id; only the viewer's own is used. */
export function seatMapsOf(trips: readonly MwTrip[], seats: readonly MwTripSeat[], meId: string, people: ReadonlyMap<string, SeatPerson>, guests: Readonly<Record<string, readonly TripGuest[]>> = {}, tickets: Readonly<Record<string, Readonly<Record<string, string>>>> = {}): Record<string, SeatMap> {
  const out: Record<string, SeatMap> = {};
  for (const trip of trips) {
    if (trip.kind !== "kereta") continue;
    const map = seatMapOf(trip.id, seats, meId, people, !OTHER_CLASS.test(`${trip.title} ${trip.detail}`), guests[trip.id], tickets[trip.id]?.[meId]);
    if (map.coaches.length) out[trip.id] = map;
  }
  return out;
}

/** The coach to open on: the viewer's own, else the first. */
export const openingCoach = (map: SeatMap) => map.mine?.coach ?? map.coaches[0]?.coach ?? "";
