import { describe, expect, it } from "vitest";
import { SEAT_CAPACITY, SEAT_ROOM, assignSeats, seatNeighbors, seatOrder, seatPlace, seatSpots } from "./invitation-seating";

const person = (id: string, name: string) => ({ id, name });
const crowd = (count: number) => Array.from({ length: count }, (_, index) => person(`p${String(index).padStart(2, "0")}`, `Orang ${String(index).padStart(2, "0")}`));

describe("denah duduk (kursi)", () => {
  it("draws one chair per person, up to what the room seats", () => {
    expect(seatSpots(0)).toHaveLength(0);
    expect(seatSpots(9)).toHaveLength(9);
    expect(seatSpots(22)).toHaveLength(22);
    expect(seatSpots(SEAT_CAPACITY)).toHaveLength(SEAT_CAPACITY);
    expect(seatSpots(SEAT_CAPACITY + 10)).toHaveLength(SEAT_CAPACITY);
  });

  it("deals the head first, then the table's two sides from its south end, then the round table, then the extra row", () => {
    const zones = seatSpots(SEAT_CAPACITY).map(spot => spot.zone);
    expect(zones.slice(0, 2)).toEqual(["head", "head"]);
    expect(zones.slice(2, 6)).toEqual(["window", "door", "window", "door"]);
    expect(new Set(zones.slice(2, 18))).toEqual(new Set(["window", "door"]));
    expect(new Set(zones.slice(18, 24))).toEqual(new Set(["round"]));
    expect(new Set(zones.slice(24))).toEqual(new Set(["extra"]));
  });

  it("keeps every chair inside the room and never on top of another chair, for any head count", () => {
    for (let total = 1; total <= SEAT_CAPACITY; total += 1) {
      const spots = seatSpots(total);
      for (const spot of spots) {
        expect(spot.x - SEAT_ROOM.chair / 2).toBeGreaterThanOrEqual(12);
        expect(spot.x + SEAT_ROOM.chair / 2).toBeLessThanOrEqual(SEAT_ROOM.w - 12);
        expect(spot.y - SEAT_ROOM.chair / 2).toBeGreaterThanOrEqual(12);
        expect(spot.y + SEAT_ROOM.chair / 2).toBeLessThanOrEqual(SEAT_ROOM.h - 12);
      }
      for (let a = 0; a < spots.length; a += 1) for (let b = a + 1; b < spots.length; b += 1) {
        expect(Math.hypot(spots[a].x - spots[b].x, spots[a].y - spots[b].y), `${total} people: chairs ${a} and ${b}`).toBeGreaterThanOrEqual(SEAT_ROOM.chair);
      }
    }
  });

  it("puts the side chairs beside the table, facing it, and the head chairs at its south end facing the TV", () => {
    const { table } = SEAT_ROOM;
    for (const spot of seatSpots(SEAT_CAPACITY)) {
      if (spot.zone === "window") { expect(spot.x).toBeLessThan(table.x); expect(spot.facing).toBe(90); }
      if (spot.zone === "door") { expect(spot.x).toBeGreaterThan(table.x + table.w); expect(spot.facing).toBe(270); }
      if (spot.zone === "head") { expect(spot.y).toBeGreaterThan(table.y + table.h); expect(spot.facing).toBe(0); }
    }
  });

  it("turns each round-table chair toward the table", () => {
    const { round } = SEAT_ROOM;
    for (const spot of seatSpots(SEAT_CAPACITY).filter(item => item.zone === "round")) {
      const radians = (spot.facing * Math.PI) / 180;
      // facing 0 = north (0, −1), 90 = east (1, 0): the chair looks along (sin, −cos).
      const toTable = { x: round.cx - spot.x, y: round.cy - spot.y };
      const looks = { x: Math.sin(radians), y: -Math.cos(radians) };
      expect(toTable.x * looks.x + toTable.y * looks.y).toBeGreaterThan(0.95 * Math.hypot(toTable.x, toTable.y));
    }
  });

  it("describes a chair by where it is", () => {
    const spots = seatSpots(SEAT_CAPACITY);
    expect(seatPlace(spots[0])).toBe("Ujung meja, menghadap TV");
    expect(seatPlace(spots[2])).toBe("Sisi jendela, baris ke-1 dari ujung meja");
    expect(seatPlace(spots[5])).toBe("Sisi pintu, baris ke-2 dari ujung meja");
    expect(seatPlace(spots[20])).toBe("Meja bundar di sudut ruangan");
    expect(seatPlace(spots[24])).toBe("Kursi tambahan di sisi pintu, ke-1 dari TV");
  });
});

describe("denah duduk (pembagian)", () => {
  it("seats the hosts first, then the session's people by name", () => {
    const hosts = [person("h2", "Pak Bagus"), person("h1", "Pak Fadli")];
    const people = [person("c", "Citra"), person("a", "Ayu"), person("b", "Budi")];
    expect(assignSeats(hosts, people, "h2")).toEqual({ total: 5, hostCount: 2, mine: 0 });
    expect(assignSeats(hosts, people, "h1")).toEqual({ total: 5, hostCount: 2, mine: 1 });
    expect(assignSeats(hosts, people, "a").mine).toBe(2);
    expect(assignSeats(hosts, people, "b").mine).toBe(3);
    expect(assignSeats(hosts, people, "c").mine).toBe(4);
  });

  it("gives the same chair whatever order the list arrives in", () => {
    const people = crowd(12);
    const shuffled = [...people].reverse();
    for (const one of people) expect(assignSeats([], shuffled, one.id).mine).toBe(assignSeats([], people, one.id).mine);
  });

  it("counts someone who is both host and in the session once, as a host", () => {
    const office = person("eo", "Chief of Staff");
    const result = assignSeats([office, person("bod", "Pak Bos")], [office, person("x", "Xena")], "eo");
    expect(result).toEqual({ total: 3, hostCount: 2, mine: 0 });
  });

  it("has no chair for someone who is not on the list, or when the room is full", () => {
    expect(assignSeats([], crowd(3), "nobody").mine).toBeNull();
    const many = crowd(SEAT_CAPACITY + 4);
    expect(assignSeats([], many, many[SEAT_CAPACITY - 1].id).mine).toBe(SEAT_CAPACITY - 1);
    expect(assignSeats([], many, many[SEAT_CAPACITY].id).mine).toBeNull();
    expect(assignSeats([], many, many[0].id).total).toBe(SEAT_CAPACITY + 4);
  });
});

describe("denah duduk (sebelah)", () => {
  const spots = seatSpots(22);
  const at = (zone: string, row: number) => spots.findIndex(spot => spot.zone === zone && spot.row === row);

  it("puts the rows before and after beside a side chair, and the chair on the other side across", () => {
    const me = at("window", 4);
    const { beside, across } = seatNeighbors(spots, me);
    expect(beside.sort()).toEqual([at("window", 3), at("window", 5)].sort());
    expect(across).toBe(at("door", 4));
  });

  it("puts the head chair beside the first rows' end, and the two head chairs beside each other", () => {
    const heads = spots.flatMap((spot, index) => (spot.zone === "head" ? [index] : []));
    expect(seatNeighbors(spots, heads[0]).beside).toEqual([heads[1]]);
    expect(seatNeighbors(spots, at("window", 1)).beside).toContain(heads[0]);
    expect(seatNeighbors(spots, at("door", 1)).beside).toContain(heads[1]);
  });

  it("goes round the round table, and never lists the chair itself or a chair that is not drawn", () => {
    const ring = spots.flatMap((spot, index) => (spot.zone === "round" ? [index] : []));
    expect(ring).toHaveLength(4);
    expect(seatNeighbors(spots, ring[0]).beside.sort()).toEqual([ring[1], ring[3]].sort());
    for (let index = 0; index < spots.length; index += 1) {
      const { beside, across } = seatNeighbors(spots, index);
      expect(beside).not.toContain(index);
      for (const other of [...beside, ...(across === null ? [] : [across])]) expect(other).toBeLessThan(spots.length);
    }
    expect(seatNeighbors(spots, 999)).toEqual({ beside: [], across: null });
  });

  it("deals the same order the plan reads", () => {
    expect(seatOrder([person("h", "Host")], [person("b", "Budi"), person("a", "Ayu")]).map(item => item.id)).toEqual(["h", "a", "b"]);
  });
});
