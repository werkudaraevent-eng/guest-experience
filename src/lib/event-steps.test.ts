import { describe, expect, it } from "vitest";
import { emptyBrief } from "@/lib/hosting-brief";
import { visitMissing, visitSummary, type VisitInput } from "./event-steps";

const base = (over: Partial<VisitInput> = {}): VisitInput => ({
  event: { title: "Kunjungan Vortex", starts_at: "2026-12-17T03:00:00.000Z", venue_name: "Kantor Werkudara", address: "", status: "published" },
  brief: { ...emptyBrief(), host_name: "Rina", guests: [{ name: "Budi Hartono", preferred: "Pak Budi", position: "", phone: "" }] },
  invitations: [], photos: 0, ...over,
});
const fmt = () => "Kamis, 17 Des";

describe("visitSummary", () => {
  it("starts at the first thing missing and locks the days around the visit", () => {
    const s = visitSummary(base({ brief: { ...emptyBrief() } }), fmt);
    expect(s.steps.map(step => step.state)).toEqual(["now", "todo", "todo", "todo", "locked", "locked"]);
    expect(s.done).toBe(0);
  });
  it("is ready to send when name, place, PIC, one guest and publishing are there; hospitality can follow", () => {
    const s = visitSummary(base(), fmt);
    expect(s.missing).toEqual([]);
    expect(s.steps.map(step => step.state)).toEqual(["done", "done", "now", "todo", "locked", "locked"]);
    expect(s.steps[1].summary).toBe("Pak Budi");
  });
  it("opens the visit days once an invitation has been sent", () => {
    const s = visitSummary(base({ invitations: [{ last_sent_at: "2026-12-10T00:00:00Z" }, { last_sent_at: null }], photos: 3 }), fmt);
    expect(s.sent).toBe(true);
    expect(s.steps[3].summary).toBe("1 dari 2 tautan pribadi sudah dikirim");
    expect(s.steps[4].state).toBe("todo");
    expect(s.steps[4].note).toBe("3 foto");
  });
  it("names what is missing, and an unpublished event is one of them", () => {
    const input = base({ event: { ...base().event, status: "draft", venue_name: "" } });
    expect(visitMissing(input)).toEqual(["Tempat", "Acara diterbitkan"]);
  });
});
