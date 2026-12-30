import { describe, expect, it } from "vitest";
import { isAwardNight } from "./award-session";
import { gameOfSession } from "./games";
import { isOlympicsSession } from "./olympics-session";

const key = (title: string, description = "") => gameOfSession({ title, description })?.key ?? null;

describe("the game a rundown session holds", () => {
  it("reads the title", () => {
    expect(key("Night Bingo di BNS")).toBe("night-bingo");
    expect(key("Karaoke Battle 6 Kelompok")).toBe("karaoke");
    expect(key("Werkudara Got Talent: Karaoke Night")).toBe("karaoke");
    expect(key("Malam pertama", "Makan malam, lalu Karaoke Night.")).toBe("karaoke");
    expect(key("Werkudara Got Talent: Sport")).toBeNull();
    expect(key("Wahana Jatim Park 1")).toBe("wahana");
    expect(key("Vote kostum")).toBe("vote");
  });

  it("knows the games by their new names", () => {
    expect(gameOfSession({ title: "BNS Bingo Thriller" })).toMatchObject({ key: "night-bingo", label: "BNS Bingo Thriller" });
    expect(gameOfSession({ title: "Jatim Park Time Bank Race" })).toMatchObject({ key: "wahana", label: "Jatim Park Time Bank Race" });
    expect(key("Perjalanan ke BNS")).toBeNull();
    expect(key("Werkudara Got Talent: Gelanggang Nusantara")).toBeNull();
    expect(key("BNS DOSE Experience")).toBe("night-bingo");
    expect(key("Team Building: The Time Bank Race", "Game: Wahana Jatim Park 1")).toBe("wahana");
    expect(key("Team Building: The Time-Bank Race")).toBe("wahana");
  });

  it("knows the titles typed in the Rundown on 30 Dec 2026", () => {
    expect(key("BNS Bingo Thrill Experience")).toBe("night-bingo");
    expect(key("The Time Bank Race Team Building")).toBe("wahana");
    expect(key("Werkudara Got Talent: Gelanggang Nusantara")).toBeNull();
    expect(isOlympicsSession("Werkudara Got Talent: Gelanggang Nusantara")).toBe(true);
    expect(isAwardNight("Awarding Night: Wastra Couture")).toBe(true);
    expect(isAwardNight("Free Time")).toBe(false);
  });

  it("reads a game's full name in the description when the title names none", () => {
    expect(gameOfSession({ title: "Kereta ke Malang", description: "Games on board: Guess the Spot di awal perjalanan." })).toEqual({ key: "guess-the-spot", label: "Games on Board", href: "/wam2026/game/guess-the-spot" });
    expect(key("Team Building", "Dimainkan: Wahana Jatim Park 1.")).toBe("wahana");
  });

  it("does not guess from loose words in the description, and the title wins", () => {
    expect(key("Sarapan", "Setelah ini naik bus ke Jatim Park untuk karaoke dan vote.")).toBeNull();
    expect(key("Karaoke Battle", "Lanjutan Night Bingo.")).toBe("karaoke");
    expect(key("Makan malam")).toBeNull();
  });
});
