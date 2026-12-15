/*
 * Denah duduk ITAMxBOD 2026 (15 Des 2026): where each person sits in the meeting room, drawn from the room's
 * real set-up (a long table with the TV on its far wall, windows on one side, the door on the other, and a
 * round table in the corner). Pure: the table and the room are fixed, the chairs follow the head count, and
 * the seat is dealt by name, so every phone draws the same plan and nothing is stored.
 *
 * The plan looks north: the TV is on the north wall, the table runs north to south, the head of the table is
 * at its south end. West is the window side, east the door side (how the room looks from the door).
 */

export type SeatZone = "head" | "window" | "door" | "round" | "extra";
/** A chair's middle in plan units, the way it faces (degrees clockwise, 0 = faces north) and where it stands. */
export type SeatSpot = { x: number; y: number; facing: number; zone: SeatZone; row: number };

export const SEAT_ROOM = {
  w: 360, h: 540,
  table: { x: 138, y: 74, w: 84, h: 326 },
  round: { cx: 84, cy: 458, r: 32 },
  chair: 22,
} as const;

const HEADS = 2;
const SIDE_MAX = 16;
const ROUND_MAX = 6;
const EXTRA_MAX = 8;
/** Everyone the room seats: 2 at the head, 8 a side, 6 at the round table, 8 extra chairs. */
export const SEAT_CAPACITY = HEADS + SIDE_MAX + ROUND_MAX + EXTRA_MAX;

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
const HALF = SEAT_ROOM.chair / 2;
/** Round table chair slots, in the order they fill (degrees from east, clockwise on screen): the room side first. */
const ROUND_SLOTS = [-90, -30, 30, 90, 150, -150];

/** The chairs for `total` people, in the order they are dealt: head, then the table's two sides from its south end, the round table, the extra row. */
export function seatSpots(total: number): SeatSpot[] {
  const count = clamp(Math.floor(total), 0, SEAT_CAPACITY);
  const { table, round } = SEAT_ROOM;
  const spots: SeatSpot[] = [];

  for (let i = 0; i < Math.min(count, HEADS); i += 1) {
    spots.push({ x: table.x + table.w / 2 + (i === 0 ? -20 : 20), y: table.y + table.h + 4 + HALF, facing: 0, zone: "head", row: 0 });
  }

  const side = clamp(count - HEADS, 0, SIDE_MAX);
  const rows = Math.ceil(side / 2);
  const bottom = table.y + table.h - 26;
  const top = table.y + 22;
  const spacing = rows > 1 ? Math.min(46, (bottom - top) / (rows - 1)) : 0;
  for (let n = 0; n < side; n += 1) {
    const row = Math.floor(n / 2);
    const west = n % 2 === 0;
    spots.push({
      x: west ? table.x - 4 - HALF : table.x + table.w + 4 + HALF, y: bottom - row * spacing,
      facing: west ? 90 : 270, zone: west ? "window" : "door", row: row + 1,
    });
  }

  const roundCount = clamp(count - HEADS - SIDE_MAX, 0, ROUND_MAX);
  for (let n = 0; n < roundCount; n += 1) {
    const angle = (ROUND_SLOTS[n] * Math.PI) / 180;
    const radius = round.r + 16;
    const x = round.cx + radius * Math.cos(angle);
    const y = round.cy + radius * Math.sin(angle);
    // A chair faces the table's middle: the facing vector (−cos, −sin) turned into degrees clockwise from north.
    const facing = (Math.atan2(-Math.cos(angle), Math.sin(angle)) * 180) / Math.PI;
    spots.push({ x, y, facing: Math.round((facing + 360) % 360), zone: "round", row: 0 });
  }

  const extra = clamp(count - HEADS - SIDE_MAX - ROUND_MAX, 0, EXTRA_MAX);
  for (let n = 0; n < extra; n += 1) spots.push({ x: 300, y: 110 + n * 38, facing: 270, zone: "extra", row: n + 1 });

  return spots;
}

/** Where a chair is, in words ("Sisi jendela, baris ke-3 dari ujung meja"). */
export function seatPlace(spot: SeatSpot): string {
  switch (spot.zone) {
    case "head": return "Ujung meja, menghadap TV";
    case "window": return `Sisi jendela, baris ke-${spot.row} dari ujung meja`;
    case "door": return `Sisi pintu, baris ke-${spot.row} dari ujung meja`;
    case "round": return "Meja bundar di sudut ruangan";
    case "extra": return `Kursi tambahan di sisi pintu, ke-${spot.row} dari TV`;
  }
}

export type SeatPerson = { id: string; name: string };
/** What the screen needs: how many sit, how many of them are hosts (BOD and Executive Office), and this person's chair. */
export type SeatingData = { sessionId: string; total: number; hostCount: number; mine: number | null };

const byName = (a: SeatPerson, b: SeatPerson) => a.name.localeCompare(b.name, "id") || a.id.localeCompare(b.id);

/**
 * Deals the chairs: the hosts take the head and the first rows, the session's people follow in name order.
 * A person who is both a host and in the session counts once, as a host. `mine` is null when the person is
 * not in the list or the room has no chair left for them (the committee then places them).
 */
export function assignSeats(hosts: SeatPerson[], people: SeatPerson[], meId: string): Omit<SeatingData, "sessionId"> {
  const hostIds = new Set(hosts.map(item => item.id));
  const order = [...[...hosts].sort(byName), ...people.filter(item => !hostIds.has(item.id)).sort(byName)];
  const at = order.findIndex(item => item.id === meId);
  return { total: order.length, hostCount: hostIds.size, mine: at >= 0 && at < SEAT_CAPACITY ? at : null };
}
