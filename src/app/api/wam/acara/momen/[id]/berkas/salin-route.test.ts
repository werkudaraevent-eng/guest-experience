import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ServiceError } from "@/lib/server/config";

/*
 * GET momen/<id>/berkas?unduh=1&salin=1 (keputusan 46): the same file's bytes through our own address, for a browser that may not read the
 * storage address itself. The access check is the route's (a 404 stays a 404), nothing is redirected, nothing is cached.
 */

let gate: "ok" | 401 = "ok";
vi.mock("@/lib/server/main-wam/gate", () => ({ requireMainWamApi: async () => { if (gate !== "ok") throw new ServiceError(401, "Sesi berakhir."); return { viewer: { id: "v" } }; } }));
const ID = "33333333-3333-4333-8333-333333333333";
vi.mock("@/lib/server/main-wam/momen/files", () => ({
  parsePhotoSize: () => "besar",
  photoFileAddress: async (_context: unknown, id: string) => { if (id !== ID) throw new ServiceError(404, "Foto tidak ditemukan."); return { address: "https://r2.example/x.jpg?sig=1", cacheSeconds: 300 }; },
}));

const { GET } = await import("./route");
const get = (id: string, query: string) => GET(new Request(`https://wam.example/api/wam/acara/momen/${id}/berkas${query}`), { params: Promise.resolve({ id }) });
const bytes = new Uint8Array([0xff, 0xd8, 1, 2, 3, 0xff, 0xd9]);
beforeEach(() => { gate = "ok"; vi.stubGlobal("fetch", vi.fn(async () => new Response(bytes, { headers: { "content-type": "image/jpeg", "content-length": String(bytes.length) } }))); });
afterEach(() => vi.unstubAllGlobals());

describe("the Momen file route with &salin=1", () => {
  it("answers the bytes themselves (200, image/jpeg, never cached), not a redirect", async () => {
    const answer = await get(ID, "?ukuran=besar&unduh=1&salin=1");
    expect(answer.status).toBe(200);
    expect(answer.headers.get("content-type")).toBe("image/jpeg");
    expect(answer.headers.get("cache-control")).toBe("private, no-store");
    expect(new Uint8Array(await answer.arrayBuffer())).toEqual(bytes);
    expect(fetch).toHaveBeenCalledWith("https://r2.example/x.jpg?sig=1", { cache: "no-store" });
  });

  it("keeps the redirect without it, and the access rules with it (no session 401, not for the person 404)", async () => {
    const plain = await get(ID, "?ukuran=besar&unduh=1");
    expect(plain.status).toBe(302);
    expect(plain.headers.get("location")).toBe("https://r2.example/x.jpg?sig=1");
    expect((await get("44444444-4444-4444-8444-444444444444", "?unduh=1&salin=1")).status).toBe(404);
    gate = 401;
    expect((await get(ID, "?unduh=1&salin=1")).status).toBe(401);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("is a 404 when the storage does not have the file any more", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("no", { status: 404 })));
    expect((await get(ID, "?unduh=1&salin=1")).status).toBe(404);
  });
});
