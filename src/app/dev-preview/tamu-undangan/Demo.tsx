"use client";

import { useState } from "react";
import { createSeedEvent } from "@/lib/seed-event";
import type { EventInvitation } from "@/lib/server/invitations";
import { InlineGuests } from "@/components/admin/invitations/InlineGuests";

const now = "2026-12-07T03:00:00.000Z";
const event = createSeedEvent();
const make = (n: number, name: string, over: Partial<EventInvitation> = {}): EventInvitation => ({
  id: `7a1d0000-0000-4000-8000-00000000000${n}`, event_id: event.id, name, token: String(n).repeat(64), active: true, created_at: now, updated_at: now,
  phone: `62812345678${n}0`, party_size_max: 1, last_sent_at: null, send_count: 0, first_opened_at: null, last_opened_at: null, open_count: 0, short_token: null, rsvp: null, ...over,
});

/** Sample guests behind a stubbed fetch, so the real component renders without an admin session. */
export function Demo({ published }: { published: boolean }) {
  const [ready] = useState(() => {
    const list = [
      make(1, "Pak Budi Santoso"),
      make(2, "Bu Sari Wulandari", { last_sent_at: now, send_count: 1 }),
      make(3, "Dr. Anindya Prameswari Kusumawardhani", { last_sent_at: now, send_count: 1, first_opened_at: now, open_count: 2 }),
      make(4, "Mas Rizky", { last_sent_at: now, send_count: 1, first_opened_at: now, rsvp: {} as never }),
    ];
    if (typeof window === "undefined") return false;
    window.fetch = (async (_url: string, init?: RequestInit) => new Response(JSON.stringify({ ok: true, data: init?.method === "POST" ? list : { invitations: list, migrated: true }, message: "OK" }), { status: 200, headers: { "Content-Type": "application/json" } })) as typeof fetch;
    return true;
  });
  if (!ready) return null; // server render: nothing until the browser has the stub
  return (
    <main style={{ maxWidth: 560, margin: "24px auto", padding: "0 16px" }}>
      <h1 style={{ fontSize: 18, marginBottom: 12 }}>Cara mengundang (contoh)</h1>
      <InlineGuests event={{ ...event, invitation_mode: "personal", status: published ? "published" : "draft" }} origin="https://journey.example" />
    </main>
  );
}
