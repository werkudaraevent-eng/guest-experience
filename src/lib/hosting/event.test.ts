import { describe, expect, it } from "vitest";
import { eventOfInvitation, hostingEventSlug, partyMaxOf, rsvpOfInvitation } from "./event";
import type { Invitation } from "./invitation";

const invitation: Invitation = { token: "a".repeat(32), guestId: "g1", guest: "Bapak Andi Contoh", mode: "orang", title: "Kunjungan PT Maju Bersama", date: "2026-12-10", time: "10:00", endTime: "11:30", place: "Limasan", host: "Dita Contoh", company: "PT Maju", minisite: "lengkap", answer: null };

describe("a visit as the page of an event", () => {
  it("is a personal Kunjungan Kantor of its own day, with nothing left of the sample event", () => {
    const event = eventOfInvitation(invitation);
    expect(event).toMatchObject({ event_kind: "kunjungan", invitation_mode: "personal", slug: hostingEventSlug, title: "Kunjungan PT Maju Bersama", venue_name: "Limasan", timezone: "Asia/Jakarta", rsvp_enabled: true, rsvp_closes_at: null, theme: { key: "tamu", corners: "soft" }, subtitle: "Dita Contoh dan tim Werkudara menantikan kedatangan Anda." });
    expect(event.hero.url).toContain("exterior");
    expect(event.starts_at).toBe("2026-12-10T10:00:00+07:00");
    expect(event.ends_at).toBe("2026-12-10T11:30:00+07:00");
    const text = JSON.stringify(event);
    for (const leftover of ["Nyepi", "Rapat Panitia", "Om Swastyastu", "Grand Design"]) expect(text).not.toContain(leftover);
    // The visit is one line of the schedule (for the calendar file); the page itself is one screen with the confirmation.
    expect(event.agenda).toHaveLength(1);
    expect(event.agenda[0]).toMatchObject({ title: "Bersama Dita Contoh", description: "Limasan" });
    expect(event.sections.filter(section => section.enabled).map(section => section.key).sort()).toEqual(["rsvp"]);
  });
  it("has no end when none was given, and never carries the guest's name or the other guests", () => {
    const event = eventOfInvitation({ ...invitation, endTime: "" });
    expect(event.ends_at).toBeNull();
    expect(event.agenda[0].ends_at).toBe(event.starts_at);
    expect(JSON.stringify(event)).not.toContain("Andi");
  });
  it("answers to the guest's own id, so two guests never share an event", () => {
    expect(eventOfInvitation(invitation).id).not.toBe(eventOfInvitation({ ...invitation, guestId: "g2" }).id);
  });
});

describe("a guest's answer as the page's record", () => {
  it("is nothing before they answered", () => {
    expect(rsvpOfInvitation(invitation)).toBeNull();
  });
  it("carries who comes, with how many, and what they cannot eat", () => {
    const record = rsvpOfInvitation({ ...invitation, answer: { attendance: "yes", organization: "", partySize: 2, companions: ["Ibu Sari"], dietary: ["vegetarian", "allergy"], allergy: "udang", other: "", access: ["wheelchair"], accessOther: "", at: "2026-12-08T03:00:00Z" } })!;
    expect(record).toMatchObject({ name: "Bapak Andi Contoh", organization: "PT Maju", attendance: "yes", party_size: 2, companion_names: ["Ibu Sari"], dietary: ["vegetarian", "allergy"], has_allergy: true, allergy_details: "udang", access: ["wheelchair"] });
  });
  it("lets one person come alone and a company bring its people, at most ten", () => {
    expect(partyMaxOf(invitation)).toBe(1);
    expect(partyMaxOf({ ...invitation, mode: "perusahaan", people: 6 })).toBe(6);
    expect(partyMaxOf({ ...invitation, mode: "perusahaan", people: 40 })).toBe(10);
    expect(partyMaxOf({ ...invitation, mode: "perusahaan" })).toBe(1);
  });
});
