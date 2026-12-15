import { describe, expect, it } from "vitest";
import { formatDistance, fromLocal, haversineM, HOTEL_DEFAULT, insideRadius, outsideKm, outsideMessage, RADIUS_M, toLocal, validCoordinate, walkMinutes } from "./geo";

describe("distance on the map", () => {
  it("measures a straight line in metres (0.01 degree of latitude is 1112 m)", () => {
    const north = { lat: HOTEL_DEFAULT.lat + 0.01, lng: HOTEL_DEFAULT.lng };
    expect(haversineM(HOTEL_DEFAULT, north)).toBeCloseTo(1111.95, 0);
    expect(haversineM(HOTEL_DEFAULT, HOTEL_DEFAULT)).toBe(0);
  });
  it("is the same both ways", () => {
    const there = { lat: -7.9, lng: 112.55 };
    expect(haversineM(HOTEL_DEFAULT, there)).toBeCloseTo(haversineM(there, HOTEL_DEFAULT), 6);
  });
  it("keeps the radius at 3 km and tells inside from outside", () => {
    expect(RADIUS_M).toBe(3000);
    expect(insideRadius(HOTEL_DEFAULT, fromLocal(HOTEL_DEFAULT, { x: 2900, y: 0 }))).toBe(true);
    expect(insideRadius(HOTEL_DEFAULT, fromLocal(HOTEL_DEFAULT, { x: 3100, y: 0 }))).toBe(false);
  });
  it("turns a coordinate into metres east and south of the centre and back", () => {
    const point = { lat: HOTEL_DEFAULT.lat - 0.005, lng: HOTEL_DEFAULT.lng + 0.004 };
    const local = toLocal(HOTEL_DEFAULT, point);
    expect(local.x).toBeGreaterThan(0);
    expect(local.y).toBeGreaterThan(0);
    const back = fromLocal(HOTEL_DEFAULT, local);
    expect(back.lat).toBeCloseTo(point.lat, 9);
    expect(back.lng).toBeCloseTo(point.lng, 9);
    expect(Math.hypot(local.x, local.y)).toBeCloseTo(haversineM(HOTEL_DEFAULT, point), -1);
  });
});

describe("walking and how far", () => {
  it("walks 80 m a minute, at least a minute", () => {
    expect(walkMinutes(80)).toBe(1);
    expect(walkMinutes(10)).toBe(1);
    expect(walkMinutes(400)).toBe(5);
    expect(walkMinutes(1900)).toBe(24);
  });
  it("writes metres under a kilometre and kilometres above, in both languages", () => {
    expect(formatDistance("id", 850)).toBe("850 m");
    expect(formatDistance("id", 5)).toBe("10 m");
    expect(formatDistance("id", 1940)).toBe("1,9 km");
    expect(formatDistance("en", 1940)).toBe("1.9 km");
  });
});

describe("the refusal of a point beyond 3 km", () => {
  it("says it in the exact words, one decimal, comma", () => {
    expect(outsideMessage(3104)).toBe("Titik ini 3,1 km dari hotel, di luar batas peta");
    expect(outsideMessage(12345)).toBe("Titik ini 12,3 km dari hotel, di luar batas peta");
  });
  it("never reads 3,0 for a point just past the edge", () => {
    expect(outsideKm(3004)).toBe("3,1");
  });
});

describe("a coordinate", () => {
  it("is valid inside the globe and finite", () => {
    expect(validCoordinate({ lat: -7.88, lng: 112.52 })).toBe(true);
    expect(validCoordinate({ lat: 95, lng: 10 })).toBe(false);
    expect(validCoordinate({ lat: 10, lng: 181 })).toBe(false);
    expect(validCoordinate({ lat: Number.NaN, lng: 10 })).toBe(false);
  });
});
