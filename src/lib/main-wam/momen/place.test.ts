import { describe, expect, it } from "vitest";
import { metresBetween, nearestPlace, photoPlace } from "./place";

const hotel = { name: "Hotel Contoh", lat: -7.8700, lng: 112.5200 };
const taman = { name: "Taman Contoh", lat: -7.8800, lng: 112.5300 };

describe("Momen place name", () => {
  it("measures metres between two points", () => {
    expect(Math.round(metresBetween({ lat: 0, lng: 0 }, { lat: 0, lng: 0.001 }))).toBe(111);
  });
  it("takes the nearest known point within 300 m, else nothing", () => {
    expect(nearestPlace({ lat: -7.8701, lng: 112.5201 }, [taman, hotel])).toBe("Hotel Contoh");
    expect(nearestPlace({ lat: -7.9, lng: 112.6 }, [taman, hotel])).toBeNull();
    expect(nearestPlace(null, [hotel])).toBeNull();
  });
  it("prefers the session's own place over the position", () => {
    expect(photoPlace("Stasiun Contoh", { lat: -7.8701, lng: 112.5201 }, [hotel])).toBe("Stasiun Contoh");
    expect(photoPlace("  ", { lat: -7.8701, lng: 112.5201 }, [hotel])).toBe("Hotel Contoh");
  });
});
