import { afterEach, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { createSeedEvent } from "@/lib/seed-event";
import { InlineGuests } from "@/components/admin/invitations/InlineGuests";

const event = { ...createSeedEvent(), invitation_mode: "personal" as const };
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

it("loads the guest list in place, with the add button, without leaving the editor", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ ok: true, data: { invitations: [], migrated: true }, message: "OK" }), { status: 200, headers: { "Content-Type": "application/json" } })));
  render(<InlineGuests event={event} origin="https://example.test" />);
  expect(screen.getByRole("status").textContent).toContain("Memuat");
  expect((await screen.findAllByRole("button", { name: /Tambah tamu/ })).length).toBeGreaterThan(0);
});

it("says so when the list cannot be loaded", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ ok: false, message: "Tidak diizinkan." }), { status: 403, headers: { "Content-Type": "application/json" } })));
  render(<InlineGuests event={event} origin="https://example.test" />);
  expect((await screen.findByRole("alert")).textContent).toContain("Tidak diizinkan");
});
