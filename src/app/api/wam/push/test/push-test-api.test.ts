import { beforeEach, describe, expect, it, vi } from "vitest";
import { ServiceError } from "@/lib/server/config";

/*
 * "Kirim tes" and "Tes dengan aplikasi ditutup" (KONTRAK §9 #45): only for a signed-in person, only their own
 * phones, rate limited, and the closed-app one answers at once and sends later without holding the connection.
 */

const member = { id: "00000000-0000-4000-8000-000000000001", name: "Rani" };
let signedIn = true;
vi.mock("@/lib/server/pra-wam/session", () => ({
  requireApiMember: async () => { if (!signedIn) throw new ServiceError(401, "Sesi berakhir. Masuk kembali sebelum melanjutkan."); return member; },
}));
const limitPerson = vi.fn<(scope: string, id: string, limit: number) => Promise<void>>(async () => undefined);
vi.mock("@/lib/server/main-wam/modul/rate", () => ({ limitPerson: (...args: [string, string, number]) => limitPerson(...args) }));
let keys: string | null = "public-key";
const sendPush = vi.fn();
const scheduleDelayedPush = vi.fn(async () => undefined);
const peopleWithPhone = vi.fn(async (ids: string[]) => new Set(ids));
vi.mock("@/lib/server/pra-wam/push", () => ({
  pushPublicKey: () => keys, sendPush: (...args: unknown[]) => sendPush(...args), scheduleDelayedPush: (...args: unknown[]) => scheduleDelayedPush(...(args as [])), peopleWithPhone: (ids: string[]) => peopleWithPhone(ids),
}));

const now = await import("./route");
const later = await import("./nanti/route");

const ORIGIN = "http://localhost:3100";
const post = (origin = ORIGIN) => new Request(`${ORIGIN}/api/wam/push/test`, { method: "POST", headers: { origin, "content-type": "application/json" }, body: "{}" });

beforeEach(() => { signedIn = true; keys = "public-key"; vi.clearAllMocks(); peopleWithPhone.mockImplementation(async (ids: string[]) => new Set(ids)); });

describe("POST /api/wam/push/test (now)", () => {
  it("sends one to the person's own phones only, as a notice that always goes out, and says how many it reached", async () => {
    sendPush.mockResolvedValue({ sent: 2, failed: 1, removed: 0, phones: 3, people: 1, withoutPhone: [], skipped: 0, ready: true });
    const response = await now.POST(post());
    expect(response.status).toBe(200);
    expect((await response.json()).data).toEqual({ sent: 2, failed: 1, phones: 3 });
    expect(sendPush).toHaveBeenCalledWith([member.id], expect.objectContaining({ tag: "tes", kind: "tes" }), "pengumuman", expect.any(Date), { ttl: 600, urgency: "high" });
    expect(limitPerson).toHaveBeenCalledWith("push-tes", member.id, 5);
  });

  it("refuses when signed out (401), from another site (403), too often (429), without keys (503), without a phone (404)", async () => {
    signedIn = false;
    expect((await now.POST(post())).status).toBe(401);
    signedIn = true;
    expect((await now.POST(post("https://evil.example"))).status).toBe(403);
    limitPerson.mockRejectedValueOnce(new ServiceError(429, "Terlalu sering."));
    expect((await now.POST(post())).status).toBe(429);
    keys = null;
    expect((await now.POST(post())).status).toBe(503);
    keys = "public-key";
    sendPush.mockResolvedValue({ sent: 0, failed: 0, removed: 0, phones: 0, people: 0, withoutPhone: [member.id], skipped: 0, ready: true });
    expect((await now.POST(post())).status).toBe(404);
  });
});

describe("POST /api/wam/push/test/nanti (with the app closed)", () => {
  it("answers at once with the wait, and hands the send to the scheduler for the person's own phones, 15 seconds on", async () => {
    const response = await later.POST(post());
    expect(response.status).toBe(200);
    expect((await response.json()).data).toEqual({ delay: 15 });
    expect(scheduleDelayedPush).toHaveBeenCalledWith([member.id], expect.objectContaining({ tag: "tes-tutup", kind: "tes" }), "pengumuman", 15_000, { ttl: 300, urgency: "high" });
    expect(sendPush).not.toHaveBeenCalled();
    expect(limitPerson).toHaveBeenCalledWith("push-tes-tutup", member.id, 3);
  });

  it("refuses the same ways, and sends nothing when there is no phone on", async () => {
    signedIn = false;
    expect((await later.POST(post())).status).toBe(401);
    signedIn = true;
    expect((await later.POST(post("https://evil.example"))).status).toBe(403);
    limitPerson.mockRejectedValueOnce(new ServiceError(429, "Terlalu sering."));
    expect((await later.POST(post())).status).toBe(429);
    peopleWithPhone.mockResolvedValueOnce(new Set());
    expect((await later.POST(post())).status).toBe(404);
    keys = null;
    expect((await later.POST(post())).status).toBe(503);
    expect(scheduleDelayedPush).not.toHaveBeenCalled();
  });
});
