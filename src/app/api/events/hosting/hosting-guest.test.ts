import { beforeEach, expect, it, vi } from "vitest";

/* A Hosting guest's answers: by token alone, from this site, and only what the page's own rules allow. */
const calls = vi.hoisted(() => [] as unknown[][]);
vi.mock("server-only", () => ({}));
vi.mock("@/lib/server/hosting/invitation", () => ({
  saveRsvp: async (...args: unknown[]) => { calls.push(["rsvp", ...args]); return { id: "g1" }; },
  markOpened: async (...args: unknown[]) => { calls.push(["opened", ...args]); },
  readInvitation: async (token: string) => {
    if (token !== "a".repeat(32)) throw new Error("none");
    return { token, guestId: "g1", guest: "Andi Contoh", mode: "orang", title: "Kunjungan PT Maju", date: "2026-12-10", time: "10:00", endTime: "11:30", place: "Limasan", host: "Dita", company: "PT Maju", minisite: "lengkap", answer: null };
  },
}));
vi.mock("@/lib/server/config", async importOriginal => ({ ...(await importOriginal<typeof import("@/lib/server/config")>()), isSupabaseConfigured: () => true }));
vi.mock("@/lib/server/http", async importOriginal => ({ ...(await importOriginal<typeof import("@/lib/server/http")>()), enforceRateLimit: async () => {} }));

const SITE = "https://journey.test";
const TOKEN = "a".repeat(32);
const send = (path: string, body?: unknown, origin = SITE) => new Request(`${SITE}${path}`, { method: "POST", headers: { origin, "content-type": "application/json" }, body: JSON.stringify(body ?? {}) });
const answer = { name: "Andi Contoh", organization: "PT Maju", attendance: "yes", phone: "", email: "", consent: true, website: "", idempotency_key: "11111111-1111-4111-8111-111111111111", dietary: ["allergy"], allergy_details: "udang", party_size: 2, companion_names: ["Ibu Sari"] };
beforeEach(() => { calls.length = 0; });

it("saves an answer for a real token from this site, as the page's own rules shaped it", async () => {
  const { POST } = await import("./i/[token]/rsvp/route");
  const call = (token: string, body: unknown, origin?: string) => POST(send(`/api/events/hosting/i/${token}/rsvp`, body, origin), { params: Promise.resolve({ token }) });
  expect((await call(TOKEN, answer, "https://evil.test")).status).toBe(403);
  expect((await call("kunjungan-a", answer)).status).toBe(422);
  expect((await call(TOKEN, { ...answer, dietary: ["allergy"], allergy_details: "" })).status).toBe(422); // an allergy says what
  expect((await call(TOKEN, { ...answer, consent: false })).status).toBe(422);
  expect(calls).toEqual([]);
  expect((await call(TOKEN, answer)).status).toBe(200);
  expect(calls[0].slice(0, 2)).toEqual(["rsvp", TOKEN]);
  expect(calls[0][2]).toMatchObject({ attendance: "yes", dietary: ["allergy"], allergy_details: "udang", party_size: 2 });
});

it("marks a page opened, and answers the same for a token that is not one", async () => {
  const { POST } = await import("./i/[token]/opened/route");
  const call = (token: string, origin?: string) => POST(send(`/api/events/hosting/i/${token}/opened`, {}, origin), { params: Promise.resolve({ token }) });
  expect((await call(TOKEN, "https://evil.test")).status).toBe(403);
  expect((await call(TOKEN)).status).toBe(200);
  expect(calls).toEqual([["opened", TOKEN]]);
  expect((await call("nope")).status).toBe(200);
  expect(calls).toHaveLength(1); // nothing looked up for it
});

it("gives the guest the visit as a calendar file, for a real token only", async () => {
  const { GET } = await import("./i/[token]/kalender.ics/route");
  const call = (token: string, query = "") => GET(new Request(`${SITE}/api/events/hosting/i/${token}/kalender.ics${query}`), { params: Promise.resolve({ token }) });
  expect((await call("nope")).status).toBe(404);
  expect((await call("b".repeat(32))).status).toBe(404);
  const res = await call(TOKEN, "?ingat=60");
  expect(res.status).toBe(200);
  expect(res.headers.get("content-type")).toContain("text/calendar");
  const body = await res.text();
  expect(body).toContain("SUMMARY:Bersama Dita");
  expect(body).toContain("TRIGGER:-PT60M");
  expect(body).toContain(`URL:${SITE}/k/${TOKEN}`);
  expect(body).not.toContain("Andi");
});
