import { describe, expect, it } from "vitest";
import { HOTEL_DEFAULT } from "./geo";
import { parseCenter, resolvePeta } from "./resolve";

const row = (id: string) => ({ id, category: "makan", name: `Warung ${id}`, address: null, lat: -7.88, lng: 112.52, phone: null, hours: null, note: null, maps_url: null, active: true, sort: 1, source: "panitia" });

describe("where the map's places come from", () => {
  it("uses the places that come with the code while the table is missing (before the migration)", () => {
    const data = resolvePeta({ placeRows: [], placesMigrated: false, centerRow: null, centerMigrated: false });
    expect(data.migrated).toBe(false);
    expect(data.seeded).toBe(true);
    expect(data.places).toHaveLength(78);
    expect(data.center).toEqual(HOTEL_DEFAULT);
  });
  it("uses them too while the table is there but empty", () => {
    const data = resolvePeta({ placeRows: [], placesMigrated: true, centerRow: { name: "Hotel", lat: -7.89, lng: 112.53 }, centerMigrated: true });
    expect(data.migrated).toBe(true);
    expect(data.seeded).toBe(true);
    expect(data.places).toHaveLength(78);
    expect(data.center).toEqual({ name: "Hotel", lat: -7.89, lng: 112.53 });
  });
  it("uses the table's rows once it has some", () => {
    const data = resolvePeta({ placeRows: [row("a"), row("b")], placesMigrated: true, centerRow: null, centerMigrated: true });
    expect(data.seeded).toBe(false);
    expect(data.places.map(item => item.id)).toEqual(["a", "b"]);
    expect(data.center).toEqual(HOTEL_DEFAULT);
  });
  it("keeps the hotel of the deck when the centre row is unusable", () => {
    expect(parseCenter(null)).toEqual(HOTEL_DEFAULT);
    expect(parseCenter({ name: "", lat: null, lng: null })).toEqual(HOTEL_DEFAULT);
    expect(parseCenter({ name: "Hotel", lat: 200, lng: 10 })).toEqual(HOTEL_DEFAULT);
    expect(parseCenter({ name: " Hotel B ", lat: -7.9, lng: 112.5 })).toEqual({ name: "Hotel B", lat: -7.9, lng: 112.5 });
  });
});
