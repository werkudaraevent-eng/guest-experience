import { describe, expect, it } from "vitest";
import { venueOfPin, venueRowSchema, venuesOfPlace } from "./tempat";

const venue = (id: string, name: string, aliases: string[] = [], mapPlaceId: string | null = null) => ({ id, name, aliases, mapPlaceId });
const venues = [
  venue("klub-bunga", "Klub Bunga Hotel", [], "hotel"), venue("theme-park", "Theme Park Klub Bunga"), venue("bns", "Batu Night Spectacular", ["BNS"]), venue("food-garden", "Food Garden BNS"),
  venue("alun-alun", "Alun-Alun Kota Batu", ["Alun-Alun Batu"]), venue("cak-uut", "Sego Tempong Cak Uut"), venue("kayutangan", "Kayutangan Heritage", ["Kayutangan"]), venue("stasiun-malang", "Stasiun Malang"),
];
const ids = (place: string | null) => venuesOfPlace(place, venues).map(item => item.id);

describe("the venues of a session's place", () => {
  it("are found by the whole name or an alias, whatever the capitals and dashes", () => {
    expect(ids("Klub Bunga Hotel")).toEqual(["klub-bunga"]);
    expect(ids("klub bunga hotel · Ballroom")).toEqual(["klub-bunga"]);
    expect(ids("Klub Bunga Hotel (Lapangan)")).toEqual(["klub-bunga"]);
    expect(ids("alun alun batu")).toEqual(["alun-alun"]);
    expect(ids("BNS")).toEqual(["bns"]);
  });
  it("are not mistaken for another place that shares a word", () => {
    expect(ids("Theme Park Klub Bunga")).toEqual(["theme-park"]);
    expect(ids("Food Garden BNS")).toEqual(["food-garden"]);
  });
  it("are two when the place names two, and each once", () => {
    expect(ids("Sego Tempong Cak Uut dan Kayutangan")).toEqual(["cak-uut", "kayutangan"]);
    expect(ids("Kayutangan dan Kayutangan Heritage")).toEqual(["kayutangan"]);
  });
  it("are none for a route, a place still to be decided, or nothing", () => {
    for (const place of ["Klub Bunga Hotel ke Kota Malang", "RM Khas Jawa ke Klub Bunga Hotel", "Kereta Malabar (85), Malang ke Yogyakarta", "Dekat Alun-Alun Kota Batu (TBC)", "Di rumah", "", " dan ", null]) expect(ids(place)).toEqual([]);
  });
});

describe("a pin of Sekitar hotel", () => {
  it("has the venue that names it, and none otherwise", () => {
    expect(venueOfPin("hotel", venues)?.id).toBe("klub-bunga");
    expect(venueOfPin("warung", venues)).toBeNull();
    expect(venueOfPin(null, venues)).toBeNull();
  });
});

describe("a stored venue", () => {
  const row = { id: "bns", name: "BNS", address: null, map_place_id: null, aliases: [], about: "Taman.", reason: "Dekat.", facts: [], photos: [{ key: "a.jpg", caption: "Gerbang", width: 4, height: 3 }] };
  it("needs what it is, why, and a caption with every photo", () => {
    expect(venueRowSchema.safeParse(row).success).toBe(true);
    expect(venueRowSchema.safeParse({ ...row, reason: " " }).success).toBe(false);
    expect(venueRowSchema.safeParse({ ...row, photos: [{ ...row.photos[0], caption: "" }] }).success).toBe(false);
  });
  it("may carry the sections of a page of its own, and has none from before", () => {
    expect(venueRowSchema.parse(row).sections).toEqual([]);
    const section = { id: "makan", title: "Tempat makan", items: [{ name: "Restoran" }] };
    expect(venueRowSchema.parse({ ...row, sections: [section] }).sections).toEqual([{ ...section, note: null, photos: [], items: [{ name: "Restoran", where: null, detail: null, cost: null }] }]);
    expect(venueRowSchema.safeParse({ ...row, sections: [{ ...section, items: [{ name: "Restoran", cost: "Rp10.000" }] }] }).success).toBe(false);
    // A part with only photos: a floor plan.
    expect(venueRowSchema.safeParse({ ...row, sections: [{ ...section, items: [], photos: row.photos }] }).success).toBe(true);
  });
});
