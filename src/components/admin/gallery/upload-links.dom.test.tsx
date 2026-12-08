import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createSeedEvent } from "@/lib/seed-event";
import type { UploadLink } from "@/lib/gallery-links";
import { UploadLinks } from "./UploadLinks";

const event = createSeedEvent();
const link = (over: Partial<UploadLink> = {}): UploadLink => ({ id: "7a1d0000-0000-4000-8000-000000000001", label: "Fotografer Budi", token: "a".repeat(43), active: true, starts_at: null, expires_at: null, max_photos: 300, auto_publish: false, to_tv: false, last_used_at: null, created_at: "2026-12-07T03:00:00.000Z", photos: 42, ...over });
const reply = (data: unknown) => new Response(JSON.stringify({ ok: true, data, message: "OK" }), { status: 200, headers: { "Content-Type": "application/json" } });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

it("lists links with their state, count and rules", () => {
  render(<UploadLinks event={event} initial={[link(), link({ id: "x2", label: "Panitia", active: false, max_photos: null, photos: 3, auto_publish: true })]} migrated guestsSee />);
  expect(screen.getByText("Fotografer Budi")).toBeTruthy();
  expect(screen.getByText("Aktif")).toBeTruthy();
  expect(screen.getByText(/dari 300/)).toBeTruthy();
  expect(screen.getByText("Menunggu tinjauan")).toBeTruthy();
  expect(screen.getByText("Nonaktif")).toBeTruthy();
  expect(screen.getByText("Langsung tampil")).toBeTruthy();
});

it("makes a link from a name and shows it at the top", async () => {
  const calls: { body?: string }[] = [];
  vi.stubGlobal("fetch", vi.fn(async (_url: string, init?: RequestInit) => { calls.push({ body: init?.body as string }); return reply(link({ label: "Baru", photos: 0 })); }));
  render(<UploadLinks event={event} initial={[]} migrated guestsSee />);
  fireEvent.click(screen.getByRole("button", { name: /Tautan baru/ }));
  fireEvent.change(screen.getByLabelText(/Untuk siapa atau apa/), { target: { value: "Baru" } });
  fireEvent.click(screen.getByRole("button", { name: /^Buat tautan/ }));
  await waitFor(() => expect(screen.getByRole("list", { name: "Tautan unggah" })).toBeTruthy());
  expect(JSON.parse(calls[0].body!)).toMatchObject({ label: "Baru", auto_publish: false, max_photos: null });
});

it("tells the admin when the migration is missing", () => {
  render(<UploadLinks event={event} initial={[]} migrated={false} guestsSee />);
  expect(screen.getByText(/menunggu migrasi/)).toBeTruthy();
});

it("switches the event's photos off the TV and shares the gallery to guests", async () => {
  const bodies: string[] = [];
  vi.stubGlobal("fetch", vi.fn(async (_url: string, init?: RequestInit) => { bodies.push(init?.body as string); return reply({}); }));
  render(<UploadLinks event={event} initial={[]} migrated guestsSee={false} tvOn />);
  const tv = screen.getByRole("switch", { name: /layar TV/ }) as HTMLInputElement;
  const share = screen.getByRole("switch", { name: /Bagikan galeri/ }) as HTMLInputElement;
  expect(tv.checked).toBe(true);
  expect(share.checked).toBe(false);
  fireEvent.click(tv);
  await waitFor(() => expect(tv.checked).toBe(false));
  fireEvent.click(share);
  await waitFor(() => expect(share.checked).toBe(true));
  expect(bodies.map(body => JSON.parse(body))).toEqual([{ tv_enabled: false }, { guests_see_gallery: true }]);
});
