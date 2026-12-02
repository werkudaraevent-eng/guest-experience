import { beforeEach, describe, expect, it, vi } from "vitest";
import { ServiceError } from "@/lib/server/config";

/*
 * GET fotografer/album/<id>/daftar-id (Fotografer: "Pilih semua di album ini", "Unduh semua"): the same gate as the album's grid, an id that is
 * not an album's is a 422, a hidden or deleted album is the same 404 the grid gives (nothing is told about it).
 */

let gate: "ok" | 401 | 404 = "ok";
vi.mock("@/lib/server/main-wam/gate", () => ({
  requireMainWamApi: async () => { if (gate !== "ok") throw new ServiceError(gate, "Tidak bisa."); return { viewer: { id: "v" }, settings: {} }; },
}));
const ID = "33333333-3333-4333-8333-333333333333";
const calls: string[] = [];
vi.mock("@/lib/server/main-wam/fotografer/gallery", () => ({
  appAlbumIds: async (id: string, before: string | null) => { calls.push(`${id}:${before ?? "-"}`); if (id.endsWith("0")) throw new ServiceError(404, "Foto tidak ditemukan."); return { items: [], next: null, total: 0, migrated: true }; },
}));

const { GET } = await import("./route");
const get = (id: string, query = "") => GET(new Request(`https://wam.example/api/wam/acara/fotografer/album/${id}/daftar-id${query}`), { params: Promise.resolve({ id }) });
beforeEach(() => { gate = "ok"; calls.length = 0; });

describe("GET /api/wam/acara/fotografer/album/[id]/daftar-id", () => {
  it("is refused without a session (401) and for someone Main WAM is not for (404), before anything is read", async () => {
    for (const code of [401, 404] as const) { gate = code; expect((await get(ID)).status).toBe(code); }
    expect(calls).toEqual([]);
  });

  it("answers the first page and a later one by the cursor it was given", async () => {
    expect((await get(ID)).status).toBe(200);
    expect((await get(ID, "?sebelum=f~x")).status).toBe(200);
    expect(calls).toEqual([`${ID}:-`, `${ID}:f~x`]);
  });

  it("422 for an id that is not one, and the grid's 404 for a hidden or unknown album", async () => {
    expect((await get("nope")).status).toBe(422);
    expect((await get("00000000-0000-4000-8000-000000000000")).status).toBe(404);
  });
});
