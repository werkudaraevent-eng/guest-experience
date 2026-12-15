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

export type SeatPerson = { id: string; name: string; department?: string };

/** Who the person is at the table, named by position: BOD, Executive Office (EO), head of their department (HOD), a secretary, or a participant. */
export type SeatRole = "bod" | "eo" | "hod" | "sekretaris" | "peserta";
export const SEAT_ROLES: readonly SeatRole[] = ["peserta", "hod", "sekretaris", "bod", "eo"];
export const seatRoleLabels: Record<SeatRole, string> = { bod: "BOD", eo: "EO", hod: "HOD", sekretaris: "Sekretaris", peserta: "Peserta" };
/** The short mark drawn on a chair (a participant has none). */
export const SEAT_ROLE_MARK: Partial<Record<SeatRole, string>> = { bod: "BOD", eo: "EO", hod: "HOD", sekretaris: "SEK" };
/** What each role means, in words. The BOD and Executive Office sit in every session; the panitia marks the HOD and the Sekretaris. */
export const seatRoleNote: Record<SeatRole, string> = { bod: "Board of Directors", eo: "Executive Office", hod: "Kepala departemen", sekretaris: "Sekretaris departemen", peserta: "Rekan sesi" };

/** A conversation starter: one of the person's answers marked "Rekan bisa lihat ini", with a short label and its lines. */
export type SeatStarter = { label: string; lines: string[] };
/** An MBTI type as four letters (INFP). */
export const MBTI_PATTERN = /^[EI][NS][TF][JP]$/;
/**
 * Who sits in one chair, for the plan's tap-to-see. Everyone in the session sees these. Answers marked for panitia,
 * HR or anonymous are not in them; the one thing from HR is the MBTI type (null for someone HR has none for, such
 * as daily workers and interns), which the panitia chose to show next to the name.
 */
export type SeatOccupant = { name: string; department: string; role: SeatRole; mbti: string | null; starters: SeatStarter[] };
/** What the screen needs: how many chairs are drawn, the person's chair, and who is in each chair (null: empty), in chair order. */
export type SeatingData = { sessionId: string; total: number; mine: number | null; seats: (SeatOccupant | null)[] };

/** One chair as the panitia set it. */
export type SeatAssignment = { seatNo: number; employeeId: string; role: SeatRole };
/** Someone who may be seated in a session: they take part in it, or they sit in every session (BOD, Executive Office). `suggested` is the role they start with. */
export type SeatCandidate = { id: string; name: string; department: string; suggested: SeatRole; /** seated, but no longer in the session's list (they were taken out after being seated) */ away?: boolean };
export type SeatPlanSession = { id: string; title: string; startsAt: string | null; endsAt: string | null; place: string };
/** One session's seating for the admin: who may sit, and who sits where. */
export type SeatPlan = { migrated: boolean; session: SeatPlanSession; candidates: SeatCandidate[]; seats: SeatAssignment[] };

/** The chairs drawn for what is seated: enough for the highest chair number and for everyone seated. */
export const chairCount = (seatNos: readonly number[]): number =>
  seatNos.length ? clamp(Math.max(seatNos.length, Math.max(...seatNos) + 1), 1, SEAT_CAPACITY) : 0;

const byName = (a: SeatPerson, b: SeatPerson) => a.name.localeCompare(b.name, "id") || a.id.localeCompare(b.id);
const rank = (item: SeatCandidate) => (item.suggested === "bod" ? 0 : item.suggested === "eo" ? 1 : 2);

/**
 * "Bagi otomatis": seats whoever has no chair yet in the lowest free chairs, the BOD first, then the Executive
 * Office, then everyone else by name. Each starts with their suggested role. Chairs already set are never moved.
 * People beyond the room's chairs get none.
 */
export function autoSeats(candidates: readonly SeatCandidate[], existing: readonly SeatAssignment[]): SeatAssignment[] {
  const seated = new Set(existing.map(item => item.employeeId));
  const taken = new Set(existing.map(item => item.seatNo));
  const order = [...candidates].filter(item => !seated.has(item.id)).sort((a, b) => rank(a) - rank(b) || byName(a, b));
  const out: SeatAssignment[] = [];
  let seatNo = 0;
  for (const person of order) {
    while (taken.has(seatNo)) seatNo += 1;
    if (seatNo >= SEAT_CAPACITY) break;
    out.push({ seatNo, employeeId: person.id, role: person.suggested });
    taken.add(seatNo);
  }
  return out;
}

/** How many people may sit in a session: its participants plus the BOD and Executive Office, each counted once (the tab says "N dari M sudah dapat kursi"). */
export const seatHeadcount = (memberIds: readonly string[], hostIds: Iterable<string>): number => new Set([...memberIds, ...hostIds]).size;

/**
 * The chairs next to one chair, by index: `beside` are the neighbours along the table (the row before and
 * after, the other head chair, the next chair round the table), `across` is the chair opposite, if filled.
 */
export function seatNeighbors(spots: SeatSpot[], index: number): { beside: number[]; across: number | null } {
  const me = spots[index];
  if (!me) return { beside: [], across: null };
  const find = (zone: SeatZone, row: number) => spots.findIndex(item => item.zone === zone && item.row === row);
  const keep = (list: number[]) => list.filter(at => at >= 0 && at !== index);
  switch (me.zone) {
    case "head": return { beside: keep(spots.flatMap((item, at) => (item.zone === "head" ? [at] : []))), across: null };
    case "window": case "door": {
      const head = spots.findIndex(item => item.zone === "head" && (me.zone === "window" ? item.x < SEAT_ROOM.table.x + SEAT_ROOM.table.w / 2 : item.x > SEAT_ROOM.table.x + SEAT_ROOM.table.w / 2));
      const other = find(me.zone === "window" ? "door" : "window", me.row);
      return { beside: keep([find(me.zone, me.row - 1), find(me.zone, me.row + 1), ...(me.row === 1 ? [head] : [])]), across: other >= 0 ? other : null };
    }
    case "round": {
      const ring = spots.flatMap((item, at) => (item.zone === "round" ? [at] : []));
      const at = ring.indexOf(index);
      return { beside: keep(ring.length > 2 ? [ring[(at + ring.length - 1) % ring.length], ring[(at + 1) % ring.length]] : ring), across: null };
    }
    case "extra": return { beside: keep([find("extra", me.row - 1), find("extra", me.row + 1)]), across: null };
  }
}
