import { describe, expect, it } from "vitest";
import { buildAdminPeta } from "./admin-board";
import { fromLocal, HOTEL_DEFAULT, outsideMessage, haversineM } from "./geo";
import { linkWords } from "./link";
import { checkPoint } from "./point";
import { seedPlaces } from "./resolve";

const linkAt = (point: { lat: number; lng: number }) => `https://www.google.com/maps/place/Contoh/@${point.lat},${point.lng},17z`;

describe("what Admin says about a pasted link", () => {
  it("reads a point inside the 3 km and says how far it is", () => {
    const point = fromLocal(HOTEL_DEFAULT, { x: 420, y: -300 });
    const check = checkPoint(linkAt(point), HOTEL_DEFAULT);
    expect(check.status).toBe("ok");
    expect(check.message).toMatch(/^Koordinat terbaca: -?\d+\.\d{5}, \d+\.\d{5}\. \d+ m dari hotel, di dalam batas peta\.$/);
  });
  it("refuses a point beyond 3 km in the exact words", () => {
    const point = fromLocal(HOTEL_DEFAULT, { x: 3100, y: 0 });
    const check = checkPoint(linkAt(point), HOTEL_DEFAULT);
    expect(check.status).toBe("luar");
    expect(check.message).toBe(outsideMessage(haversineM(HOTEL_DEFAULT, point)));
    expect(check.message).toBe("Titik ini 3,1 km dari hotel, di luar batas peta");
  });
  it("tells a far point from a near one at the edge", () => {
    expect(checkPoint(linkAt(fromLocal(HOTEL_DEFAULT, { x: 2950, y: 0 })), HOTEL_DEFAULT).status).toBe("ok");
    expect(checkPoint(linkAt(fromLocal(HOTEL_DEFAULT, { x: 3050, y: 0 })), HOTEL_DEFAULT).status).toBe("luar");
  });
  it("asks for the long link when it is a short one, and says when nothing can be read", () => {
    expect(checkPoint("https://maps.app.goo.gl/AbCdEf123", HOTEL_DEFAULT)).toEqual({ status: "pendek", message: linkWords.pendek });
    expect(checkPoint("", HOTEL_DEFAULT)).toEqual({ status: "kosong", message: linkWords.kosong });
    expect(checkPoint("bukan tautan", HOTEL_DEFAULT)).toEqual({ status: "tidak", message: linkWords.tidak });
  });
});

describe("the board of Admin", () => {
  it("lists the bundled places, marked, while the table is missing or empty", () => {
    const board = buildAdminPeta({ migrated: false, rows: [], center: HOTEL_DEFAULT });
    expect(board.migrated).toBe(false);
    expect(board.seeded).toBe(true);
    expect(board.places).toHaveLength(78);
    expect(board.counts).toMatchObject({ total: 78, active: 78, noHours: 26, outside: 0 });
    expect(board.counts.panitiaNotes).toBeGreaterThan(0);
    expect(board.sources).toMatchObject({ places: "Google Maps, perlu verifikasi panitia", base: "OpenStreetMap", takenPlaces: "2026-12-15", takenBase: "2026-12-15" });
    expect(board.baseOutOfDate).toBe(false);
  });
  it("counts an ATM's empty phone as fine, and groups by category", () => {
    const board = buildAdminPeta({ migrated: true, rows: seedPlaces(), center: HOTEL_DEFAULT });
    expect(board.seeded).toBe(false);
    expect(board.counts.noPhone).toBe(seedPlaces().filter(item => !item.phone && item.category !== "atm").length);
    const categories = board.places.map(item => item.category);
    expect([...categories].sort()).toEqual(categories);
  });
  it("marks places that fall outside a new centre, and the base map as out of date", () => {
    const far = { name: "Hotel lain", ...fromLocal(HOTEL_DEFAULT, { x: 2000, y: 2000 }) };
    const board = buildAdminPeta({ migrated: true, rows: seedPlaces(), center: far });
    expect(board.baseOutOfDate).toBe(true);
    expect(board.counts.outside).toBeGreaterThan(0);
    expect(board.places.filter(item => !item.inside)).toHaveLength(board.counts.outside);
  });
});
