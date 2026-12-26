import { beforeEach, describe, expect, it, vi } from "vitest";

/*
 * Foto kelompok's participant routes with the real server code over a stand-in database and storage: at 2 uploads
 * both steps answer 409 with the plain message; a member's upload otherwise starts and saves; someone outside the
 * kelompok gets 403; another site 403; bad input 422. The gate is mocked (who is signed in, and their kelompok).
 */
const GROUP = "00000000-0000-4000-8000-000000000001";
const state = vi.hoisted(() => ({ changes: 0, group: true as boolean, published: true }));

vi.mock("@/lib/server/main-wam/gate", () => ({
  requireMainWamApi: async () => ({
    viewer: { id: "00000000-0000-4000-8000-000000000009", name: "Rani", group: state.group ? { id: "00000000-0000-4000-8000-000000000001", number: 3, name: "CARBON", coordinator: false, size: 9 } : null },
    settings: { groupsPublished: state.published },
  }),
}));
vi.mock("@/lib/server/http", async importActual => ({ ...(await importActual<object>()), enforceRateLimit: async () => undefined, enforcePersonRateLimit: async () => undefined }));
vi.mock("@/lib/server/supabase/admin", () => ({
  createPrivilegedClient: () => ({
    from: () => {
      let op = "select";
      const chain: Record<string, unknown> = {};
      chain.update = () => { op = "update"; return chain; };
      for (const name of ["select", "eq", "maybeSingle", "limit"]) chain[name] = () => chain;
      chain.then = (resolve: (value: unknown) => void) => resolve(op === "update"
        ? { data: [{ id: GROUP }], error: null }
        : { data: { id: GROUP, photo_key: null, photo_changes: state.changes, photo_updated_at: null }, error: null });
      return chain;
    },
  }),
}));
vi.mock("@/lib/server/r2", () => ({
  isR2Configured: () => true, removeObjects: async () => undefined, presignDownload: async () => "https://r2.example/view",
  presignUpload: async () => "https://r2.example/up", verifyUpload: async () => "jpeg",
}));
vi.mock("@/lib/pra-wam/session-token", () => ({ praWamSecret: () => "s".repeat(40) }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }), headers: async () => new Headers() }));

const ORIGIN = "https://journey.test";
const req = (body: unknown, origin = ORIGIN) => new Request(`${ORIGIN}/api/wam/acara/kelompok/foto/x`, {
  method: "POST", headers: { origin, "content-type": "application/json" }, body: JSON.stringify(body),
});
const start = (await import("./unggah/route")).POST;
const keep = (await import("./simpan/route")).POST;
const view = (await import("./[groupId]/route")).GET;

beforeEach(() => { state.changes = 0; state.group = true; state.published = true; });

describe("Foto kelompok routes", () => {
  it("start and save work for a member with changes left", async () => {
    const started = await start(req({ size: 2048 }));
    expect(started.status).toBe(200);
    const { data } = await started.json();
    const saved = await keep(req({ key: data.key, token: data.token, size: 2048 }));
    expect(saved.status).toBe(200);
    expect((await saved.json()).data).toMatchObject({ changes: 1, left: 1 });
  });

  it("answer 409 with the plain message at 2 uploads, at the start and at the save", async () => {
    const started = await (await start(req({ size: 2048 }))).json();
    state.changes = 2;
    const refusedStart = await start(req({ size: 2048 }));
    expect(refusedStart.status).toBe(409);
    expect((await refusedStart.json()).message).toBe("Foto kelompok sudah diganti 2 kali. Minta panitia untuk menggantinya.");
    const refusedSave = await keep(req({ key: started.data.key, token: started.data.token, size: 2048 }));
    expect(refusedSave.status).toBe(409);
  });

  it("refuse someone outside the kelompok, another site, and bad input", async () => {
    state.group = false;
    expect((await start(req({ size: 2048 }))).status).toBe(403);
    state.group = true;
    expect((await start(req({ size: 2048 }, "https://other.test"))).status).toBe(403);
    expect((await start(req({ size: 0 }))).status).toBe(422);
  });

  it("show the photo only once the kelompok are published", async () => {
    state.published = false;
    const hidden = await view(new Request(`${ORIGIN}/x`), { params: Promise.resolve({ groupId: GROUP }) });
    expect(hidden.status).toBe(404);
  });
});
