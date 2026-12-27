import { describe, expect, it } from "vitest";
import type { MwTrip, MwTripSeat } from "../types";
import { openingCoach, seatMapOf, seatMapsOf, trainSeatOf } from "./seat-map";

/* Detail kursi: reading the seat text, coaches and rows, the seatmate, seats that cannot be read. */

const people = new Map([
  ["me", { name: "Contoh Kamu", department: "Keuangan" }],
  ["a", { name: "Contoh Asa", department: "Kreatif" }],
  ["b", { name: "Contoh Bayu", department: "Produksi" }],
  ["c", { name: "Contoh Citra", department: "Operasional" }],
  ["d", { name: "Contoh Dodi", department: "Teknologi" }],
]);
const seat = (employeeId: string, text: string, tripId = "t"): MwTripSeat => ({ tripId, employeeId, seat: text, vehicle: "" });

describe("trainSeatOf", () => {
  it("reads the coach and the seat like the ticket does", () => {
    expect(trainSeatOf("Gerbong EKS-4 · Kursi 12C")).toEqual({ coach: "EKS-4", row: 12, letter: "C", code: "12C" });
    expect(trainSeatOf("gerbong eks-3 · kursi 01a")).toEqual({ coach: "EKS-3", row: 1, letter: "A", code: "1A" });
    expect(trainSeatOf("Gerbong 3 · Kursi 8D")?.code).toBe("8D");
  });

  it("leaves out what is not coach + row + A to D", () => {
    expect(trainSeatOf("Kursi 12C")).toBeNull();
    expect(trainSeatOf("Gerbong 3")).toBeNull();
    expect(trainSeatOf("Gerbong 3 · Kursi 12E")).toBeNull();
    expect(trainSeatOf("Gerbong 3 · Kursi Bebas")).toBeNull();
    expect(trainSeatOf("Gerbong 3 · Kursi 0A")).toBeNull();
    expect(trainSeatOf("Gerbong 3 · Kursi 120A")).toBeNull();
    expect(trainSeatOf("")).toBeNull();
  });
});

describe("seatMapOf", () => {
  const seats = [
    seat("me", "Gerbong EKS-4 · Kursi 3C"), seat("a", "Gerbong EKS-4 · Kursi 3D"), seat("b", "Gerbong EKS-4 · Kursi 3B"),
    seat("c", "Gerbong EKS-3 · Kursi 1A"), seat("d", "Bebas"), seat("x", "Gerbong EKS-4 · Kursi 2A", "other-trip"), seat("e", "  "),
  ];

  it("splits the coaches in order and, for another class, fills every row up to the highest one used", () => {
    const map = seatMapOf("t", seats, "me", people, false);
    expect(map.coaches.map(coach => coach.coach)).toEqual(["EKS-3", "EKS-4"]);
    const eks4 = map.coaches[1];
    expect(eks4.rows).toHaveLength(3);
    expect(eks4.rows.map(row => row.map(cell => cell.code))).toEqual([["1A", "1B", "1C", "1D"], ["2A", "2B", "2C", "2D"], ["3A", "3B", "3C", "3D"]]);
    expect(eks4.rows[0].every(cell => cell.person === null)).toBe(true);
    // The seat on another trip stays there.
    expect(eks4.rows[1][0].person).toBeNull();
    expect(map.coaches[0].rows).toHaveLength(1);
    expect(map.coaches[0].rows[0][0].person).toEqual({ name: "Contoh Citra", department: "Operasional" });
  });

  it("draws an eksekutif coach whole: 13 rows, and no seat at 1D and 13A", () => {
    const [eks3, eks4] = seatMapOf("t", seats, "me", people).coaches;
    for (const coach of [eks3, eks4]) {
      expect(coach.rows).toHaveLength(13);
      expect(coach.rows.flat().filter(cell => cell.status === "none").map(cell => cell.code)).toEqual(["1D", "13A"]);
      expect(coach.rows.flat().filter(cell => cell.status !== "none")).toHaveLength(50);
    }
    // A seat that layout does not have: another coach, drawn to the highest row used.
    expect(seatMapOf("t", [seat("me", "Gerbong 1 · Kursi 1D")], "me", people).coaches[0].rows).toHaveLength(1);
    expect(seatMapOf("t", [seat("me", "Gerbong 1 · Kursi 16A")], "me", people).coaches[0].rows).toHaveLength(16);
  });

  it("says whose each seat is, and where WAM sits in the coach", () => {
    const eks4 = seatMapOf("t", [...seats, seat("e", "Gerbong EKS-4 · Kursi 2D")], "me", people).coaches[1];
    expect(eks4.ours).toEqual({ count: 4, from: 2, to: 3 });
    expect(eks4.rows[1].map(cell => cell.status)).toEqual(["outside", "outside", "empty", "ours"]);
    expect(eks4.rows[2].map(cell => cell.status)).toEqual(["empty", "ours", "ours", "ours"]);
    expect(eks4.rows[0].map(cell => cell.status)).toEqual(["outside", "outside", "outside", "none"]);
  });

  it("a single seat (1C, 13B) has no seat next to it; an empty one beside it is not single", () => {
    const at = (code: string) => seatMapOf("t", [seat("me", `Gerbong 1 · Kursi ${code}`)], "me", people);
    expect(at("1C").single).toBe(true);
    expect(at("13B").single).toBe(true);
    expect(at("5B").single).toBe(false);
    expect(seatMapOf("t", seats, "nobody", people).single).toBe(false);
  });

  it("marks me and the seatmate on my side of the aisle (C with D), not across it", () => {
    const map = seatMapOf("t", seats, "me", people);
    expect(map.mine).toEqual({ coach: "EKS-4", code: "3C" });
    expect(map.mate).toEqual({ name: "Contoh Asa", department: "Kreatif" });
    const row3 = map.coaches[1].rows[2];
    expect(row3.map(cell => [cell.code, cell.me, cell.mate])).toEqual([["3A", false, false], ["3B", false, false], ["3C", true, false], ["3D", false, true]]);
    expect(openingCoach(map)).toBe("EKS-4");
  });

  it("pairs A with B, and has no seatmate when that seat is empty", () => {
    expect(seatMapOf("t", [seat("me", "Gerbong 1 · Kursi 5B"), seat("a", "Gerbong 1 · Kursi 5A")], "me", people).mate?.name).toBe("Contoh Asa");
    const alone = seatMapOf("t", [seat("me", "Gerbong 1 · Kursi 5B"), seat("a", "Gerbong 1 · Kursi 5C")], "me", people);
    expect(alone.mate).toBeNull();
    expect(alone.coaches[0].rows[4].some(cell => cell.mate)).toBe(false);
  });

  it("lists seats that cannot be read, and a second person on a taken seat, under the map", () => {
    const map = seatMapOf("t", [...seats, seat("me", "Gerbong EKS-4 · Kursi 9A"), seat("b", "Gerbong 9 · Kursi 1A"), seat("a", "Gerbong EKS-3 · Kursi 1A")], "me", people);
    // "me" and "b" appear once (first row wins); "a" already sits in 3D.
    expect(map.others).toEqual([{ name: "Contoh Dodi", seat: "Bebas", me: false }]);
    const clash = seatMapOf("t", [seat("c", "Gerbong 1 · Kursi 1A"), seat("me", "Gerbong 1 · Kursi 1A")], "me", people);
    expect(clash.others).toEqual([{ name: "Contoh Kamu", seat: "Gerbong 1 · Kursi 1A", me: true }]);
    expect(clash.mine).toBeNull();
    expect(openingCoach(clash)).toBe("1");
  });

  it("carries names and departments only, an unknown person with an empty name", () => {
    const map = seatMapOf("t", [seat("ghost", "Gerbong 1 · Kursi 1A")], "me", people);
    expect(map.coaches[0].rows[0][0].person).toEqual({ name: "", department: "" });
    expect(JSON.stringify(map)).not.toContain("ghost");
    expect(map.mine).toBeNull();
  });
});

describe("people who are no participant", () => {
  const guests = [{ name: "Fotografer 1", seat: "Gerbong EKS-3 · Kursi 12A" }, { name: "Fotografer 2", seat: "Gerbong EKS-3 · Kursi 12B" }, { name: "Kru", seat: "" }];
  it("sit on the map by name as part of the group; without a seat they are left out", () => {
    const map = seatMapOf("t", [seat("me", "Gerbong EKS-3 · Kursi 11C"), seat("a", "Gerbong EKS-3 · Kursi 11D")], "me", people, true, guests);
    expect(map.coaches[0].rows[11].map(cell => [cell.status, cell.person?.name ?? null])).toEqual([["ours", "Fotografer 1"], ["ours", "Fotografer 2"], ["outside", null], ["outside", null]]);
    expect(map.coaches[0].ours).toEqual({ count: 4, from: 11, to: 12 });
    expect(map.others).toEqual([]);
  });
  it("on their own step only, and never on a participant's seat", () => {
    const trips = ["t", "u"].map(id => ({ id, kind: "kereta", title: "Kereta", detail: "" }) as MwTrip);
    const maps = seatMapsOf(trips, [seat("me", "Gerbong EKS-3 · Kursi 12A"), seat("me", "Gerbong EKS-3 · Kursi 1A", "u")], "me", people, { t: guests });
    expect(maps.t.mine?.code).toBe("12A");
    expect(maps.t.others).toEqual([{ name: "Fotografer 1", seat: "Gerbong EKS-3 · Kursi 12A", me: false }]);
    expect(maps.t.mate?.name).toBe("Fotografer 2");
    expect(maps.u.coaches[0].ours.count).toBe(1);
  });
});

describe("seatMapsOf", () => {
  const trip = (id: string, kind: MwTrip["kind"]) => ({ id, kind }) as MwTrip;
  it("only train steps with at least one seat on the map", () => {
    const maps = seatMapsOf([trip("t", "kereta"), trip("u", "kereta"), trip("bus", "bus")], [
      seat("me", "Gerbong 1 · Kursi 1A"), seat("me", "Bebas", "u"), seat("me", "Gerbong 1 · Kursi 1A", "bus"),
    ], "me", people);
    expect(Object.keys(maps)).toEqual(["t"]);
  });

  it("the way back gets its own map like the way there; a class named on the step is not drawn as eksekutif", () => {
    const step = (id: string, direction: MwTrip["direction"], detail: string) => ({ id, kind: "kereta", direction, title: "Kereta", detail }) as MwTrip;
    const maps = seatMapsOf([step("t", "berangkat", "Contoh (190)"), step("u", "pulang", "Contoh (85)"), step("v", "pulang", "Contoh · Ekonomi")], [
      seat("me", "Gerbong EKS-4 · Kursi 2A"), seat("me", "Gerbong utama · Kursi 3C", "u"), seat("me", "Gerbong 2 · Kursi 4A", "v"),
    ], "me", people);
    expect(Object.keys(maps)).toEqual(["t", "u", "v"]);
    expect(maps.u.mine).toEqual({ coach: "UTAMA", code: "3C" });
    expect([maps.t, maps.u, maps.v].map(map => map.coaches[0].rows.length)).toEqual([13, 13, 4]);
  });
});
