import { z } from "zod";

/*
 * Meja Award Night (owner, 24 Dec 2026): round tables of 4 to 5 guests at Award Night, the BOD at the tables in front
 * of the stage, each kelompok at tables next to each other. Every guest sees their own table and seat in Detail sesi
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
 *  1. the BOD fill the "depan" tables first (tables 1, 2, ...);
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

/** The plan's units: one cell per table, the stage across the top. Drawn as an SVG viewBox. */
export const PLAN_CELL = 100;
export const PLAN_TABLE_R = 22;
export const PLAN_CHAIR_R = 7;
const PLAN_CHAIR_RING = 35;
const PLAN_STAGE_H = 34;
const PLAN_GAP = 18;

export type PlanChair = { seat: number; x: number; y: number };
export type PlanTable = { number: number; zone: AwardZone; label: string; x: number; y: number; chairs: PlanChair[] };
export type FloorPlan = {
  width: number;
  height: number;
  stage: { x: number; y: number; width: number; height: number };
  /** The band behind the "depan" rows, when there are any. */
  front: { y: number; height: number } | null;
  tables: PlanTable[];
};

/** How many chairs a table draws: its highest seat or its head count, at least 4, at most 8; an empty table 5. */
export function chairsFor(seats: readonly number[]): number {
  if (!seats.length) return DEAL_TABLE_SIZE;
  return Math.min(AWARD_SEAT_MAX, Math.max(DEAL_TABLE_MIN, seats.length, ...seats));
}

const round = (value: number) => Math.round(value * 10) / 10;

/**
 * Places the tables on a simple floor plan: the stage at the top, the "depan" tables in the row(s) nearest to it,
 * then the rest in rows of `perRow`. Rows run left to right, then right to left (a snake), so two tables that follow
 * each other always stand side by side. Chairs ring each table, seat 1 at the top (towards the stage), clockwise.
 */
export function awardFloorPlan(tables: readonly { number: number; zone: AwardZone; label?: string; sort?: number; seats: readonly number[] }[], perRow = 4): FloorPlan {
  const columns = Math.max(1, Math.min(perRow, tables.length || 1));
  const width = columns * PLAN_CELL;
  const order = (a: { number: number; sort?: number }, b: { number: number; sort?: number }) => (a.sort ?? 0) - (b.sort ?? 0) || a.number - b.number;
  const front = tables.filter(table => table.zone === "depan").sort(order);
  const rest = tables.filter(table => table.zone !== "depan").sort(order);
  const stage = { x: round(width * 0.2), y: 8, width: round(width * 0.6), height: PLAN_STAGE_H };
  let top = stage.y + stage.height + PLAN_GAP;
  const placed: PlanTable[] = [];
  const place = (zoneTables: typeof tables) => {
    const rows = Math.ceil(zoneTables.length / columns);
    for (let row = 0; row < rows; row += 1) {
      const inRow = zoneTables.slice(row * columns, row * columns + columns);
      // A zone of one row sits in the middle; in a longer zone a short last row starts where the row above ended.
      const offset = rows === 1 ? ((columns - inRow.length) * PLAN_CELL) / 2 : 0;
      inRow.forEach((table, index) => {
        const column = row % 2 === 0 ? index : columns - 1 - index;
        const x = round(offset + column * PLAN_CELL + PLAN_CELL / 2);
        const y = round(top + row * PLAN_CELL + PLAN_CELL / 2);
        const count = chairsFor(table.seats);
        const chairs = Array.from({ length: count }, (_, seat) => {
          const angle = -Math.PI / 2 + (seat * 2 * Math.PI) / count;
          return { seat: seat + 1, x: round(x + PLAN_CHAIR_RING * Math.cos(angle)), y: round(y + PLAN_CHAIR_RING * Math.sin(angle)) };
        });
        placed.push({ number: table.number, zone: table.zone, label: table.label ?? "", x, y, chairs });
      });
    }
    const height = rows * PLAN_CELL;
    top += height;
    return height;
  };
  const frontTop = top;
  const frontHeight = place(front);
  if (front.length && rest.length) top += PLAN_GAP / 2;
  place(rest);
  return { width, height: round(top + PLAN_GAP / 2), stage, front: front.length ? { y: frontTop, height: frontHeight } : null, tables: placed };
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
