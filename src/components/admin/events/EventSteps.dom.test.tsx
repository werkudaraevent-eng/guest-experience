import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { emptyBrief } from "@/lib/hosting-brief";
import { visitSummary } from "@/lib/event-steps";
import { createSeedEvent } from "@/lib/seed-event";
import { EventSteps, type StepsData } from "./EventSteps";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh, push: vi.fn() }) }));

afterEach(() => { cleanup(); vi.unstubAllGlobals(); refresh.mockClear(); });
const hrefs = { sheet: "/s", invitations: "/i", responses: "/r", gallery: "/g", feedback: "/f" };
const data = (sent: boolean, filled = true): StepsData => {
  const event = { ...createSeedEvent(), event_kind: "kunjungan" as const, title: "Kunjungan", starts_at: "2026-12-17T03:00:00Z", venue_name: filled ? "Kantor" : "", address: "", status: "published" as const };
  const brief = { ...emptyBrief(), host_name: filled ? "Rina" : "", guests: [{ name: filled ? "Budi" : "", preferred: "", position: "", phone: "" }] };
  const summary = visitSummary({ event, brief, invitations: sent ? [{ last_sent_at: "2026-12-10T00:00:00Z" }] : [{ last_sent_at: null }], photos: 0 }, () => "17 Des");
  return { summary, event, brief: { brief, version: 3, migrated: true }, places: ["Vasuki"], invitations: 1, sent: sent ? 1 : 0, photos: 0, hrefs };
};
const ok = (body: unknown) => new Response(JSON.stringify({ ok: true, data: body, message: "Tersimpan." }), { status: 200 });

it("shows the next step open and the visit days locked until the invitations are sent", () => {
  render(<EventSteps data={data(false)} />);
  expect(screen.getByText("2 dari 4 langkah selesai. Siap dikirim ke tamu.")).toBeTruthy();
  expect(screen.getAllByText("Terbuka setelah undangan dikirim")).toHaveLength(2);
  expect(screen.getByRole("link", { name: /Kirim tautan ke tamu/ }).getAttribute("href")).toBe("/i");
});

it("opens the visit days once sent", () => {
  render(<EventSteps data={data(true)} />);
  expect(screen.queryByText("Terbuka setelah undangan dikirim")).toBeNull();
  expect(screen.getByRole("link", { name: /Unggah foto kunjungan/ }).getAttribute("href")).toBe("/g");
});

it("fills the visit in its own card: the event is read, changed and saved, then the page refreshes", async () => {
  const calls: { url: string; method: string; body?: string }[] = [];
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    calls.push({ url, method: init?.method ?? "GET", body: init?.body as string | undefined });
    return ok(data(false).event);
  }));
  render(<EventSteps data={data(false, false)} />);
  fireEvent.change(screen.getByLabelText("Tempat"), { target: { value: "Kantor Werkudara" } });
  expect(screen.getAllByText("Ada isian yang belum disimpan.").length).toBeGreaterThan(0);
  fireEvent.click(screen.getAllByRole("button", { name: /Simpan saja/ })[0]);
  await waitFor(() => expect(refresh).toHaveBeenCalled());
  expect(calls.map(call => call.method)).toEqual(["GET", "PUT"]);
  expect(JSON.parse(calls[1].body!)).toMatchObject({ venue_name: "Kantor Werkudara", title: "Kunjungan" });
});

it("saves the brief with its version when a guest is filled in", async () => {
  const calls: { url: string; method: string; body?: string }[] = [];
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    calls.push({ url, method: init?.method ?? "GET", body: init?.body as string | undefined });
    return ok({ brief: { ...emptyBrief(), host_name: "Rina" }, version: 4, migrated: true });
  }));
  render(<EventSteps data={data(false, false)} />);
  fireEvent.change(screen.getByLabelText("Diundang oleh (PIC)"), { target: { value: "Rina" } });
  fireEvent.click(screen.getAllByRole("button", { name: /Simpan saja/ })[0]);
  await waitFor(() => expect(refresh).toHaveBeenCalled());
  const put = calls.find(call => call.url.endsWith("/beo/brief"))!;
  expect(put.method).toBe("PUT");
  expect(JSON.parse(put.body!)).toMatchObject({ version: 3, brief: { host_name: "Rina" } });
});
