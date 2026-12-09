import { describe, expect, it } from "vitest";
import { canSee, forViewer, redact, todayWib, toVisit, wib, type GuestRow, type VisitRow } from "./map";

const row: VisitRow = { id: "v1", owner_id: "e1", owner_name: "Dita Contoh", title: "Kunjungan A", visit_date: "2026-12-10", start_time: "10:00", end_time: "", place: "Kantor Werkudara", pic: "Dita Contoh",
  mode: "orang", minisite: "lengkap", purpose: "Rahasia", meal: "siang", meal_note: "vegetarian", companions: "Tim", first_visit: "ya", company: "PT A", details: { agenda: "Rencana" }, tv: {}, ga_sent: false, status: "aktif" };
const guests: GuestRow[] = [
  { id: "g2", visit_id: "v1", sort_order: 1, name: "Sari", phone: "0812 0000 0002", contact: "", people: null, position: "", state: "belum", food: null, token: "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb", rsvp: "", reply: null },
  { id: "g1", visit_id: "v1", sort_order: 0, name: "Andi", phone: "0812 0000 0001", contact: "", people: null, position: "Direktur", state: "dibuka", food: { needs: ["vegetarian"] }, token: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa", rsvp: "ya", reply: { partySize: 3 } },
];
const visit = () => toVisit(row, guests, [{ visit_id: "v1", at: "2026-12-04T02:20:00Z", text: "Kunjungan dibuat" }]);

describe("a visit from its rows", () => {
  it("orders the guests, fills the detail, and writes history in WIB", () => {
    const made = visit();
    expect(made.guests.map(guest => guest.name)).toEqual(["Andi", "Sari"]);
    expect(made.guests[0].food).toEqual({ needs: ["vegetarian"] });
    expect(made.details.agenda).toBe("Rencana");
    expect(made.details.venue).toBe("");
    expect(made.log[0]).toEqual({ at: "2026-12-04T09:20", text: "Kunjungan dibuat" });
    expect(made.tv).toBeUndefined();
  });
  it("knows today in WIB, even when UTC is still yesterday", () => {
    expect(todayWib(new Date("2026-12-08T18:30:00Z"))).toBe("2026-12-09");
    expect(wib("not a date")).toBe("");
  });
});

describe("who reads a visit", () => {
  it("shows the owner and HR/GA everything, and a stranger only when, where, who made it and how far", () => {
    expect(canSee({ id: "e1", manager: false }, "e1")).toBe(true);
    expect(canSee({ id: "e9", manager: true }, "e1")).toBe(true);
    expect(canSee({ id: "e9", manager: false }, "e1")).toBe(false);
    const stranger = forViewer({ id: "e9", manager: false }, "e1", visit());
    expect(stranger.title).toBe("Kunjungan A");
    expect(stranger.owner).toBe("Dita Contoh");
    expect(stranger.guests.map(guest => [guest.name, guest.phone, guest.state])).toEqual([["Tamu 1", "", "dibuka"], ["Tamu 2", "", "belum"]]);
    const text = JSON.stringify(stranger);
    for (const secret of ["Andi", "0812", "Rahasia", "vegetarian", "Rencana", "PT A", "Direktur", "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa", "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"]) expect(text).not.toContain(secret);
    expect(forViewer({ id: "e1", manager: false }, "e1", visit()).guests[0].phone).toBe("0812 0000 0001");
    // The owner gets each guest's own address and answer to send and read; a stranger gets neither.
    expect(forViewer({ id: "e1", manager: false }, "e1", visit()).guests[0]).toMatchObject({ token: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa", rsvp: "ya", party: 3 });
  });
  it("names companies as companies", () => {
    expect(redact({ ...visit(), mode: "perusahaan" }).guests[0].name).toBe("Perusahaan 1");
  });
});
