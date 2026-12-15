import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { isPetaBase, OSM_COPYRIGHT_URL, PETA_BASE_INFO, PETA_BASE_URL, type PetaBase } from "./base";
import { haversineM, RADIUS_M } from "./geo";

/** The static base map the app serves is the one the code was written for: the shape the loader trusts, the centre it was cut around, the day, the licence link. */
const file = JSON.parse(readFileSync(path.join(process.cwd(), "public", PETA_BASE_URL), "utf8")) as unknown;

describe("the base map file", () => {
  it("has the shape the loader trusts", () => {
    expect(isPetaBase(file)).toBe(true);
  });
  it("is cut around the centre and the day the code says, within the 3 km", () => {
    const base = file as PetaBase;
    expect(haversineM(base.pusat, PETA_BASE_INFO.center)).toBeLessThan(1);
    expect(base.r).toBe(RADIUS_M);
    expect(base.diambil).toBe(PETA_BASE_INFO.taken);
    expect(base.sumber).toMatch(/osm|openstreetmap/i);
  });
  it("names a few main roads for the first view (at most four labels are drawn)", () => {
    const base = file as PetaBase;
    expect(base.nama.filter(([, , , , rank]) => rank === 1).length).toBeGreaterThanOrEqual(1);
  });
  it("is refused when it is not the file we know", () => {
    expect(isPetaBase(null)).toBe(false);
    expect(isPetaBase({ ver: 1 })).toBe(false);
    expect(isPetaBase({ ...(file as object), ver: 2 })).toBe(false);
  });
  it("links its attribution to OpenStreetMap's copyright page (ODbL)", () => {
    expect(OSM_COPYRIGHT_URL).toBe("https://www.openstreetmap.org/copyright");
  });
});
