import type { MwTrip, MwTripSeat } from "../types";

/*
 * Detail kursi (Perjalanan, 23 Dec 2026): the seat map of one train step, coach by coach, columns
 * A B | lorong | C D, rows from 1 to the highest row used. The seat text is read with the same rules
 * as the ticket (ticketOf: "Gerbong EKS-4 · Kursi 12C"). Only the name and department of each person
 * travel to the phone (no ids, no questionnaire data). Pure.
 */

export const SEAT_LETTERS = ["A", "B", "C", "D"] as const;
export type SeatLetter = (typeof SEAT_LETTERS)[number];

/** A typo such as "120A" must not draw 120 rows: past this the seat is listed under "Kursi lain". */
export const MAX_SEAT_ROW = 40;

/** The other seat on the same side of the aisle. */
export const SEATMATE_LETTER: Record<SeatLetter, SeatLetter> = { A: "B", B: "A", C: "D", D: "C" };

export type SeatPerson = { name: string; department: string };
export type SeatCell = { code: string; row: number; letter: SeatLetter; person: SeatPerson | null; me: boolean; mate: boolean };
/** One coach: `rows[i]` is row i + 1, always four cells in the order A, B, C, D. */
export type CoachMap = { coach: string; rows: SeatCell[][] };
export type OtherSeat = { name: string; seat: string; me: boolean };
export type SeatMap = {
  coaches: CoachMap[];
  /** The viewer's own seat on this train, when it can be read. */
  mine: { coach: string; code: string } | null;
  /** Who sits next to the viewer (same coach, row and side of the aisle); null when that seat is empty. */
  mate: SeatPerson | null;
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

/** The seat map of one trip: every seat on it, the viewer marked "me", their seatmate marked "mate". */
export function seatMapOf(tripId: string, seats: readonly MwTripSeat[], meId: string, people: ReadonlyMap<string, SeatPerson>): SeatMap {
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
  for (const seat of onTrip) {
    const me = seat.employeeId === meId;
    const parsed = trainSeatOf(seat.seat);
    const cells = parsed ? coaches.get(parsed.coach) ?? new Map<string, SeatCell>() : null;
    if (!parsed || !cells || cells.has(parsed.code)) { others.push({ name: personOf(seat.employeeId).name, seat: seat.seat.trim(), me }); continue; }
    cells.set(parsed.code, { code: parsed.code, row: parsed.row, letter: parsed.letter, person: personOf(seat.employeeId), me, mate: false });
    coaches.set(parsed.coach, cells);
    if (me) mine = { coach: parsed.coach, code: parsed.code };
  }
  let mate: SeatPerson | null = null;
  if (mine) {
    const own = coaches.get(mine.coach)!.get(mine.code)!;
    const next = coaches.get(mine.coach)!.get(`${own.row}${SEATMATE_LETTER[own.letter]}`);
    if (next?.person) { next.mate = true; mate = next.person; }
  }
  return {
    coaches: [...coaches.entries()].sort(([a], [b]) => byText(a, b)).map(([coach, cells]) => {
      const last = Math.max(...[...cells.values()].map(cell => cell.row));
      const rows = Array.from({ length: last }, (_, index) => SEAT_LETTERS.map(letter => {
        const code = `${index + 1}${letter}`;
        return cells.get(code) ?? { code, row: index + 1, letter, person: null, me: false, mate: false };
      }));
      return { coach, rows };
    }),
    mine,
    mate,
    others: others.sort((a, b) => Number(b.me) - Number(a.me) || byText(a.name, b.name) || byText(a.seat, b.seat)),
  };
}

/** The seat map of every train step that has at least one seat on the map, by trip id. */
export function seatMapsOf(trips: readonly MwTrip[], seats: readonly MwTripSeat[], meId: string, people: ReadonlyMap<string, SeatPerson>): Record<string, SeatMap> {
  const out: Record<string, SeatMap> = {};
  for (const trip of trips) {
    if (trip.kind !== "kereta") continue;
    const map = seatMapOf(trip.id, seats, meId, people);
    if (map.coaches.length) out[trip.id] = map;
  }
  return out;
}

/** The coach to open on: the viewer's own, else the first. */
export const openingCoach = (map: SeatMap) => map.mine?.coach ?? map.coaches[0]?.coach ?? "";
