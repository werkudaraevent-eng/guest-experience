import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createSeedEvent } from "@/lib/seed-event";
import type { EventInvitation } from "@/lib/server/invitations";
import { InlineGuests } from "@/components/admin/invitations/InlineGuests";

const published = { ...createSeedEvent(), invitation_mode: "personal" as const, status: "published" as const };
const now = "2026-12-07T03:00:00.000Z";
const guest = (over: Partial<EventInvitation> = {}): EventInvitation => ({
  id: "7a1d0000-0000-4000-8000-000000000001", event_id: published.id, name: "Pak Budi", token: "1".repeat(64), active: true, created_at: now, updated_at: now,
  phone: "6281234567890", party_size_max: 1, last_sent_at: null, send_count: 0, first_opened_at: null, last_opened_at: null, open_count: 0, short_token: null, rsvp: null, ...over,
});
const reply = (data: unknown) => new Response(JSON.stringify({ ok: true, data, message: "OK" }), { status: 200, headers: { "Content-Type": "application/json" } });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

it("lists guests with one send and one copy button each, and a plain status", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => reply({ invitations: [guest(), guest({ id: "x2", name: "Bu Sari", rsvp: {} as never })], migrated: true })));
  render(<InlineGuests event={published} origin="https://example.test" />);
  expect(await screen.findByText(/Belum dikirim/)).toBeTruthy();
  expect(screen.getByText(/Sudah menjawab/)).toBeTruthy();
  expect(screen.getAllByRole("link", { name: /Kirim WhatsApp/ })).toHaveLength(2);
  expect(screen.getAllByRole("button", { name: /Salin tautan/ })).toHaveLength(2);
  expect(screen.queryByText(/belum terbit/)).toBeNull();
});

it("warns that links do not open until the event is published", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => reply({ invitations: [], migrated: true })));
  render(<InlineGuests event={{ ...published, status: "draft" }} origin="https://example.test" />);
  expect((await screen.findByText(/belum terbit/))).toBeTruthy();
});

it("adds a guest from a name and a number, then reloads the list", async () => {
  const calls: { url: string; method?: string; body?: string }[] = [];
  let listed = [] as EventInvitation[];
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    calls.push({ url, method: init?.method, body: init?.body as string });
    if (init?.method === "POST") { listed = [guest()]; return reply([guest()]); }
    return reply({ invitations: listed, migrated: true });
  }));
  render(<InlineGuests event={published} origin="https://example.test" />);
  await screen.findByText(/Belum ada tamu/);
  fireEvent.change(screen.getByLabelText("Nama tamu"), { target: { value: "Pak Budi" } });
  fireEvent.change(screen.getByLabelText("Nomor WhatsApp"), { target: { value: "0812 3456 7890" } });
  fireEvent.click(screen.getByRole("button", { name: /Tambah/ }));
  await waitFor(() => expect(screen.getByRole("list", { name: "Tamu yang diundang" })).toBeTruthy());
  expect(JSON.parse(calls.find(call => call.method === "POST")!.body!).rows[0]).toMatchObject({ name: "Pak Budi", phone: "6281234567890" });
});

it("refuses a number that is not a mobile number", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => reply({ invitations: [], migrated: true })));
  render(<InlineGuests event={published} origin="https://example.test" />);
  await screen.findByText(/Belum ada tamu/);
  fireEvent.change(screen.getByLabelText("Nama tamu"), { target: { value: "Pak Budi" } });
  fireEvent.change(screen.getByLabelText("Nomor WhatsApp"), { target: { value: "123" } });
  expect(screen.getByRole("alert").textContent).toContain("Nomor belum benar");
  expect((screen.getByRole("button", { name: /Tambah/ }) as HTMLButtonElement).disabled).toBe(true);
});

it("says so when the list cannot be loaded", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ ok: false, message: "Tidak diizinkan." }), { status: 403, headers: { "Content-Type": "application/json" } })));
  render(<InlineGuests event={published} origin="https://example.test" />);
  expect((await screen.findByRole("alert")).textContent).toContain("Tidak diizinkan");
});
