import { z } from "zod";

/*
 * Meja Award Night (owner, 24 Dec 2026): round tables of 4 to 5 guests at Award Night, all the same size and spread
 * evenly over the round hall (the venue sketch); the BOD at the tables nearest the stage, each kelompok at tables
 * next to each other. Every guest sees their own table and seat in Detail sesi
 * (like the train seat map) and a floor plan; Admin WAM 2026 edits the plan or deals it again. Navigator WAM (interns)
 * are not guests. Shared by the admin page, its API, the server and the phone. Pure.
 */

export const AWARD_TABLE_MAX = 40;
export const AWARD_SEAT_MAX = 8;
export const AWARD_LABEL_MAX = 40;
/** What a dealt table holds: 4 or 5 (the target), never more than 6 when the numbers do not divide. */
export const DEAL_TABLE_SIZE = 5;
export const DEAL_TABLE_MIN = 4;
const DEAL_TABLE_STRETCH = 6;

/** "depan" is a table dekat panggung (the BOD's): it takes the first places on the plan, drawn like any other. */
export const AWARD_ZONES = ["depan", "umum"] as const;
export type AwardZone = (typeof AWARD_ZONES)[number];
export type AwardTable = { number: number; label: string; zone: AwardZone; sort: number };
export type AwardSeat = { employeeId: string; tableNumber: number; seat: number };

/* ── Bagikan otomatis ─────────────────────────────────────────────────────────────────────────── */

export type DealPerson = { id: string; name: string; groupId: string | null; bod: boolean };
export type DealOptions = {
  /** The kelompok in the order their tables follow (kelompok number); unknown ids come after, by id. */
  groupOrder?: readonly string[];
};
export type DealtTable = { number: number; zone: AwardZone; groupId: string | null; members: { id: string; seat: number }[] };

const byText = (a: string, b: string) => a.localeCompare(b, "id", { numeric: true, sensitivity: "base" });
const byPerson = (a: DealPerson, b: DealPerson) => byText(a.name, b.name) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

/** `count` people in tables of nearly equal size: 10 → 5 + 5, 9 → 5 + 4, 6 → 6, 7 → 4 + 3, 3 → 3. */
function tableSizes(count: number): number[] {
  if (count <= 0) return [];
  let tables = Math.ceil(count / DEAL_TABLE_SIZE);
  if (tables > 1 && count / tables < DEAL_TABLE_MIN && count / (tables - 1) <= DEAL_TABLE_STRETCH) tables -= 1;
  const base = Math.floor(count / tables);
  const extra = count % tables;
  return Array.from({ length: tables }, (_, index) => base + (index < extra ? 1 : 0));
}

/** A kelompok's own tables: only whole tables of 4 or 5; whoever is left (a kelompok of 6, 7 or 11) joins the rest. */
function groupTables(count: number): { sizes: number[]; left: number } {
  let tables = Math.ceil(count / DEAL_TABLE_SIZE);
  while (tables > 0 && count < tables * DEAL_TABLE_MIN) tables -= 1;
  if (!tables) return { sizes: [], left: count };
  const seated = Math.min(count, tables * DEAL_TABLE_SIZE);
  const base = Math.floor(seated / tables);
  const extra = seated % tables;
  return { sizes: Array.from({ length: tables }, (_, index) => base + (index < extra ? 1 : 0)), left: count - seated };
}

/**
 * Deals Award Night's guests to round tables, the same answer for the same people every time:
 *  1. the BOD fill the first tables (1, 2, ..., zone "depan"), the ones the plan puts nearest the stage;
 *  2. then each kelompok, in `groupOrder`, at tables that follow each other (a kelompok of 9 or 10 is two tables
 *     of 4 or 5, numbered one after the other, and the floor plan keeps neighbouring numbers side by side);
 *  3. whoever is left (no kelompok, or a kelompok that does not split into whole tables) fills the free seats of
 *     tables under 5, nearest to their own kelompok first, then new tables of 4 or 5.
 * Seats are numbered 1, 2, ... in name order at each table.
 */
export function dealAwardSeats(people: readonly DealPerson[], opts: DealOptions = {}): DealtTable[] {
  const seen = new Set<string>();
  const guests = [...people].sort(byPerson).filter(person => (seen.has(person.id) ? false : (seen.add(person.id), true)));
  const tables: { zone: AwardZone; groupId: string | null; members: DealPerson[] }[] = [];

  // 1. BOD in front.
  const bod = guests.filter(person => person.bod);
  let at = 0;
  for (const size of tableSizes(bod.length)) { tables.push({ zone: "depan", groupId: null, members: bod.slice(at, at + size) }); at += size; }

  // 2. Each kelompok at its own neighbouring tables.
  const order = new Map((opts.groupOrder ?? []).map((id, index) => [id, index]));
  const groups = new Map<string, DealPerson[]>();
  const loose: DealPerson[] = [];
  for (const person of guests) {
    if (person.bod) continue;
    if (person.groupId) groups.set(person.groupId, [...(groups.get(person.groupId) ?? []), person]);
    else loose.push(person);
  }
  const groupIds = [...groups.keys()].sort((a, b) => (order.get(a) ?? Infinity) - (order.get(b) ?? Infinity) || byText(a, b));
  const left: DealPerson[] = [];
  for (const groupId of groupIds) {
    const members = groups.get(groupId)!;
    const { sizes, left: rest } = groupTables(members.length);
    let from = 0;
    for (const size of sizes) { tables.push({ zone: "umum", groupId, members: members.slice(from, from + size) }); from += size; }
    left.push(...members.slice(members.length - rest));
  }

  // 3. The rest: a free seat near their kelompok, then new tables.
  const pool = [...left, ...loose];
  const stillLeft: DealPerson[] = [];
  for (const person of pool) {
    const open = tables.map((table, index) => ({ table, index })).filter(({ table }) => table.members.length < DEAL_TABLE_SIZE);
    if (!open.length) { stillLeft.push(person); continue; }
    const own = tables.map((table, index) => ({ table, index })).filter(({ table }) => person.groupId && table.groupId === person.groupId);
    const near = own.length ? own[own.length - 1].index : Infinity;
    const pick = open.find(({ table }) => person.groupId && table.groupId === person.groupId)
      ?? [...open].sort((a, b) => (Number.isFinite(near) ? Math.abs(a.index - near) - Math.abs(b.index - near) : 0) || a.index - b.index)[0];
    pick.table.members.push(person);
  }
  if (stillLeft.length < DEAL_TABLE_MIN && tables.length) {
    // Two or three left and every table full: they join the smallest tables (up to 6), not a table of their own.
    for (const person of stillLeft) {
      const smallest = [...tables].filter(table => table.members.length < DEAL_TABLE_STRETCH).sort((a, b) => a.members.length - b.members.length)[0];
      if (smallest) smallest.members.push(person);
      else tables.push({ zone: "umum", groupId: null, members: [person] });
    }
  } else {
    let from = 0;
    for (const size of tableSizes(stillLeft.length)) { tables.push({ zone: "umum", groupId: null, members: stillLeft.slice(from, from + size) }); from += size; }
  }

  return tables.slice(0, AWARD_TABLE_MAX).map((table, index) => ({
    number: index + 1, zone: table.zone, groupId: table.groupId,
    members: table.members.slice(0, AWARD_SEAT_MAX).map((person, seat) => ({ id: person.id, seat: seat + 1 })),
  }));
}

/* ── Denah: the floor plan ────────────────────────────────────────────────────────────────────── */

/*
 * The hall (owner's venue sketch, 24 Dec 2026): a round room, the stage across the top with a curved front, the
 * dance floor right under it, the entrance at the bottom, and every table the same size spread below the stage's
 * front in rings that follow the wall (none beside the stage, owner 24 Dec). Drawn as an SVG viewBox; the hall grows with the number of tables so a table never shrinks.
 */
export const PLAN_TABLE_R = 20;
export const PLAN_CHAIR_R = 6;
const PLAN_CHAIR_RING = 31;
/** A table with its chairs, as a circle. */
const PLAN_CELL_R = PLAN_CHAIR_RING + PLAN_CHAIR_R;
/** Centre to centre along a ring, and between two rings. */
const PLAN_STEP = 2 * PLAN_CELL_R + 8;
const PLAN_RING_GAP = 2 * PLAN_CELL_R + 6;
/** Room left between a table's chairs and a wall, the stage or the dance floor. */
const PLAN_CLEAR = 6;
const PLAN_PAD = 10;
/** Below the hall: the entrance's words. */
const PLAN_FOOT = 30;
const PLAN_HALL_MIN = 160;
const PLAN_DANCE_MIN_W = 116;
const PLAN_DANCE_MIN_H = 50;
/** Half the entrance's width (and of the free walk from it). */
const PLAN_DOOR_MIN = 16;
const PLAN_DOOR_MAX = 22;

export type PlanChair = { seat: number; x: number; y: number };
export type PlanTable = { number: number; zone: AwardZone; label: string; x: number; y: number; chairs: PlanChair[] };
export type FloorPlan = {
  width: number;
  height: number;
  /** The round hall: its wall (a path with the entrance open at the bottom), centre, radius and the entrance's edges. */
  hall: { cx: number; cy: number; r: number; wall: string; door: { left: number; right: number } };
  /** The stage: a path (the hall's top cut by a curved front edge), where its word sits, and its front's lowest point. */
  stage: { path: string; labelX: number; labelY: number; front: number };
  dance: { x: number; y: number; width: number; height: number };
  /** Where "Pintu masuk" sits, under the gap in the wall. */
  entrance: { x: number; y: number };
  tables: PlanTable[];
};

/** How many chairs a table draws: its highest seat or its head count, at least 4, at most 8; an empty table 5. */
export function chairsFor(seats: readonly number[]): number {
  if (!seats.length) return DEAL_TABLE_SIZE;
  return Math.min(AWARD_SEAT_MAX, Math.max(DEAL_TABLE_MIN, seats.length, ...seats));
}

const round = (value: number) => Math.round(value * 10) / 10;

/** The hall's shapes for radius `r`, centred on (0, 0): the stage's front is the parabola y = top + bulge·(1 − (x/half)²). */
function hallShape(r: number) {
  const chordY = -0.78 * r;
  const half = Math.sqrt(r * r - chordY * chordY);
  const bulge = 0.08 * r;
  const front = chordY + bulge;
  // Never narrower than its words ("Lantai dansa" at the plan's label size).
  const width = Math.max(0.5 * r, PLAN_DANCE_MIN_W);
  const dance = { x: -width / 2, y: front + 0.05 * r, width, height: Math.max(0.26 * r, PLAN_DANCE_MIN_H) };
  // The entrance: a gap in the wall at the bottom, with a free walk in from it.
  const door = Math.min(PLAN_DOOR_MAX, Math.max(PLAN_DOOR_MIN, 0.09 * r));
  return { chordY, half, bulge, front, dance, door };
}

const distanceToRect = (x: number, y: number, rect: { x: number; y: number; width: number; height: number }) =>
  Math.hypot(Math.max(rect.x - x, 0, x - (rect.x + rect.width)), Math.max(rect.y - y, 0, y - (rect.y + rect.height)));

/**
 * True when a table centred at (x, y) stands wholly below the stage's front edge (none beside the stage), clear of the
 * dance floor, and out of the walk in from the entrance.
 */
function clearOf(shape: ReturnType<typeof hallShape>, r: number, x: number, y: number): boolean {
  const room = PLAN_CELL_R + PLAN_CLEAR;
  if (y - room < shape.front) return false;
  if (distanceToRect(x, y, shape.dance) < room) return false;
  // The walk runs in from the door past the ring along the wall; further in, the rings leave aisles of their own.
  const walkTop = r - PLAN_CLEAR - 2 * PLAN_CELL_R - PLAN_RING_GAP / 2;
  return distanceToRect(x, y, { x: -shape.door, y: walkTop, width: 2 * shape.door, height: r - walkTop }) >= PLAN_CELL_R + 2;
}

/**
 * One ring of tables: its radius and its free stretches, each with how many tables it holds. A stretch is measured
 * as u = 2π − angle (the angle clockwise from the top), so u grows from the top down the left wall, along the back
 * and up the right wall; the walk from the entrance cuts a ring into a left and a right stretch.
 */
type Run = { from: number; to: number; fits: number; whole?: boolean };
type Ring = { r: number; runs: Run[]; fits: number };
const SAMPLES = 720;

function ringsOf(hallR: number): Ring[] {
  const shape = hallShape(hallR);
  const rings: Ring[] = [];
  for (let k = 0; ; k += 1) {
    const r = hallR - PLAN_CLEAR - PLAN_CELL_R - k * PLAN_RING_GAP;
    if (r < 0) break;
    if (r < PLAN_CELL_R / 2) {
      if (clearOf(shape, hallR, 0, 0)) rings.push({ r: 0, runs: [{ from: Math.PI, to: Math.PI, fits: 1 }], fits: 1 });
      break;
    }
    const step = (2 * Math.PI) / SAMPLES;
    const free = Array.from({ length: SAMPLES }, (_, index) => {
      const u = (index + 0.5) * step;
      return clearOf(shape, hallR, -r * Math.sin(u), -r * Math.cos(u));
    });
    const runs: { from: number; to: number }[] = [];
    for (let index = 0; index < SAMPLES; index += 1) {
      if (!free[index]) continue;
      const start = index;
      while (index + 1 < SAMPLES && free[index + 1]) index += 1;
      runs.push({ from: (start + 0.5) * step, to: (index + 0.5) * step });
    }
    // A stretch through the top (a small ring below the dance floor): the last joins the first.
    if (runs.length > 1 && free[0] && free[SAMPLES - 1]) { const last = runs.pop()!; runs[0] = { from: last.from - 2 * Math.PI, to: runs[0].to }; }
    if (!runs.length) continue;
    const stepAngle = 2 * Math.asin(Math.min(1, PLAN_STEP / (2 * r)));
    if (free.every(Boolean)) {
      // Free all the way round (a small ring behind the dance floor): evenly round it.
      const fits = PLAN_STEP > 2 * r ? 1 : Math.floor((2 * Math.PI) / stepAngle + 1e-9);
      rings.push({ r, runs: [{ from: 0, to: 2 * Math.PI, fits, whole: true }], fits });
      continue;
    }
    const counted = runs.map(run => ({ ...run, fits: PLAN_STEP > 2 * r ? 0 : Math.floor((run.to - run.from) / stepAngle + 1e-9) + 1 }));
    // A ring too small for two tables side by side holds one, in its longest stretch.
    if (PLAN_STEP > 2 * r) counted.reduce((best, run) => (run.to - run.from > best.to - best.from ? run : best)).fits = 1;
    rings.push({ r, runs: counted.filter(run => run.fits > 0), fits: counted.reduce((sum, run) => sum + run.fits, 0) });
  }
  return rings;
}

/** Every place on a ring in walk order: from the left (top down the left wall, round the back) or from the right. */
function ringWalk(ring: Ring, leftFirst: boolean): { x: number; y: number }[] {
  const at = (u: number) => ({ x: -ring.r * Math.sin(u), y: -ring.r * Math.cos(u) });
  // A whole ring starts at its left or right side and goes round by the back, like the others.
  const whole = ring.runs[0]?.whole ? ring.runs[0] : null;
  if (whole) return Array.from({ length: whole.fits }, (_, index) => at(leftFirst ? Math.PI / 2 + (index * 2 * Math.PI) / whole.fits : 1.5 * Math.PI - (index * 2 * Math.PI) / whole.fits));
  const spots = ring.runs.flatMap(run => Array.from({ length: run.fits }, (_, index) =>
    at(run.fits === 1 ? (run.from + run.to) / 2 : run.from + (index * (run.to - run.from)) / (run.fits - 1))));
  return leftFirst ? spots : spots.reverse();
}

/**
 * Places the tables in the round hall. The tables "dekat panggung" (zone depan: the BOD) come first, then the rest,
 * each in sort and number order. No table stands beside the stage: all are below its front edge, round the dance
 * floor and in the back of the hall, with the walk from the entrance kept free. The numbers follow the rings, each
 * walked from the top down the left, along the back and up the right, the next ring turning back the other way (a
 * snake), so two numbers that follow each other stand side by side; table 1 is the wall ring's top left end, just
 * below the stage front. Each table is the same size; chairs ring it, seat 1 facing the stage, then clockwise. The
 * hall is the smallest that holds every table; the innermost ring fills from where the walk enters it.
 */
export function awardFloorPlan(tables: readonly { number: number; zone: AwardZone; label?: string; sort?: number; seats: readonly number[] }[]): FloorPlan {
  const order = (a: { number: number; sort?: number }, b: { number: number; sort?: number }) => (a.sort ?? 0) - (b.sort ?? 0) || a.number - b.number;
  const ordered = [...tables.filter(table => table.zone === "depan").sort(order), ...tables.filter(table => table.zone !== "depan").sort(order)];
  let hallR = PLAN_HALL_MIN;
  let rings = ringsOf(hallR);
  while (rings.reduce((sum, ring) => sum + ring.fits, 0) < ordered.length) { hallR += 4; rings = ringsOf(hallR); }

  const shape = hallShape(hallR);
  const stageFront = { x: 0, y: shape.front };
  // From the wall in: table 1 just below the stage's front at the left, by the dance floor.
  const spots: { x: number; y: number }[] = [];
  rings.forEach((ring, index) => spots.push(...ringWalk(ring, index % 2 === 0)));

  const cx = hallR + PLAN_PAD;
  const cy = hallR + PLAN_PAD;
  const placed = ordered.map((table, index) => {
    const spot = spots[index];
    const x = round(cx + spot.x);
    const y = round(cy + spot.y);
    const facing = Math.atan2(stageFront.y - spot.y, stageFront.x - spot.x);
    const count = chairsFor(table.seats);
    const chairs = Array.from({ length: count }, (_, seat) => {
      const angle = facing + (seat * 2 * Math.PI) / count;
      return { seat: seat + 1, x: round(x + PLAN_CHAIR_RING * Math.cos(angle)), y: round(y + PLAN_CHAIR_RING * Math.sin(angle)) };
    });
    return { number: table.number, zone: table.zone, label: table.label ?? "", x, y, chairs };
  });

  const doorY = Math.sqrt(hallR * hallR - shape.door * shape.door);
  const wall = `M ${round(cx - shape.door)} ${round(cy + doorY)} A ${hallR} ${hallR} 0 1 1 ${round(cx + shape.door)} ${round(cy + doorY)}`;
  const stage = `M ${round(cx - shape.half)} ${round(cy + shape.chordY)} A ${hallR} ${hallR} 0 0 1 ${round(cx + shape.half)} ${round(cy + shape.chordY)}`
    + ` Q ${round(cx)} ${round(cy + shape.chordY + 2 * shape.bulge)} ${round(cx - shape.half)} ${round(cy + shape.chordY)} Z`;
  return {
    width: round(2 * cx),
    height: round(cy + hallR + PLAN_FOOT),
    hall: { cx: round(cx), cy: round(cy), r: hallR, wall, door: { left: round(cx - shape.door), right: round(cx + shape.door) } },
    stage: { path: stage, labelX: round(cx), labelY: round(cy + (shape.front - hallR) / 2), front: round(cy + shape.front) },
    dance: { x: round(cx + shape.dance.x), y: round(cy + shape.dance.y), width: round(shape.dance.width), height: round(shape.dance.height) },
    entrance: { x: round(cx), y: round(cy + hallR + PLAN_FOOT / 2 + 2) },
    tables: placed,
  };
}

/* ── What the phone gets ──────────────────────────────────────────────────────────────────────── */

export type AwardPlanTable = {
  number: number; label: string; zone: AwardZone;
  /** Seats taken at this table. */
  taken: number[];
  /** The viewer's table. */
  mine: boolean;
};
export type AwardMate = { name: string; seat: number; me: boolean };
export type AwardPlanView = {
  tables: AwardPlanTable[];
  mine: { table: number; seat: number; label: string; zone: AwardZone } | null;
  /** Everyone at the viewer's table (the viewer too, as "me"), by seat; first names only. */
  mates: AwardMate[];
};

/** The first word of a nama panggilan ("Rani Ayu" → "Rani"): all the phone shows of a tablemate. */
export const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? "";

/**
 * The plan as one guest sees it: every table with its taken seats (no names), the guest's own table and seat, and
 * the first names of the people at their table. Nothing when there are no tables.
 */
export function awardPlanFor(tables: readonly AwardTable[], seats: readonly AwardSeat[], meId: string, names: ReadonlyMap<string, { name: string }>): AwardPlanView | null {
  if (!tables.length) return null;
  const known = new Set(tables.map(table => table.number));
  const valid = seats.filter(seat => known.has(seat.tableNumber));
  const own = valid.find(seat => seat.employeeId === meId) ?? null;
  const ordered = [...tables].sort((a, b) => a.sort - b.sort || a.number - b.number);
  const ownTable = own ? ordered.find(table => table.number === own.tableNumber) ?? null : null;
  return {
    tables: ordered.map(table => ({
      number: table.number, label: table.label, zone: table.zone,
      taken: valid.filter(seat => seat.tableNumber === table.number).map(seat => seat.seat).sort((a, b) => a - b),
      mine: table.number === own?.tableNumber,
    })),
    mine: own && ownTable ? { table: own.tableNumber, seat: own.seat, label: ownTable.label, zone: ownTable.zone } : null,
    mates: own ? valid.filter(seat => seat.tableNumber === own.tableNumber).sort((a, b) => a.seat - b.seat)
      .map(seat => ({ name: firstName(names.get(seat.employeeId)?.name ?? ""), seat: seat.seat, me: seat.employeeId === meId })) : [],
  };
}

/* ── Admin WAM 2026 ───────────────────────────────────────────────────────────────────────────── */

export type AwardAdminPerson = { employeeId: string; name: string; department: string; group: string; bod: boolean };
export type AwardAdminTable = AwardTable & { seats: (AwardAdminPerson & { seat: number })[] };
export type AwardAdminData = {
  migrated: boolean;
  tables: AwardAdminTable[];
  /** Guests without a table. */
  unseated: AwardAdminPerson[];
  /** Award Night's guests: active WAM accounts without Navigator WAM. */
  guests: number;
};

const tableNumber = z.number().int().min(1).max(AWARD_TABLE_MAX);
const label = z.string().trim().max(AWARD_LABEL_MAX, `Label meja paling panjang ${AWARD_LABEL_MAX} karakter.`);
export const awardInputSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("tambah-meja"), label, zone: z.enum(AWARD_ZONES) }),
  z.object({ action: z.literal("ubah-meja"), number: tableNumber, label, zone: z.enum(AWARD_ZONES) }),
  z.object({ action: z.literal("hapus-meja"), number: tableNumber }),
  /** To a table and seat; a seat someone else holds is swapped with them. */
  z.object({ action: z.literal("pindah"), employeeId: z.string().uuid(), table: tableNumber, seat: z.number().int().min(1).max(AWARD_SEAT_MAX) }),
  z.object({ action: z.literal("lepas"), employeeId: z.string().uuid() }),
  /** Replaces the whole plan with dealAwardSeats over the guests. */
  z.object({ action: z.literal("bagikan") }),
]);
export type AwardInput = z.infer<typeof awardInputSchema>;

/** The first free seat of a table (1 to 8), or null when all eight are taken. */
export function freeSeatOf(taken: readonly number[]): number | null {
  for (let seat = 1; seat <= AWARD_SEAT_MAX; seat += 1) if (!taken.includes(seat)) return seat;
  return null;
}
