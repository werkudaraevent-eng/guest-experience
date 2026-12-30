import { describe, expect, it } from "vitest";
import { bookingProblems } from "@/lib/pra-wam/appraisal";
import { endOf, nextStart, officeBookingSchema, officeDates, officeLastDate, officePeriod, startKept } from "./rules";

// Selasa 10 Nov 2026, 09.00 WIB.
const now = new Date("2026-11-10T02:00:00Z");
const room = "0b0e7c3e-4a0e-4b8e-9a51-3c1f2d6f7a10";
const base = { roomId: room, date: "2026-11-11", start: "10:00", end: "11:00", title: "Rapat", participants: [] };

describe("officeDates", () => {
  it("lists weekdays from today for 30 days", () => {
    const dates = officeDates("2026-11-10");
    expect(dates[0]).toBe("2026-11-10");
    expect(dates).not.toContain("2026-11-14");
    expect(dates.at(-1)).toBe("2026-12-10");
    expect(officeLastDate("2026-11-10")).toBe("2026-12-10");
  });
});

describe("office period", () => {
  it("allows a day after WAM's period and refuses one too far ahead", () => {
    const later = new Date("2027-01-04T02:00:00Z");
    expect(bookingProblems({ ...base, date: "2027-01-05" }, later, officePeriod(later))).toEqual({});
    expect(bookingProblems({ ...base, date: "2027-01-05" }, later).date).toMatch(/periode/);
    expect(bookingProblems({ ...base, date: "2026-12-11" }, now, officePeriod(now)).date).toMatch(/30 hari/);
  });
  it("keeps the room rules", () => {
    expect(bookingProblems({ ...base, date: "2026-11-14" }, now, officePeriod(now)).date).toMatch(/Senin–Jumat/);
    expect(bookingProblems({ ...base, end: "15:00" }, now, officePeriod(now)).end).toMatch(/4 jam/);
  });
});

describe("officeBookingSchema", () => {
  it("defaults to internal", () => {
    expect(officeBookingSchema.parse(base)).toMatchObject({ audience: "internal", externalNote: "" });
  });
  it("asks who the guest is for eksternal", () => {
    expect(officeBookingSchema.safeParse({ ...base, audience: "eksternal" }).success).toBe(false);
    expect(officeBookingSchema.safeParse({ ...base, audience: "eksternal", externalNote: "PT Contoh" }).success).toBe(true);
  });
  it("refuses a booking outside the office", () => {
    expect(officeBookingSchema.safeParse({ ...base, roomId: "luar", place: "Kafe" }).success).toBe(false);
  });
});

describe("the hours", () => {
  it("finds the next half hour", () => {
    expect(nextStart("2026-11-10", now)).toBe("09:30");
    expect(nextStart("2026-11-11", now)).toBe("07:00");
    expect(nextStart("2026-11-09", now)).toBeNull();
    expect(endOf("10:00", 90)).toBe("11:30");
  });
});

// 30 Des 2026: changing a booking that is already running used to move its start to the next half hour.
describe("startKept", () => {
  const running = { startsAt: "2026-11-10T01:30:00+00:00" };
  it("keeps the start of a running booking", () => expect(startKept(running, { date: "2026-11-10", start: "08:30" }, now)).toBe(true));
  it("does not cover another start already gone", () => expect(startKept(running, { date: "2026-11-10", start: "08:00" }, now)).toBe(false));
  it("does not cover a booking still ahead", () => expect(startKept({ startsAt: "2026-11-10T03:00:00Z" }, { date: "2026-11-10", start: "10:00" }, now)).toBe(false));
});
