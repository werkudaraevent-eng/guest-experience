import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { mainWamPath } from "@/lib/routes";
import { DRESSCODE_ACTIVITIES, DRESSCODE_DAYS, DRESSCODE_OTHER, DRESSCODE_PACK, DRESSCODE_THUMBS, dresscodeActivityFor, say } from "./dresscode";

const publicDir = join(decodeURIComponent(new URL(".", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "..", "..", "..", "public");

describe("Dresscode dan bawaan (23 Dec 2026)", () => {
  it("lives at /wam2026/dresscode, one section per activity behind a hash", () => {
    expect(mainWamPath.dresscode()).toBe("/wam2026/dresscode");
    expect(mainWamPath.dresscode("award")).toBe("/wam2026/dresscode#award");
    expect(DRESSCODE_ACTIVITIES.map(activity => activity.id)).toEqual(["jalan", "karaoke", "sport", "tb", "award"]);
  });

  it("has every photo in public/wam/dresscode, with its size and alt text in both languages", () => {
    const photos = [...DRESSCODE_ACTIVITIES.flatMap(activity => activity.photos.map(photo => photo.src)), ...DRESSCODE_THUMBS];
    for (const src of photos) expect(existsSync(join(publicDir, src)), src).toBe(true);
    for (const photo of DRESSCODE_ACTIVITIES.flatMap(activity => activity.photos)) {
      expect(photo.width).toBeGreaterThan(0);
      expect(photo.height).toBeGreaterThan(0);
      expect(say(photo.alt, "id").length).toBeGreaterThan(0);
      expect(say(photo.alt, "en").length).toBeGreaterThan(0);
    }
  });

  it("says Awarding Night is Wastra Couture with Do's and Don'ts from the deck (no AI note), the rest AI inspiration", () => {
    const award = DRESSCODE_ACTIVITIES.find(activity => activity.id === "award")!;
    expect(say(award.theme, "id")).toContain("Wastra Couture");
    expect(award.ai).toBe(false);
    expect(award.photos.filter(photo => photo.tag === "do")).toHaveLength(2);
    expect(award.photos.filter(photo => photo.tag === "dont")).toHaveLength(2);
    expect(DRESSCODE_ACTIVITIES.filter(activity => activity.id !== "award").every(activity => activity.ai)).toBe(true);
    expect(say(DRESSCODE_ACTIVITIES.find(activity => activity.id === "karaoke")!.theme, "id")).toMatch(/Retro 90s/);
  });

  it("says the four outfit highlights and the free choice for the rest (owner, 30 Dec 2026), and what else to bring", () => {
    expect(DRESSCODE_DAYS.map(item => say(item.outfit, "id"))).toEqual(["Retro 90s", "Sporty, siap bertanding", "Wastra Couture", "Nuansa putih"]);
    expect(say(DRESSCODE_OTHER, "id")).toContain("outfit bebas");
    expect(JSON.stringify([DRESSCODE_DAYS, DRESSCODE_OTHER, DRESSCODE_ACTIVITIES])).not.toMatch(/\blab\b|workshop/i);
    const pack = DRESSCODE_PACK.map(item => say(item.text, "id"));
    for (const item of ["Identitas diri (KTP)", "Tumbler", "Payung atau topi"]) expect(pack).toContain(item);
  });

  it("keeps the deadline item first in Yang dibawa", () => {
    expect(DRESSCODE_PACK[0].must).toBe(true);
    expect(DRESSCODE_PACK.filter(item => item.must)).toHaveLength(1);
  });

  it("finds the section of an agenda entry from its title only, and nothing for the rest", () => {
    expect(dresscodeActivityFor("Wastra Couture Awarding Night")).toBe("award");
    expect(dresscodeActivityFor("Award Night")).toBe("award");
    expect(dresscodeActivityFor("Werkudara Got Talent: Karaoke Night")).toBe("karaoke");
    expect(dresscodeActivityFor("Werkudara Got Talent: Gelanggang Nusantara")).toBe("sport");
    for (const title of ["The Pasar Loop", "BNS Bingo Thriller", "Jatim Park Time Bank Race"]) expect(dresscodeActivityFor(title), title).toBe("tb");
    // As typed in the Rundown on 30 Dec 2026.
    expect(dresscodeActivityFor("Awarding Night: Wastra Couture")).toBe("award");
    for (const title of ["BNS Bingo Thrill Experience", "The Time Bank Race Team Building"]) expect(dresscodeActivityFor(title), title).toBe("tb");
    expect(dresscodeActivityFor("Karaoke Battle")).toBe("karaoke");
    expect(dresscodeActivityFor("The Time-Bank Race")).toBe("tb");
    expect(dresscodeActivityFor("Explore Theme Park Klub Bunga")).toBe("tb");
    expect(dresscodeActivityFor("Sport Activity")).toBe("sport");
    expect(dresscodeActivityFor("Berangkat dengan kereta")).toBe("jalan");
    expect(dresscodeActivityFor("Pemaparan departemen")).toBeNull();
    expect(dresscodeActivityFor("Transportasi ke hotel")).toBeNull();
  });
});
