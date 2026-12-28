import { z } from "zod";

/*
 * Meja Award Night (owner, 28 Dec 2026): the BOD's own table in front, then one round table per kelompok, drawn as three
 * tables above three. Before that a kelompok was split over tables of 4 or 5; a plan with more tables than the rows
 * hold still draws, in rings round the hall. Every guest sees their own table
 * and seat in Detail sesi (like the train seat map) and a floor plan; Admin WAM 2026 edits the plan or deals it again.
 * Navigator WAM (interns) are not guests. Shared by the admin page, its API, the server and the phone. Pure.
 */

export const AWARD_TABLE_MAX = 40;
/** The database checks the same limit (migration 202612280010; 8 before it). */
export const AWARD_SEAT_MAX = 12;
export const AWARD_LABEL_MAX = 40;
/** A table of guests without a kelompok, and the chairs an empty table draws. */
export const DEAL_TABLE_SIZE = 10;
const CHAIRS_MIN = 4;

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

/** `count` people in tables of nearly equal size, at most DEAL_TABLE_SIZE each: 10 → 10, 14 → 7 + 7, 21 → 7 + 7 + 7. */
function tableSizes(count: number): number[] {
  const tables = Math.ceil(count / DEAL_TABLE_SIZE);
  return Array.from({ length: tables }, (_, index) => Math.floor(count / tables) + (index < count % tables ? 1 : 0));
}

/**
 * Deals Award Night's guests to round tables, the same answer for the same people every time:
 *  1. the BOD at a table of their own in front (zone "depan"), whatever their kelompok, and nobody else there;
 *  2. one table per kelompok, in `groupOrder`;
 *  3. whoever is left (no kelompok, or past a table's last seat) joins the smallest kelompok tables, one each; when
 *     there are more of them than tables, they get tables of their own.
 * Seats are numbered 1, 2, ... in name order at each table; a guest who joined under 3 sits last.
 */
export function dealAwardSeats(people: readonly DealPerson[], opts: DealOptions = {}): DealtTable[] {
  const seen = new Set<string>();
  const everyone = [...people].sort(byPerson).filter(person => (seen.has(person.id) ? false : (seen.add(person.id), true)));
  const inTables = (list: DealPerson[]) => {
    let from = 0;
    return tableSizes(list.length).map(size => list.slice(from, (from += size)));
  };
  const front = inTables(everyone.filter(person => person.bod));
  const guests = everyone.filter(person => !person.bod);

  const order = new Map((opts.groupOrder ?? []).map((id, index) => [id, index]));
  const groups = new Map<string, DealPerson[]>();
  for (const person of guests) if (person.groupId) groups.set(person.groupId, [...(groups.get(person.groupId) ?? []), person]);
  const groupIds = [...groups.keys()].sort((a, b) => (order.get(a) ?? Infinity) - (order.get(b) ?? Infinity) || byText(a, b));
  const tables: { groupId: string | null; members: DealPerson[] }[] = groupIds.map(groupId => ({ groupId, members: groups.get(groupId)!.slice(0, AWARD_SEAT_MAX) }));

  const left = [...groupIds.flatMap(groupId => groups.get(groupId)!.slice(AWARD_SEAT_MAX)), ...guests.filter(person => !person.groupId)];
  const free = tables.filter(table => table.members.length < AWARD_SEAT_MAX).sort((a, b) => a.members.length - b.members.length);
  if (left.length <= free.length) left.forEach((person, index) => free[index].members.push(person));
  else tables.push(...inTables(left).map(members => ({ groupId: null, members })));

  const dealt = [...front.map(members => ({ zone: "depan" as const, groupId: null, members })), ...tables.map(table => ({ zone: "umum" as const, ...table }))];
  return dealt.slice(0, AWARD_TABLE_MAX).map((table, index) => ({
    number: index + 1, zone: table.zone, groupId: table.groupId,
    members: table.members.map((person, seat) => ({ id: person.id, seat: seat + 1 })),
  }));
}

/* ── Denah: the floor plan ────────────────────────────────────────────────────────────────────── */

/*
 * Up to six tables stand in two rows of three below the dance floor (owner, 28 Dec 2026), behind a row of up to three
 * tables dekat panggung (the BOD's), drawn larger so a table has room for its name. More tables follow the rings below.
 *
 * The hall (owner's venue sketch, 24 Dec 2026): a round room, the stage across the top with a curved front, the
 * dance floor right under it, the entrance at the bottom, and every table the same size spread below the stage's
 * front in rings that follow the wall (none beside the stage, owner 24 Dec). Drawn as an SVG viewBox; the hall grows with the number of tables so a table never shrinks.
 */
const PLAN_TABLE_R = 20;
const PLAN_CHAIR_R = 6;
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
/** The rows: a table, its chair ring, a chair, and the space between two tables' chairs. */
const ROWS_COLUMNS = 3;
const ROWS_MAX = 2 * ROWS_COLUMNS;
const ROWS_TABLE_R = 34;
const ROWS_CHAIR_RING = 47;
const ROWS_CHAIR_R = 7;
const ROWS_CELL_R = ROWS_CHAIR_RING + ROWS_CHAIR_R;
const ROWS_STEP = 2 * ROWS_CELL_R + 8;
/** The longest label drawn inside a table (a kelompok's name). */
const ROWS_LABEL_MAX = 7;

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
  /** Every table and every chair on this plan is this big. */
  tableR: number;
  chairR: number;
  /** `label` is empty where the plan has no room for it inside the table. */
  tables: PlanTable[];
};

/** How many chairs a table draws: its highest seat or its head count, at least 4, at most 12; an empty table 10. */
export function chairsFor(seats: readonly number[]): number {
  if (!seats.length) return DEAL_TABLE_SIZE;
  return Math.min(AWARD_SEAT_MAX, Math.max(CHAIRS_MIN, seats.length, ...seats));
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

/** The tables dekat panggung in a row below the dance floor, then two rows of three, in the smallest hall that keeps them off the wall and the walk in from the entrance. A short row is centred. */
function rowsPlan(front: number, count: number): { hallR: number; spots: { x: number; y: number }[] } {
  for (let hallR = PLAN_HALL_MIN; ; hallR += 4) {
    const shape = hallShape(hallR);
    const top = shape.dance.y + shape.dance.height + PLAN_CLEAR + ROWS_CELL_R;
    const rows = [front, Math.min(ROWS_COLUMNS, count), count - ROWS_COLUMNS].filter(size => size > 0);
    const spots = rows.flatMap((size, row) => Array.from({ length: size }, (_, index) => ({ x: (index - (size - 1) / 2) * ROWS_STEP, y: top + row * ROWS_STEP })));
    if (spots.every(spot => Math.hypot(spot.x, spot.y) + ROWS_CELL_R + PLAN_CLEAR <= hallR && spot.y + ROWS_CELL_R + 2 * shape.door <= hallR)) return { hallR, spots };
  }
}

/** The rings: the smallest hall that holds every table, and the places in number order (see awardFloorPlan). */
function ringsPlan(count: number): { hallR: number; spots: { x: number; y: number }[] } {
  let hallR = PLAN_HALL_MIN;
  let rings = ringsOf(hallR);
  while (rings.reduce((sum, ring) => sum + ring.fits, 0) < count) { hallR += 4; rings = ringsOf(hallR); }
  // From the wall in: table 1 just below the stage's front at the left, by the dance floor.
  return { hallR, spots: rings.flatMap((ring, index) => ringWalk(ring, index % 2 === 0)) };
}

/**
 * Places the tables in the round hall: up to six in two rows of three behind the row dekat panggung (rowsPlan), more in rings. The tables "dekat panggung" (zone depan) come first, then the rest,
 * each in sort and number order. In rings no table stands beside the stage: all are below its front edge, round the dance
 * floor and in the back of the hall, with the walk from the entrance kept free. The numbers follow the rings, each
 * walked from the top down the left, along the back and up the right, the next ring turning back the other way (a
 * snake), so two numbers that follow each other stand side by side; table 1 is the wall ring's top left end, just
 * below the stage front. Each table is the same size; chairs ring it, seat 1 facing the stage, then clockwise. The
 * hall is the smallest that holds every table; the innermost ring fills from where the walk enters it.
 */
export function awardFloorPlan(tables: readonly { number: number; zone: AwardZone; label?: string; sort?: number; seats: readonly number[] }[]): FloorPlan {
  const order = (a: { number: number; sort?: number }, b: { number: number; sort?: number }) => (a.sort ?? 0) - (b.sort ?? 0) || a.number - b.number;
  const ordered = [...tables.filter(table => table.zone === "depan").sort(order), ...tables.filter(table => table.zone !== "depan").sort(order)];
  const front = tables.filter(table => table.zone === "depan").length;
  const inRows = ordered.length > 0 && front <= ROWS_COLUMNS && ordered.length - front <= ROWS_MAX;
  const { hallR, spots } = inRows ? rowsPlan(front, ordered.length - front) : ringsPlan(ordered.length);
  const chairRing = inRows ? ROWS_CHAIR_RING : PLAN_CHAIR_RING;

  const shape = hallShape(hallR);
  const stageFront = { x: 0, y: shape.front };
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
      return { seat: seat + 1, x: round(x + chairRing * Math.cos(angle)), y: round(y + chairRing * Math.sin(angle)) };
    });
    return { number: table.number, zone: table.zone, label: inRows && (table.label ?? "").length <= ROWS_LABEL_MAX ? table.label ?? "" : "", x, y, chairs };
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
    tableR: inRows ? ROWS_TABLE_R : PLAN_TABLE_R,
    chairR: inRows ? ROWS_CHAIR_R : PLAN_CHAIR_R,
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

/** The first free seat of a table (1 to 12), or null when all are taken. */
export function freeSeatOf(taken: readonly number[]): number | null {
  for (let seat = 1; seat <= AWARD_SEAT_MAX; seat += 1) if (!taken.includes(seat)) return seat;
  return null;
}
