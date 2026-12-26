import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { teamPicture } from "./kelompok-gambar";

describe("Gambar standar kelompok", () => {
  it("has both files for each of the six kelompok, all different, and none for another number", () => {
    const files = [1, 2, 3, 4, 5, 6].flatMap(number => [teamPicture(number), teamPicture(number, "lebar")]);
    expect(new Set(files).size).toBe(12);
    for (const file of files) expect(existsSync(`public${file}`)).toBe(true);
    expect([teamPicture(0), teamPicture(7), teamPicture(NaN)]).toEqual([null, null, null]);
  });
});
