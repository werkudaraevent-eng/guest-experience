import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { EventExperience } from "@/components/guest/EventExperience";
import { guestPageProps } from "@/lib/hosting/event";
import type { Invitation } from "@/lib/hosting/invitation";

/* A guest's own page is the Welcome page of an event, made from the visit: same page, the visit's words. */
beforeEach(() => { window.sessionStorage.clear(); vi.spyOn(window, "scrollTo").mockImplementation(() => {}); });
afterEach(() => { cleanup(); window.location.hash = ""; vi.restoreAllMocks(); vi.unstubAllGlobals(); });
const invitation: Invitation = { token: "a".repeat(32), guestId: "g1", guest: "Ibu Sari", mode: "orang", title: "Kunjungan PT Maju Bersama", date: "2026-12-10", time: "10:00", endTime: "11:30", place: "Limasan", host: "Dita Contoh", company: "", minisite: "lengkap", answer: null };
const page = (value: Invitation) => <EventExperience {...guestPageProps(value)} phase="before" rsvpNeeds />;

it("greets the guest by name on one screen: facts, map link, calendar and confirm, with no tabs, tiles or leftover sample", () => {
  vi.stubGlobal("fetch", vi.fn(async () => new Response("{}")));
  render(page(invitation));
  expect(screen.getByText("Selamat datang, Ibu Sari")).toBeTruthy();
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Kunjungan PT Maju Bersama");
  expect(document.querySelector("img[src*=exterior]")).toBeTruthy();
  expect(screen.getAllByText(/Kunjungan PT Maju Bersama/).length).toBeGreaterThan(0);
  expect(screen.queryByText(/Nyepi/)).toBeNull();
  expect(screen.queryByRole("navigation", { name: "Navigasi kunjungan" })).toBeNull();
  expect(screen.queryByText("Jelajahi")).toBeNull();
  expect(screen.getByRole("link", { name: "Ke Your Visit" }).getAttribute("href")).toBe("/your-visit");
  expect(screen.getByText(/Jl\. Bhinneka/)).toBeTruthy();
  expect(screen.getByText("Kami menantikan kedatangan Anda.")).toBeTruthy();
  expect(screen.getByText("Dita Contoh dan tim Werkudara")).toBeTruthy();
  expect(screen.getByText("10")).toBeTruthy(); // the day, set large on the pass
  expect(screen.getByRole("button", { name: "Simpan ke kalender" })).toBeTruthy();
  expect(screen.getByRole("link", { name: /Konfirmasi/ })).toBeTruthy();
});

it("opens the guest's own calendar file, not a stored event's", () => {
  vi.stubGlobal("fetch", vi.fn(async () => new Response("{}")));
  render(page(invitation));
  fireEvent.click(screen.getByRole("button", { name: /kalender/i }));
  const download = screen.getAllByRole("link").find(link => link.hasAttribute("download"));
  expect(download?.getAttribute("href")).toBe(`/api/events/hosting/i/${"a".repeat(32)}/kalender.ics?ingat=30`);
});

it("keeps the calendar file and the map one tap away after the guest has answered", () => {
  vi.stubGlobal("fetch", vi.fn(async () => new Response("{}")));
  window.location.hash = "#konfirmasi";
  render(page({ ...invitation, answer: { attendance: "yes", organization: "", partySize: 1, companions: [], dietary: [], allergy: "", other: "", access: [], accessOther: "", at: "2026-12-08T03:00:00Z" } }));
  expect(screen.getByRole("link", { name: /Ke Your Visit/ }).getAttribute("href")).toBe("/your-visit");
  fireEvent.click(screen.getByRole("button", { name: /kalender/i }));
  expect(screen.getAllByRole("link").find(link => link.hasAttribute("download"))?.getAttribute("href")).toContain("/api/events/hosting/i/");
});

it("asks a known guest only who comes and what they need: no organisation, no phone", () => {
  vi.stubGlobal("fetch", vi.fn(async () => new Response("{}")));
  window.location.hash = "#konfirmasi";
  render(page({ ...invitation, company: "PT Maju Bersama" }));
  expect(screen.getByText("Ibu Sari")).toBeTruthy();
  expect(screen.getByText("PT Maju Bersama")).toBeTruthy();
  expect(screen.queryByLabelText(/Nomor|telepon|WhatsApp/i)).toBeNull();
});

it("tells Hosting once that the page was shown, at Hosting's own address", async () => {
  const fetchMock = vi.fn(async () => new Response("{}"));
  vi.stubGlobal("fetch", fetchMock);
  render(page(invitation));
  await vi.waitFor(() => expect(fetchMock).toHaveBeenCalled());
  expect(fetchMock.mock.calls[0]).toEqual([`/api/events/hosting/i/${"a".repeat(32)}/opened`, expect.objectContaining({ method: "POST" })]);
});
