import { describe, expect, it } from "vitest";
import { departmentOf, invitationCalendar, pickInvitation, rankSessions, rsvpSchema, timeSpan, dateLong, type InviteSession } from "./invitation";

const at = (day: number, hour: number, minute = 0) => new Date(Date.UTC(2026, 11, day, hour - 7, minute)).toISOString();
const make = (id: string, title: string, day: number, from: [number, number], to: [number, number]): InviteSession =>
  ({ id, title, startsAt: at(day, ...from), endsAt: at(day, ...to), place: "Vasuki" });
const sessions = [
  make("a", "Sales & Marketing × BOD", 14, [9, 0], [11, 0]),
  make("b", "Corporate × BOD", 14, [11, 30], [13, 30]),
  make("c", "Strategic Sourcing × BOD", 14, [14, 0], [16, 0]),
  make("d", "Accounting × BOD", 17, [9, 0], [11, 0]),
];

describe("undangan ITAMxBOD", () => {
  it("takes the department from the session title", () => {
    expect(departmentOf("Sales & Marketing × BOD")).toBe("Sales & Marketing");
    expect(departmentOf("Corporate x BOD")).toBe("Corporate");
    expect(departmentOf("Rapat biasa")).toBe("Rapat biasa");
  });

  it("writes the date and the time span in WIB, as the mockup does", () => {
    expect(dateLong(at(14, 9))).toBe("Senin, 14 Desember 2026");
    expect(timeSpan(at(14, 9), at(14, 11))).toBe("09.00 – 11.00 WIB");
    expect(timeSpan(at(14, 11, 30), at(14, 13, 30))).toBe("11.30 – 13.30 WIB");
  });

  it("ranks the day among the invitation days and the session within its day", () => {
    const rank = rankSessions(sessions);
    expect(rank.get("a")).toEqual({ day: 1, session: 1 });
    expect(rank.get("c")).toEqual({ day: 1, session: 3 });
    expect(rank.get("d")).toEqual({ day: 2, session: 1 });
  });

  it("shows the person's earliest session that has not ended, and none once they are over", () => {
    const mine = new Set(["a", "d"]);
    expect(pickInvitation(sessions, mine, new Date(at(14, 8)))?.id).toBe("a");
    expect(pickInvitation(sessions, mine, new Date(at(14, 10)))?.id).toBe("a");
    expect(pickInvitation(sessions, mine, new Date(at(14, 12)))?.id).toBe("d");
    expect(pickInvitation(sessions, mine, new Date(at(18, 8)))).toBeNull();
    expect(pickInvitation(sessions, new Set(), new Date(at(14, 8)))).toBeNull();
  });

  it("accepts only hadir or izin for a session id", () => {
    const id = "6f1a3b2c-1d4e-4f5a-8b6c-7d8e9f0a1b2c";
    expect(rsvpSchema.safeParse({ sessionId: id, status: "hadir" }).success).toBe(true);
    expect(rsvpSchema.safeParse({ sessionId: id, status: "izin" }).success).toBe(true);
    expect(rsvpSchema.safeParse({ sessionId: id, status: "mungkin" }).success).toBe(false);
    expect(rsvpSchema.safeParse({ sessionId: "bukan-uuid", status: "hadir" }).success).toBe(false);
    expect(rsvpSchema.safeParse({ sessionId: id, status: "hadir", extra: 1 }).success).toBe(false);
  });

  it("builds a calendar file with a stable id, the place and the right UTC times", () => {
    const file = invitationCalendar(sessions[0], Date.UTC(2026, 11, 14));
    expect(file.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(file).toContain("UID:invite-a@journey.werkudara.group");
    expect(file).toContain("DTSTART:20261214T020000Z");
    expect(file).toContain("DTEND:20261214T040000Z");
    expect(file).toContain("SUMMARY:ITAMxBOD 2026 · Sales & Marketing");
    expect(file).toContain("LOCATION:Vasuki");
    expect(file).toContain("TRIGGER:-PT30M");
    expect(file.endsWith("END:VCALENDAR\r\n")).toBe(true);
  });
});
