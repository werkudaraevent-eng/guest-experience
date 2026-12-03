import { expect, it, vi } from "vitest";

/* "Pernah berkunjung": an earlier brief with the same WhatsApp number, only from events this admin may open. */
const rows = [
  { event_id: "hidden", brief: { guests: [{ name: "Rahasia", phone: "6281234567890" }] }, updated_at: "2026-11-20T00:00:00Z" },
  { event_id: "open", brief: { guests: [{ name: "Budi Hartono", preferred: "Pak Budi", position: "Direktur", phone: "6281234567890" }], relation: "client", food_likes: "Kerupuk udang" }, updated_at: "2026-11-01T00:00:00Z" },
];
const filters: unknown[] = [];
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock("./admin-session", () => ({ canOpenExistingEvent: async (id: string) => id === "open" }));
vi.mock("./events", () => ({ readAdminEvent: async (id: string) => ({ id, title: "Kunjungan PT Sinar", starts_at: "2026-11-02T03:00:00Z" }) }));
vi.mock("./responses", () => ({ listAllRsvps: async () => [] }));
vi.mock("./supabase/admin", () => ({
  createPrivilegedClient: () => ({
    from: () => {
      const builder = {
        select: () => builder,
        contains: (_: string, value: unknown) => { filters.push(value); return builder; },
        neq: (_: string, value: unknown) => { filters.push(value); return builder; },
        order: () => builder,
        limit: async () => ({ data: rows, error: null }),
      };
      return builder;
    },
  }),
}));

it("finds the latest earlier visit this admin may open, never the event itself or a malformed number", async () => {
  const { findPastVisits } = await import("./beo");
  const found = await findPastVisits("this-event", ["6281234567890", "12345"]);
  expect(found).toEqual([{
    phone: "6281234567890", event_id: "open", title: "Kunjungan PT Sinar", starts_at: "2026-11-02T03:00:00Z",
    guest: { name: "Budi Hartono", preferred: "Pak Budi", position: "Direktur" }, relation: "client", history: "", food_likes: "Kerupuk udang", interests: "", comfort: "",
  }]);
  expect(filters).toEqual([{ guests: [{ phone: "6281234567890" }] }, "this-event"]);
});
