import { beforeEach, describe, expect, it, vi } from "vitest";
import { ServiceError } from "@/lib/server/config";

/*
 * Catatanku's API: the gate first (no session 401, Main WAM not on 404), then only a Navigator WAM (403 for
 * everyone else, before anything is read or written), the origin of every change, a uuid, and at most 1000
 * characters. The note is always the signed-in person's own (their id from the gate, never from the request).
 */

const NAVIGATOR = { id: "11111111-1111-4111-8111-111111111111", roles: [], group: null, position: "Intern" };
const PESERTA = { id: "22222222-2222-4222-8222-222222222222", roles: [], group: null, position: "Creative Designer" };
const PANITIA = { id: "44444444-4444-4444-8444-444444444444", roles: ["panitia"], group: null, position: "Event Manager" };
let viewer: { id: string; roles: string[]; group: null; position: string } = NAVIGATOR;
let gate: "ok" | 401 | 404 = "ok";
vi.mock("@/lib/server/main-wam/gate", () => ({
  requireMainWamApi: async () => {
    if (gate !== "ok") throw new ServiceError(gate, gate === 401 ? "Sesi berakhir." : "Halaman tidak ditemukan.");
    return { viewer, settings: { modules: {} } };
  },
}));
vi.mock("@/lib/server/http", async original => ({ ...(await original<typeof import("@/lib/server/http")>()), enforcePersonRateLimit: async () => undefined }));
const calls: string[] = [];
vi.mock("@/lib/server/main-wam/navigator/notes", () => ({
  readNavigatorNote: async (who: string, session: string) => { calls.push(`read:${who}:${session}`); return { state: "ready", body: "Cek meja", updatedAt: "2027-01-05T10:00:00.000Z" }; },
  saveNavigatorNote: async (who: string, session: string, body: string) => { calls.push(`save:${who}:${session}:${body.length}`); return { body, updatedAt: "2027-01-05T10:00:00.000Z" }; },
}));

const route = await import("./[id]/route");

const SESSION = "33333333-3333-4333-8333-333333333333";
const site = "http://localhost:3100";
const params = (id = SESSION) => ({ params: Promise.resolve({ id }) });
const put = (body: unknown, origin: string | null = site) => new Request(`${site}/api/wam/acara/navigator/catatan/${SESSION}`, {
  method: "PUT", headers: { "content-type": "application/json", ...(origin ? { origin } : {}) }, body: JSON.stringify(body),
});
const get = () => new Request(`${site}/api/wam/acara/navigator/catatan/${SESSION}`);

beforeEach(() => { viewer = NAVIGATOR; gate = "ok"; calls.length = 0; });

describe("Catatanku API", () => {
  it("refuses with the gate's answer first: 401 without a session, 404 when Main WAM is not on", async () => {
    for (const status of [401, 404] as const) {
      gate = status;
      expect((await route.GET(get(), params())).status).toBe(status);
      expect((await route.PUT(put({ body: "x" }), params())).status).toBe(status);
    }
    expect(calls).toEqual([]);
  });

  it("is 403 for anyone who is not a Navigator WAM, panitia included, and reads or writes nothing", async () => {
    for (const who of [PESERTA, PANITIA]) {
      viewer = who;
      const read = await route.GET(get(), params());
      expect(read.status).toBe(403);
      expect((await read.json()).message).toBe("Catatanku hanya untuk Navigator WAM.");
      expect((await route.PUT(put({ body: "Catatan" }), params())).status).toBe(403);
    }
    expect(calls).toEqual([]);
  });

  it("reads and saves the Navigator's own note on the session", async () => {
    const read = await route.GET(get(), params());
    expect(read.status).toBe(200);
    expect((await read.json()).data).toEqual({ state: "ready", body: "Cek meja", updatedAt: "2027-01-05T10:00:00.000Z" });
    const saved = await route.PUT(put({ body: "Bawa 2 kantong sampah terpilah." }), params());
    expect(saved.status).toBe(200);
    expect((await saved.json()).message).toBe("Catatan tersimpan.");
    expect(calls).toEqual([`read:${NAVIGATOR.id}:${SESSION}`, `save:${NAVIGATOR.id}:${SESSION}:31`]);
  });

  it("takes 1000 characters and refuses 1001 (422) without saving", async () => {
    expect((await route.PUT(put({ body: "a".repeat(1000) }), params())).status).toBe(200);
    const long = await route.PUT(put({ body: "a".repeat(1001) }), params());
    expect(long.status).toBe(422);
    expect(calls).toEqual([`save:${NAVIGATOR.id}:${SESSION}:1000`]);
  });

  it("refuses a change from another site, a body that is not a note, and an id that is not a uuid", async () => {
    expect((await route.PUT(put({ body: "x" }, "https://evil.example"), params())).status).toBe(403);
    expect((await route.PUT(put({ body: "x" }, null), params())).status).toBe(403);
    expect((await route.PUT(put({ body: 5 }), params())).status).toBe(422);
    expect((await route.PUT(put({ body: "x", employeeId: PESERTA.id }), params())).status).toBe(422);
    expect((await route.PUT(put({ body: "x" }), params("sample-1"))).status).toBe(422);
    expect((await route.GET(get(), params("../x"))).status).toBe(422);
    expect(calls).toEqual([]);
  });
});
