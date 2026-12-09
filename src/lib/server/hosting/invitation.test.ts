import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const { present } = await import("./invitation");

const row = { id: "g1", visit_id: "v1", name: "Andi", people: null, state: "terkirim", food: null, rsvp: "" as const, rsvp_at: null, reply: null,
  hosting_visits: { title: "Kunjungan A", visit_date: "2026-12-10", start_time: "10:00", end_time: "", place: "Limasan", pic: "Dita", company: "PT A", mode: "orang" as const, minisite: "lengkap" as const, status: "aktif" } };
const TOKEN = "b".repeat(32);

describe("a guest's invitation from their row", () => {
  it("is the visit's public face and nothing of anyone else", () => {
    const made = present(TOKEN, row);
    expect(made).toMatchObject({ token: TOKEN, guest: "Andi", title: "Kunjungan A", place: "Limasan", host: "Dita", answer: null });
    expect(Object.keys(made).sort()).toEqual(["answer", "company", "date", "endTime", "guest", "guestId", "host", "minisite", "mode", "place", "time", "title", "token"]);
  });
  it("shows the short address as the guest's key when they have one, and the token when they do not", () => {
    expect(present(TOKEN, { ...row, code: "andi1012-k7q2mx" }).token).toBe("andi1012-k7q2mx");
    expect(present(TOKEN, { ...row, code: null }).token).toBe(TOKEN);
  });
  it("reads a yes with its party and food, and a no as a no", () => {
    const yes = present(TOKEN, { ...row, rsvp: "ya", rsvp_at: "2026-12-08T03:00:00Z", food: { needs: ["vegetarian", "allergy"], allergy: "udang" }, reply: { partySize: 3, companions: ["A", "B"], access: ["wheelchair"] } });
    expect(yes.answer).toMatchObject({ attendance: "yes", partySize: 3, companions: ["A", "B"], dietary: ["vegetarian", "allergy"], allergy: "udang", access: ["wheelchair"] });
    expect(present(TOKEN, { ...row, rsvp: "tidak" }).answer).toMatchObject({ attendance: "no", partySize: 1, dietary: [] });
  });
});
