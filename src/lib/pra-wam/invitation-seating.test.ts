import { describe, expect, it } from "vitest";
import { SEAT_CAPACITY, SEAT_ROOM, autoSeats, chairCount, seatHeadcount, seatNeighbors, seatPlace, seatSpots, type SeatCandidate } from "./invitation-seating";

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

const candidate = (id: string, name: string, suggested: SeatCandidate["suggested"] = "peserta"): SeatCandidate => ({ id, name, department: "Sales & Marketing", suggested });

describe("denah duduk (bagi otomatis)", () => {
  it("seats the BOD first, then the Executive Office, then the session's people by name, each with the role they start with", () => {
    const list = [candidate("c", "Citra"), candidate("e", "Chief of Staff", "eo"), candidate("h2", "Pak Bagus", "bod"), candidate("a", "Ayu"), candidate("h1", "Pak Fadli", "bod"), candidate("b", "Budi")];
    expect(autoSeats(list, [])).toEqual([
      { seatNo: 0, employeeId: "h2", role: "bod" }, { seatNo: 1, employeeId: "h1", role: "bod" }, { seatNo: 2, employeeId: "e", role: "eo" },
      { seatNo: 3, employeeId: "a", role: "peserta" }, { seatNo: 4, employeeId: "b", role: "peserta" }, { seatNo: 5, employeeId: "c", role: "peserta" },
    ]);
  });

  it("gives the same chairs whatever order the list arrives in", () => {
    const people = crowd(12).map(item => candidate(item.id, item.name));
    expect(autoSeats([...people].reverse(), [])).toEqual(autoSeats(people, []));
  });

  it("never moves a chair that is already set, only fills the free ones with whoever has none", () => {
    const list = [candidate("a", "Ayu"), candidate("b", "Budi"), candidate("c", "Citra")];
    const existing = [{ seatNo: 0, employeeId: "c", role: "hod" as const }, { seatNo: 2, employeeId: "a", role: "peserta" as const }];
    expect(autoSeats(list, existing)).toEqual([{ seatNo: 1, employeeId: "b", role: "peserta" }]);
  });

  it("does nothing when everyone is seated, and stops when the room is full", () => {
    const list = [candidate("a", "Ayu")];
    expect(autoSeats(list, [{ seatNo: 3, employeeId: "a", role: "peserta" }])).toEqual([]);
    const many = crowd(SEAT_CAPACITY + 5).map(item => candidate(item.id, item.name));
    const seated = autoSeats(many, []);
    expect(seated).toHaveLength(SEAT_CAPACITY);
    expect(new Set(seated.map(item => item.seatNo)).size).toBe(SEAT_CAPACITY);
  });
});

describe("denah duduk (jumlah kursi)", () => {
  it("draws enough chairs for the highest chair set and for everyone seated, never past the room", () => {
    expect(chairCount([])).toBe(0);
    expect(chairCount([0, 1, 2])).toBe(3);
    expect(chairCount([0, 9])).toBe(10);
    expect(chairCount([40])).toBe(SEAT_CAPACITY);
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
});

describe("denah duduk (jumlah orang)", () => {
  it("counts the session's people and the BOD and Executive Office once each, so the tab never says more seated than people", () => {
    expect(seatHeadcount(["a", "b", "c"], ["bod1", "bod2", "eo"])).toBe(6);
    expect(seatHeadcount(["a", "bod1"], new Map([["bod1", "bod"], ["eo", "eo"]]).keys())).toBe(3);
    expect(seatHeadcount([], [])).toBe(0);
  });
});
