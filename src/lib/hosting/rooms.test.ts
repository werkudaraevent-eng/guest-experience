import { describe, expect, it } from "vitest";
import { otherPlaces, sampleRooms, SAMPLE_ROOMS, tickedRooms, usageLine, usesIn, venueStatus, visitSlot } from "./rooms";

/* The room of a visit from the office floor plan, with its bookings at the visit's hours (10 Dec 2026). */
describe("the visit's hours", () => {
  it("run from its start to its end, in WIB", () => {
    expect(visitSlot({ date: "2026-12-10", time: "10:00", endTime: "11:30" })).toEqual({ startsAt: "2026-12-10T10:00:00+07:00", endsAt: "2026-12-10T11:30:00+07:00", estimated: false });
  });
  it("are two hours when no end is given, as the lobby TV takes it, or when the end is not after the start", () => {
    expect(visitSlot({ date: "2026-12-10", time: "10:00", endTime: "" })).toMatchObject({ endsAt: "2026-12-10T12:00:00+07:00", estimated: true });
    expect(visitSlot({ date: "2026-12-10", time: "10:00", endTime: "09:00" })).toMatchObject({ endsAt: "2026-12-10T12:00:00+07:00", estimated: true });
  });
  it("never run past the day", () => {
    expect(visitSlot({ date: "2026-12-10", time: "23:00", endTime: "" }).endsAt).toBe("2026-12-10T23:59:00+07:00");
  });
});

const entry = (roomId: string, from: string, to: string, title = "Rapat", name = "Budi") =>
  ({ roomId, title, startsAt: `2026-12-10T${from}:00+07:00`, endsAt: `2026-12-10T${to}:00+07:00`, bookedBy: { name } });

describe("the bookings during a visit", () => {
  const slot = visitSlot({ date: "2026-12-10", time: "10:00", endTime: "11:00" });
  it("are the ones that overlap its hours (Book's rule: touching ends do not), earliest first", () => {
    const uses = usesIn([entry("a", "10:30", "12:00", "Kedua"), entry("a", "09:00", "10:00", "Sebelum"), entry("b", "09:30", "10:15", "Pertama", "Sari"), entry("a", "11:00", "12:00", "Sesudah")], slot);
    expect(uses.map(use => use.title)).toEqual(["Pertama", "Kedua"]);
    expect(uses[0]).toEqual({ roomId: "b", title: "Pertama", by: "Sari", startsAt: "2026-12-10T09:30:00+07:00", endsAt: "2026-12-10T10:15:00+07:00" });
  });
  it("make a room busy with the first one's hours, or leave it free", () => {
    const uses = usesIn([entry("a", "10:30", "12:00"), entry("a", "10:00", "10:30", "Pagi")], slot);
    expect(venueStatus("a", uses)).toMatchObject({ tone: "busy", text: "Terpakai 10.00–10.30 dan 1 lainnya" });
    expect(venueStatus("b", uses)).toEqual({ tone: "free", text: "Kosong", uses: [] });
    expect(usageLine(uses[0])).toBe("10.00–10.30 · Pagi (Budi)");
  });
  it("name a booking without a title plainly", () => {
    expect(usesIn([entry("a", "10:00", "11:00", "  ")], slot)[0].title).toBe("Booking");
  });
});

describe("the rooms offered", () => {
  it("are the ticked ones in the plan's order; a room that is gone is left out", () => {
    expect(tickedRooms(SAMPLE_ROOMS, ["r-vasuki", "hilang", "r-limasan"]).map(room => room.name)).toEqual(["Limasan", "Vasuki"]);
  });
  it("and the places outside the plan, without the ones that are rooms already", () => {
    expect(otherPlaces(["Limasan", "Kafe seberang", " vasuki "], tickedRooms(SAMPLE_ROOMS, ["r-limasan", "r-vasuki"]))).toEqual(["Kafe seberang"]);
  });
  it("in the prototype, with Vasuki taken for the first hour of any visit", () => {
    const answer = sampleRooms(visitSlot({ date: "2026-12-10", time: "10:00", endTime: "" }));
    expect(venueStatus("r-vasuki", answer.uses).tone).toBe("busy");
    expect(venueStatus("r-limasan", answer.uses).tone).toBe("free");
    expect(sampleRooms().uses).toEqual([]);
  });
});
