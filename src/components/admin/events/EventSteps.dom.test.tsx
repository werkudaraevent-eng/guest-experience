import { afterEach, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { emptyBrief } from "@/lib/hosting-brief";
import { visitSummary } from "@/lib/event-steps";
import { EventSteps, type StepsData } from "./EventSteps";

afterEach(cleanup);
const hrefs = { edit: "/e", brief: "/b", sheet: "/s", invitations: "/i", responses: "/r", gallery: "/g", feedback: "/f" };
const data = (sent: boolean): StepsData => {
  const summary = visitSummary({
    event: { title: "Kunjungan", starts_at: "2026-12-17T03:00:00Z", venue_name: "Kantor", address: "", status: "published" },
    brief: { ...emptyBrief(), host_name: "Rina", guests: [{ name: "Budi", preferred: "", position: "", phone: "" }] },
    invitations: sent ? [{ last_sent_at: "2026-12-10T00:00:00Z" }] : [{ last_sent_at: null }], photos: 0,
  }, () => "17 Des");
  return { summary, when: "17 Des", place: "Kantor", host: "Rina", guests: [{ name: "Budi", detail: "" }], meals: "", mealPlaces: "", purpose: "", invitations: 1, sent: sent ? 1 : 0, photos: 0, hrefs };
};

it("shows the next step open and the visit days locked until the invitations are sent", () => {
  render(<EventSteps data={data(false)} />);
  expect(screen.getByText("2 dari 4 langkah selesai. Siap dikirim ke tamu.")).toBeTruthy();
  expect(screen.getAllByText("Terbuka setelah undangan dikirim")).toHaveLength(2);
  expect(screen.getByRole("link", { name: /Isi untuk hospitality/ }).getAttribute("href")).toBe("/b");
  expect(screen.getByRole("link", { name: /Kirim tautan ke tamu/ }).getAttribute("href")).toBe("/i");
});

it("opens the visit days once sent", () => {
  render(<EventSteps data={data(true)} />);
  expect(screen.queryByText("Terbuka setelah undangan dikirim")).toBeNull();
  expect(screen.getByRole("link", { name: /Unggah foto kunjungan/ }).getAttribute("href")).toBe("/g");
});
