import { beforeEach, describe, expect, it, vi } from "vitest";
import { ServiceError } from "@/lib/server/config";

/*
 * Admin WAM 2026 → Peta sekitar hotel's APIs: each asks for the admin session first, refuses a change that does not come from this site,
 * validates, and only then works. A point beyond 3 km comes back as the exact refusal.
 */

let session: "ok" | 401 | 403 = "ok";
const calls: string[] = [];
vi.mock("@/lib/server/admin-session", () => ({
  requireApiAdmin: async () => { if (session !== "ok") throw new ServiceError(session, session === 401 ? "Sesi berakhir." : "Akun Anda belum diberi akses ke bagian ini."); return "super"; },
  currentAdmin: async () => ({ name: "Admin Contoh" }),
}));
vi.mock("@/lib/server/main-wam/peta/admin", () => ({
  adminPeta: async () => { calls.push("list"); return { migrated: true, places: [] }; },
  createPlace: async (input: { name: string; lat: number }, actor: string) => {
    calls.push(`create:${input.name}:${actor}`);
    if (input.lat > 0) throw new ServiceError(422, "Titik ini 3,2 km dari hotel, di luar batas peta", { lat: ["Titik ini 3,2 km dari hotel, di luar batas peta"] });
    return { id: "titik-1" };
  },
  updatePlace: async (id: string, input: { active?: boolean }, actor: string) => { calls.push(`update:${id}:${JSON.stringify(input)}:${actor}`); return { id }; },
  setCenter: async (input: { name: string }, actor: string) => { calls.push(`center:${input.name}:${actor}`); return { name: input.name, lat: -7.88, lng: 112.52 }; },
}));

const list = await import("./route");
const one = await import("./[id]/route");
const center = await import("./pusat/route");

const ORIGIN = "https://wam.example";
const send = (method: string, body?: unknown, origin: string | null = ORIGIN) => new Request(`${ORIGIN}/api/admin/wam2026/peta`, {
  method, headers: { ...(body !== undefined ? { "content-type": "application/json" } : {}), ...(origin ? { origin } : {}) }, ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
});
const id = { params: Promise.resolve({ id: "gms-batu" }) };
const valid = { name: "Warung Baru", category: "makan", lat: -7.885, lng: 112.521 };

beforeEach(() => { session = "ok"; calls.length = 0; });

describe("the admin APIs of the map", () => {
  it("answer nothing without the admin session", async () => {
    session = 401;
    expect((await list.GET()).status).toBe(401);
    expect((await list.POST(send("POST", valid))).status).toBe(401);
    expect((await one.PATCH(send("PATCH", { active: false }), id)).status).toBe(401);
    expect((await center.PUT(send("PUT", { name: "Hotel", lat: -7.88, lng: 112.52 }))).status).toBe(401);
    session = 403;
    expect((await list.GET()).status).toBe(403);
    expect(calls).toEqual([]);
  });
  it("list the board", async () => {
    const response = await list.GET();
    expect(response.status).toBe(200);
    expect(calls).toEqual(["list"]);
  });
  it("refuse a change from another site before reading it", async () => {
    expect((await list.POST(send("POST", valid, "https://evil.example"))).status).toBe(403);
    expect((await one.PATCH(send("PATCH", { active: false }, "https://evil.example"), id)).status).toBe(403);
    expect((await center.PUT(send("PUT", { name: "Hotel", lat: -7.88, lng: 112.52 }, "https://evil.example"))).status).toBe(403);
    expect(calls).toEqual([]);
  });
  it("validate what comes in", async () => {
    expect((await list.POST(send("POST", { ...valid, name: "" }))).status).toBe(422);
    expect((await list.POST(send("POST", { ...valid, category: "tidak-ada" }))).status).toBe(422);
    expect((await list.POST(send("POST", { ...valid, lat: "x" }))).status).toBe(422);
    expect((await center.PUT(send("PUT", { name: "Hotel", lat: 120, lng: 10 }))).status).toBe(422);
    expect(calls).toEqual([]);
  });
  it("save a point, a switch and the centre point, naming who did it", async () => {
    expect((await list.POST(send("POST", valid))).status).toBe(200);
    expect((await one.PATCH(send("PATCH", { active: false }), id)).status).toBe(200);
    expect((await center.PUT(send("PUT", { name: "Hotel Baru", lat: -7.88, lng: 112.52 }))).status).toBe(200);
    expect(calls).toEqual(["create:Warung Baru:Admin Contoh", 'update:gms-batu:{"active":false}:Admin Contoh', "center:Hotel Baru:Admin Contoh"]);
  });
  it("hand back the refusal of a point beyond 3 km in its exact words", async () => {
    const response = await list.POST(send("POST", { ...valid, lat: 5 }));
    expect(response.status).toBe(422);
    expect(JSON.stringify(await response.json())).toContain("Titik ini 3,2 km dari hotel, di luar batas peta");
  });
});
