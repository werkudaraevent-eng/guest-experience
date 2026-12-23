import { describe, expect, it } from "vitest";
import { daysToGo, daysUntilEvent, homeGreeting } from "./greeting";

/* The head's day line with the role (T-K03, K01: "Hari ke-2 dari 4 · Panitia"). */

const event = { startDate: "2027-01-04", endDate: "2027-01-07" };
const at = (text: string) => new Date(`${text}+07:00`);

describe("homeGreeting with a role", () => {
  it("panitia read their role after the day (and after Berangkat/Pulang)", () => {
    expect(homeGreeting(at("2027-01-05T07:40:00"), "Dimas", event, "panitia").day).toBe("Hari ke-2 dari 4 · Panitia");
    expect(homeGreeting(at("2027-01-04T05:05:00"), "Dimas", event, "panitia").day).toBe("Hari ke-1 dari 4 · Berangkat · Panitia");
    expect(homeGreeting(at("2027-01-07T09:00:00"), "Dimas", event, "panitia").day).toBe("Hari ke-4 dari 4 · Pulang · Panitia");
  });

  it("BOD, admin and peserta: no marker", () => {
    for (const role of ["bod", "admin", "peserta", undefined] as const) {
      expect(homeGreeting(at("2027-01-05T07:40:00"), "Rani", event, role).day).toBe("Hari ke-2 dari 4");
    }
  });

  it("after the event there is no day line, for panitia too", () => {
    expect(homeGreeting(at("2027-01-12T07:40:00"), "Dimas", event, "panitia")).toEqual({ kicker: "Selamat pagi · Sel, 12 Jan", name: "Dimas" });
  });
});

/* H-minus (FigCraft 7672): before the first day the day line counts down, with the venue. */
describe("homeGreeting before the first day", () => {
  const withVenue = { ...event, venue: "Kota Contoh" };

  it("counts the days to the first day and names the venue, for everyone (no role marker)", () => {
    expect(homeGreeting(at("2026-12-14T08:20:00"), "Rani", withVenue)).toEqual({ kicker: "Selamat pagi", name: "Rani", day: "21 hari lagi · Kota Contoh" });
    expect(homeGreeting(at("2026-12-14T08:20:00"), "Dimas", withVenue, "panitia").day).toBe("21 hari lagi · Kota Contoh");
    expect(homeGreeting(at("2026-12-14T08:20:00"), "Rani", withVenue, undefined, "en")).toEqual({ kicker: "Good morning", name: "Rani", day: "21 days to go · Kota Contoh" });
  });

  it("says Besok the day before, and Kota Batu when no venue is given", () => {
    expect(homeGreeting(at("2027-01-03T19:00:00"), "Rani", event).day).toBe("Besok · Kota Batu");
    expect(homeGreeting(at("2027-01-03T19:00:00"), "Rani", { ...event, venue: "" }, undefined, "en").day).toBe("Tomorrow · Kota Batu");
  });

  it("counts on the WIB calendar: 23.59 is still the day before, 00.00 is day 1", () => {
    expect(daysUntilEvent(at("2027-01-03T23:59:00"), event)).toBe(1);
    expect(daysUntilEvent(at("2027-01-04T00:00:00"), event)).toBeNull();
    // 17.30 UTC on 3 Jan is already 00.30 WIB on 4 Jan.
    expect(daysUntilEvent(new Date("2027-01-03T17:30:00Z"), event)).toBeNull();
    expect(homeGreeting(at("2027-01-04T00:00:00"), "Rani", event).day).toBe("Hari ke-1 dari 4 · Berangkat");
  });

  it("words the count in both languages", () => {
    expect(daysToGo(2)).toBe("2 hari lagi");
    expect(daysToGo(1)).toBe("Besok");
    expect(daysToGo(2, "en")).toBe("2 days to go");
    expect(daysToGo(1, "en")).toBe("Tomorrow");
  });
});
