import { describe, expect, it } from "vitest";
import { fromLocal, haversineM, HOTEL_DEFAULT } from "./geo";
import {
  categoryCounts, filterPlaces, hasPanitiaNote, normalizePlaces, OUTSIDE_PLACES, participantHours, participantNote, participantPhone, participantPlaces, PETA_CATEGORIES, telHref,
  type PetaPlace,
} from "./places";
import { seedPlaces } from "./resolve";

const place = (over: Partial<PetaPlace> & Pick<PetaPlace, "id">): PetaPlace => ({
  category: "makan", name: over.id, address: null, lat: HOTEL_DEFAULT.lat, lng: HOTEL_DEFAULT.lng, phone: null, hours: null, note: null, mapsUrl: null, active: true, order: 0, source: "google-maps", ...over,
});
const at = (x: number, y: number) => fromLocal(HOTEL_DEFAULT, { x, y });

describe("what a participant may read of a place", () => {
  it("never shows an ATM's phone (it is the bank's call center), whatever the row says", () => {
    expect(participantPhone({ category: "atm", phone: "(021) 1500046" })).toBeNull();
    expect(participantPhone({ category: "makan", phone: "(0341) 5025111" })).toBe("(0341) 5025111");
    expect(participantPhone({ category: "makan", phone: "  " })).toBeNull();
    expect(participantPhone({ category: "makan", phone: null })).toBeNull();
  });
  it("draws no hours row when none were typed", () => {
    expect(participantHours({ hours: null })).toBeNull();
    expect(participantHours({ hours: "  " })).toBeNull();
    expect(participantHours({ hours: "Setiap hari 08.00 sampai 21.00" })).toBe("Setiap hari 08.00 sampai 21.00");
  });
  it("filters the collector's own words out of the note", () => {
    expect(participantNote("Nomor telepon adalah layanan pusat bank (call center), bukan nomor lokasi ATM")).toBeNull();
    expect(participantNote("Jam buka belum terbaca; di daftar tertulis buka malam")).toBeNull();
    expect(participantNote("Perlu dicek panitia")).toBeNull();
    expect(participantNote("Parkir motor di depan")).toBe("Parkir motor di depan");
    expect(participantNote(null)).toBeNull();
    expect(hasPanitiaNote("Jam buka belum terbaca")).toBe(true);
    expect(hasPanitiaNote("Parkir motor di depan")).toBe(false);
  });
  it("makes a tel: link of digits and a plus", () => {
    expect(telHref("(0341) 5025-111")).toBe("tel:03415025111");
    expect(telHref("+62 341 5025111")).toBe("tel:+623415025111");
  });
});

describe("the places on the map", () => {
  const rows = [
    place({ id: "jauh", lat: at(0, 2500).lat, lng: at(0, 2500).lng }),
    place({ id: "dekat", lat: at(160, 0).lat, lng: at(160, 0).lng, phone: "0341 1", hours: "08.00 sampai 17.00" }),
    place({ id: "sembunyi", active: false, lat: at(50, 0).lat, lng: at(50, 0).lng }),
    place({ id: "luar", lat: at(0, 3500).lat, lng: at(0, 3500).lng }),
    place({ id: "atm-dekat", category: "atm", phone: "(021) 1500046", lat: at(0, 400).lat, lng: at(0, 400).lng }),
  ];
  const shown = participantPlaces(rows, HOTEL_DEFAULT);
  it("shows only active places inside 3 km, nearest first", () => {
    expect(shown.map(item => item.id)).toEqual(["dekat", "atm-dekat", "jauh"]);
  });
  it("gives walking minutes (80 m a minute) from the straight-line distance", () => {
    const near = shown[0];
    expect(near.meters).toBeCloseTo(haversineM(HOTEL_DEFAULT, rows[1]), 6);
    expect(near.minutes).toBe(Math.round(near.meters / 80));
    expect(shown[2].minutes).toBeGreaterThan(25);
  });
  it("hands the browser an ATM without its phone", () => {
    expect(shown.find(item => item.id === "atm-dekat")?.phone).toBeNull();
    expect(shown.find(item => item.id === "dekat")?.phone).toBe("0341 1");
  });
  it("counts and filters by category", () => {
    const counts = categoryCounts(shown);
    expect(counts.semua).toBe(3);
    expect(counts.makan).toBe(2);
    expect(counts.atm).toBe(1);
    expect(counts.wisata).toBe(0);
    expect(filterPlaces(shown, "atm").map(item => item.id)).toEqual(["atm-dekat"]);
    expect(filterPlaces(shown, "semua")).toHaveLength(3);
    expect(filterPlaces(shown, "wisata")).toEqual([]);
  });
});

describe("rows from the database", () => {
  it("accepts the stored shape and drops what is unusable", () => {
    const rows = normalizePlaces([
      { id: "a", category: "makan", name: "Warung A", lat: "-7.88", lng: "112.52", maps_url: "https://www.google.com/maps/place/A", active: true, sort: 3, source: "panitia" },
      { id: "b", category: "tidak-ada", name: "B", lat: -7.88, lng: 112.52 },
      { id: "c", category: "makan", name: "C", lat: "x", lng: 112.52 },
      null,
      { id: "d", category: "atm", name: "ATM D", lat: -7.88, lng: 112.52, active: false },
    ]);
    expect(rows.map(row => row.id)).toEqual(["a", "d"]);
    expect(rows[0]).toMatchObject({ lat: -7.88, mapsUrl: "https://www.google.com/maps/place/A", order: 3, source: "panitia", active: true });
    expect(rows[1].active).toBe(false);
  });
});

describe("the places that come with the code", () => {
  const seed = seedPlaces();
  const shown = participantPlaces(seed, HOTEL_DEFAULT);
  it("are the 78 collected ones in the 7 categories, all inside the circle", () => {
    expect(seed).toHaveLength(78);
    expect(shown).toHaveLength(78);
    expect(new Set(seed.map(item => item.category))).toEqual(new Set(PETA_CATEGORIES));
  });
  it("keep Batu Night Spectacular inside the circle (about 1.9 km)", () => {
    const bns = shown.find(item => item.id === "batu-night-spectacular");
    expect(bns).toBeDefined();
    expect(bns!.meters).toBeGreaterThan(1500);
    expect(bns!.meters).toBeLessThan(2300);
  });
  it("never show a phone for an ATM, nor a collector's note", () => {
    for (const item of shown.filter(row => row.category === "atm")) expect(item.phone).toBeNull();
    for (const item of shown) expect(item.note === null || !hasPanitiaNote(item.note)).toBe(true);
  });
  it("show an hours row only where hours were collected (26 have none)", () => {
    expect(seed.filter(item => !item.hours)).toHaveLength(26);
    expect(shown.filter(item => !item.hours)).toHaveLength(26);
  });
  it("keep the station outside the map, with its own row", () => {
    expect(OUTSIDE_PLACES[0].name).toBe("Stasiun Malang Kota Baru");
    expect(seed.some(item => /stasiun/i.test(item.name))).toBe(false);
  });
});
