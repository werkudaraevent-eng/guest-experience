import { describe, expect, it } from "vitest";
import { albumInputSchema, albumPatchSchema, albumProblem, itemPatchSchema, nameShows, signOf, slugProblem, wallPhase, wishOnlySchema, wishSchema, wordCount, capWords, wordsProblem } from "./album";

describe("album address", () => {
  it("takes short lowercase words", () => {
    expect(slugProblem("ctl")).toBeNull();
    expect(slugProblem("natal-2026")).toBeNull();
  });
  it("refuses what is not an address, a reserved word or a visit link's shape", () => {
    for (const bad of ["a", "-ctl", "ctl-", "CTL", "ctl lighting", "x".repeat(33)]) expect(slugProblem(bad)).not.toBeNull();
    for (const reserved of ["admin", "api", "wall", "up"]) expect(slugProblem(reserved)).not.toBeNull();
    expect(slugProblem("jcwf1112-k7q2mx9a")).not.toBeNull();
  });
});

describe("album settings", () => {
  it("fills what is left out", () => {
    const album = albumInputSchema.parse({ slug: " CTL ", title: "A Thousand Wishes" });
    expect(album).toMatchObject({ slug: "ctl", mode: "wish", active: true, toTv: false, names: "choice", maxItems: 2000, closesAt: null });
    expect(album.pin).toBeUndefined();
  });
  it("takes a PIN of 4 to 8 digits, or empty to open the album", () => {
    expect(albumInputSchema.safeParse({ slug: "ctl", title: "x", pin: "1234" }).success).toBe(true);
    expect(albumInputSchema.safeParse({ slug: "ctl", title: "x", pin: "" }).success).toBe(true);
    expect(albumInputSchema.safeParse({ slug: "ctl", title: "x", pin: "12a4" }).success).toBe(false);
    expect(albumInputSchema.safeParse({ slug: "ctl", title: "x", pin: "123" }).success).toBe(false);
  });
  it("a change touches only what it names", () => {
    expect(albumPatchSchema.parse({ active: false })).toEqual({ active: false });
    expect(albumPatchSchema.safeParse({}).success).toBe(false);
    expect(itemPatchSchema.safeParse({}).success).toBe(false);
  });
});

describe("wishes", () => {
  it("a wish alone needs words; with a photo it may be empty", () => {
    expect(wishOnlySchema.safeParse({ message: "  " }).success).toBe(false);
    expect(wishSchema.parse({ message: "" })).toEqual({ message: "", name: "", showName: true });
  });
  it("is at most 140 characters, a name at most 40", () => {
    expect(wishOnlySchema.safeParse({ message: "a".repeat(140) }).success).toBe(true);
    expect(wishOnlySchema.safeParse({ message: "a".repeat(141) }).success).toBe(false);
    expect(wishSchema.safeParse({ message: "", name: "n".repeat(41) }).success).toBe(false);
  });
  it("shows the name by the album's rule", () => {
    expect(nameShows("choice", true)).toBe(true);
    expect(nameShows("choice", false)).toBe(false);
    expect(nameShows("always", false)).toBe(true);
    expect(nameShows("never", true)).toBe(false);
  });
});

describe("an album taking nothing now", () => {
  const open = { active: true, closesAt: null, maxItems: 3 };
  it("open until closed, past its time or full", () => {
    expect(albumProblem(open, 2)).toBeNull();
    expect(albumProblem({ ...open, active: false }, 0)).toMatch(/ditutup/);
    expect(albumProblem({ ...open, closesAt: "2026-12-10T00:00:00Z" }, 0, Date.parse("2026-12-11T00:00:00Z"))).toMatch(/ditutup/);
    expect(albumProblem(open, 3)).toMatch(/Batas 3/);
  });
});

it("a signature only when the album has a title for it", () => {
  expect(signOf({ signTitle: " ", signLine: "x" })).toBeNull();
  expect(signOf({ signTitle: "A Thousand Wishes", signLine: " Christmas Tree Lighting 2026 " })).toEqual({ title: "A Thousand Wishes", line: "Christmas Tree Lighting 2026" });
});

describe("wall plan (wishes from a time)", () => {
  it("plays photos before the wishes time and wishes from it", () => {
    const at = "2026-12-11T18:00:00+07:00";
    expect(wallPhase(at, Date.parse("2026-12-11T17:59:00+07:00"))).toBe("photos");
    expect(wallPhase(at, Date.parse("2026-12-11T18:00:00+07:00"))).toBe("wishes");
    expect(wallPhase(null)).toBe("wishes");
  });
  it("takes the wishes time and the photo album, and a patch keeps the rest", () => {
    const patch = albumPatchSchema.parse({ wishesAt: "2026-12-11T18:00:00+07:00", wallAlbumId: "6f1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d" });
    expect(patch).toEqual({ wishesAt: "2026-12-11T18:00:00+07:00", wallAlbumId: "6f1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d" });
    expect(albumInputSchema.parse({ slug: "ctl", title: "A" }).wishesAt).toBeNull();
  });
});

describe("word limit of a wish", () => {
  it("counts words and cuts after the limit, keeping a space after the last word", () => {
    expect(wordCount("  Damai,  sehat bersama ")).toBe(3);
    expect(wordCount("")).toBe(0);
    expect(capWords("Damai sehat bersama", 3)).toBe("Damai sehat bersama");
    expect(capWords("Damai sehat ", 2)).toBe("Damai sehat ");
    expect(capWords("Damai sehat bersama s", 3)).toBe("Damai sehat bersama");
    expect(capWords("satu dua tiga empat lima", 3)).toBe("satu dua tiga");
  });
  it("says when a wish has too many words, and nothing without a limit", () => {
    expect(wordsProblem("satu dua tiga empat", 3)).toBe("Harapan paling banyak 3 kata.");
    expect(wordsProblem("satu dua tiga", 3)).toBeNull();
    expect(wordsProblem("satu dua tiga empat", null)).toBeNull();
  });
  it("takes a limit of 1 to 30 words on an album, or none", () => {
    expect(albumPatchSchema.safeParse({ wishWords: 3 }).success).toBe(true);
    expect(albumPatchSchema.safeParse({ wishWords: null }).success).toBe(true);
    expect(albumPatchSchema.safeParse({ wishWords: 0 }).success).toBe(false);
    expect(albumPatchSchema.safeParse({ wishWords: 31 }).success).toBe(false);
  });
});
