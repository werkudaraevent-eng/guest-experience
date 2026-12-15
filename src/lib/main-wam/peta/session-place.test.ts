import { describe, expect, it } from "vitest";
import { HOTEL_ID, sessionMapLink } from "./session-place";

const places = [
  { id: "pasar-among-tani", name: "Pasar Among Tani", active: true },
  { id: "tutup", name: "Warung Tutup", active: false },
];

describe("Detail sesi's link to the map", () => {
  it("points the hotel's own rooms and grounds at the Hotel pin", () => {
    for (const text of ["Aula Utama · lantai 1", "Aula Utama", "Resto lantai 1", "Lobby hotel", "Lawn", "Ballroom", "Taman hotel", "Kumpul lobby 19.15"]) {
      expect(sessionMapLink(text, places), text).toEqual({ kind: "peta", placeId: HOTEL_ID });
    }
  });
  it("points a place the map knows by name at that place", () => {
    expect(sessionMapLink("Pasar Among Tani", places)).toEqual({ kind: "peta", placeId: "pasar-among-tani" });
  });
  it("offers Buka di Maps, by name and by car, for a station", () => {
    expect(sessionMapLink("Stasiun Tugu · pintu selatan")).toEqual({ kind: "maps", url: "https://www.google.com/maps/dir/?api=1&destination=Stasiun%20Tugu&travelmode=driving" });
    expect(sessionMapLink("Stasiun Malang")).toEqual({ kind: "maps", url: "https://www.google.com/maps/dir/?api=1&destination=Stasiun%20Malang&travelmode=driving" });
  });
  it("gives nothing for a train, a route, a home, a phone or a room", () => {
    for (const text of ["Gerbong 4", "Kereta Malang", "Yogyakarta → Malang", "Hotel → St. Malang", "Di rumah", "Via HP", "Kamarmu", "Kamar 208", "-", "off"]) {
      expect(sessionMapLink(text, places), text).toBeNull();
    }
  });
  it("gives nothing for a place it cannot tell, never a guess", () => {
    expect(sessionMapLink("Coban Rondo (angkot)", places)).toBeNull();
    expect(sessionMapLink("Pasar Among Tani")).toBeNull();
    expect(sessionMapLink("Warung Tutup", places)).toBeNull();
  });
  it("gives nothing when there is no place", () => {
    expect(sessionMapLink("", places)).toBeNull();
    expect(sessionMapLink("   ", places)).toBeNull();
    expect(sessionMapLink(null, places)).toBeNull();
    expect(sessionMapLink(undefined, places)).toBeNull();
  });
});
