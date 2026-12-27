import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ServiceError } from "@/lib/server/config";

/*
 * The app's side of the photographer gallery (Galeri → Acara): the same gate as Momen's reads (no session 401, Main WAM not for the
 * person 404), then only what is shown. The files redirect to a short-lived address; a download is the 2560 px copy.
 */

let gate: "ok" | 401 | 404 = "ok";
const calls: string[] = [];
vi.mock("@/lib/server/main-wam/gate", () => ({
  requireMainWamApi: async () => { if (gate !== "ok") throw new ServiceError(gate, gate === 401 ? "Sesi berakhir." : "Halaman tidak ditemukan."); return { viewer: { id: "v" }, settings: {} }; },
}));
const ID = "33333333-3333-4333-8333-333333333333";
vi.mock("@/lib/server/main-wam/fotografer/gallery", () => ({
  appAlbums: async () => { calls.push("albums"); return { albums: [], migrated: true }; },
  appAlbumPage: async (id: string, before: string | null) => { calls.push(`album:${id}:${before ?? "-"}`); if (id.endsWith("0")) throw new ServiceError(404, "Foto tidak ditemukan."); return { items: [], next: null, total: 0, migrated: true, album: null }; },
  appPhotoAddress: async (id: string, variant: string, options: { download?: boolean }) => {
    calls.push(`file:${variant}:${options.download ? "unduh" : "lihat"}`);
    if (id !== ID) throw new ServiceError(404, "Foto tidak ditemukan.");
    return { address: `https://r2.example/x-${variant}.jpg?sig`, cacheSeconds: 300 };
  },
  parseVariant: (raw: string | null) => (raw === "kecil" || raw === "sedang" ? raw : "besar"),
}));

const albums = await import("./route");
const album = await import("./album/[id]/route");
const file = await import("./foto/[id]/berkas/route");

const url = (path: string) => new Request(`https://wam.example/api/wam/acara/fotografer${path}`);
beforeEach(() => { gate = "ok"; calls.length = 0; });
afterEach(() => vi.unstubAllGlobals());

describe("Galeri → Acara's APIs", () => {
  it("refuse without a session (401) and for someone Main WAM is not for (404), before reading anything", async () => {
    for (const code of [401, 404] as const) {
      gate = code;
      expect((await albums.GET()).status).toBe(code);
      expect((await album.GET(url("/album/x"), { params: Promise.resolve({ id: ID }) })).status).toBe(code);
      expect((await file.GET(url(`/foto/${ID}/berkas`), { params: Promise.resolve({ id: ID }) })).status).toBe(code);
    }
    expect(calls).toEqual([]);
  });

  it("list the albums, and a page of one by its cursor", async () => {
    expect((await albums.GET()).status).toBe(200);
    const page = await album.GET(url(`/album/${ID}?sebelum=f~x`), { params: Promise.resolve({ id: ID }) });
    expect(page.status).toBe(200);
    expect((await album.GET(url("/album/semua"), { params: Promise.resolve({ id: "semua" }) })).status).toBe(200);
    expect(calls).toEqual(["albums", `album:${ID}:f~x`, "album:semua:-"]);
  });

  it("answer 404 for a hidden album and 422 for an id that is not one", async () => {
    expect((await album.GET(url("/album/x"), { params: Promise.resolve({ id: "00000000-0000-4000-8000-000000000000" }) })).status).toBe(404);
    expect((await album.GET(url("/album/x"), { params: Promise.resolve({ id: "nope" }) })).status).toBe(422);
  });

  it("redirect a file to storage for a short while, the 2560 px copy by default", async () => {
    const view = await file.GET(url(`/foto/${ID}/berkas`), { params: Promise.resolve({ id: ID }) });
    expect(view.status).toBe(302);
    expect(view.headers.get("location")).toBe("https://r2.example/x-besar.jpg?sig");
    expect(view.headers.get("cache-control")).toBe("private, max-age=300");
    await file.GET(url(`/foto/${ID}/berkas?ukuran=kecil`), { params: Promise.resolve({ id: ID }) });
    await file.GET(url(`/foto/${ID}/berkas?ukuran=besar&unduh=1`), { params: Promise.resolve({ id: ID }) });
    expect(calls).toEqual(["file:besar:lihat", "file:kecil:lihat", "file:besar:unduh"]);
  });

  it("answer 404 for a photo that is not shown, and 422 for an id that is not one", async () => {
    const other = "44444444-4444-4444-8444-444444444444";
    expect((await file.GET(url(`/foto/${other}/berkas`), { params: Promise.resolve({ id: other }) })).status).toBe(404);
    expect((await file.GET(url("/foto/x/berkas"), { params: Promise.resolve({ id: "x" }) })).status).toBe(422);
  });

  it("with &salin=1 answers the 2560 px copy's bytes through the app (no redirect, never cached), for the same shown photo only", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(new Uint8Array([0xff, 0xd8, 9, 0xff, 0xd9]), { headers: { "content-type": "image/jpeg" } })));
    const copy = await file.GET(url(`/foto/${ID}/berkas?ukuran=besar&unduh=1&salin=1`), { params: Promise.resolve({ id: ID }) });
    expect(copy.status).toBe(200);
    expect(copy.headers.get("content-type")).toBe("image/jpeg");
    expect(copy.headers.get("cache-control")).toBe("private, no-store");
    expect(copy.headers.get("location")).toBeNull();
    expect((await copy.arrayBuffer()).byteLength).toBe(5);
    const other = "44444444-4444-4444-8444-444444444444";
    expect((await file.GET(url(`/foto/${other}/berkas?unduh=1&salin=1`), { params: Promise.resolve({ id: other }) })).status).toBe(404);
    gate = 401;
    expect((await file.GET(url(`/foto/${ID}/berkas?unduh=1&salin=1`), { params: Promise.resolve({ id: ID }) })).status).toBe(401);
  });
});
