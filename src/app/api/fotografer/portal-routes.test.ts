import { beforeEach, describe, expect, it, vi } from "vitest";
import { ServiceError } from "@/lib/server/config";

/*
 * The photographers' portal APIs (/api/fotografer/<link>/…): public, so each one starts from the link: a changed origin is refused
 * before anything else, a link that is not valid is the same calm 404, a bad body is a 422, and only then does the work run.
 */

let linkOk = true;
const calls: string[] = [];
const photographer = { id: "fg-1", name: "Rina" };
vi.mock("@/lib/server/main-wam/fotografer/portal", () => ({
  authorizeLink: async (_request: Request, link: string) => { calls.push(`authorize:${link}`); if (!linkOk) throw new ServiceError(404, "Tautan tidak berlaku."); return photographer; },
  ownPhotos: async (_photographer: unknown, query: { album?: string | null; before?: string | null }) => { calls.push(`own:${query.album ?? "-"}:${query.before ?? "-"}`); return { items: [], next: null, total: 0, migrated: true, counts: [] }; },
  startPortalUpload: async (_photographer: unknown, input: { clientId: string }) => { calls.push(`start:${input.clientId}`); return { kind: "selesai", id: "x" }; },
  confirmPortalUpload: async (_photographer: unknown, input: { clientId: string }) => { calls.push(`confirm:${input.clientId}`); return { id: "x" }; },
  deleteOwnPhoto: async (_photographer: unknown, id: string) => { calls.push(`delete:${id}`); },
}));

const photos = await import("./[token]/foto/route");
const photo = await import("./[token]/foto/[id]/route");
const start = await import("./[token]/unggah/route");
const confirm = await import("./[token]/simpan/route");

const LINK = `fg_${"A".repeat(43)}`;
const params = { params: Promise.resolve({ token: LINK }) };
const photoParams = (id: string) => ({ params: Promise.resolve({ token: LINK, id }) });
const URL_BASE = "https://wam.example/api/fotografer/x";
const post = (body: unknown, origin: string | null = "https://wam.example") => new Request(URL_BASE, {
  method: "POST", headers: { "content-type": "application/json", ...(origin ? { origin } : {}) }, body: JSON.stringify(body),
});
const startBody = { clientId: "a".repeat(32), albumKey: "umum", takenAt: "2027-01-05T09:12:33+07:00", width: 2560, height: 1707, size: 1_500_000, midSize: 60_000, thumbSize: 12_000 };
const ID = "33333333-3333-4333-8333-333333333333";

beforeEach(() => { linkOk = true; calls.length = 0; });

describe("the portal's APIs", () => {
  it("answer the same calm 404 for a link that is not valid, on every route", async () => {
    linkOk = false;
    for (const response of [
      await photos.GET(new Request(`${URL_BASE}/foto`), params),
      await photo.DELETE(new Request(`${URL_BASE}/foto/${ID}`, { method: "DELETE", headers: { origin: "https://wam.example" } }), photoParams(ID)),
      await start.POST(post(startBody), params),
      await confirm.POST(post({ ...startBody, token: `1800000000.${"b".repeat(64)}` }), params),
    ]) {
      expect(response.status).toBe(404);
      expect(await response.json()).toMatchObject({ ok: false, message: "Tautan tidak berlaku." });
    }
    expect(calls.every(call => call.startsWith("authorize:"))).toBe(true);
  });

  it("refuse a change that does not come from this site, before anything else", async () => {
    const foreign = await start.POST(post(startBody, "https://elsewhere.example"), params);
    expect(foreign.status).toBe(403);
    expect((await start.POST(post(startBody, null), params)).status).toBe(403);
    const deleted = await photo.DELETE(new Request(`${URL_BASE}/foto/${ID}`, { method: "DELETE", headers: { origin: "https://elsewhere.example" } }), photoParams(ID));
    expect(deleted.status).toBe(403);
    expect(calls).toEqual([]);
  });

  it("refuse a body that is not valid, a photo id that is not an id, and a request that is not JSON", async () => {
    expect((await start.POST(post({ ...startBody, size: 99_000_000 }), params)).status).toBe(422);
    expect((await start.POST(post({ ...startBody, albumKey: "sesi:x" }), params)).status).toBe(422);
    expect((await confirm.POST(post(startBody), params)).status).toBe(422);
    expect((await photo.DELETE(new Request(`${URL_BASE}/foto/x`, { method: "DELETE", headers: { origin: "https://wam.example" } }), photoParams("x"))).status).toBe(422);
    const notJson = await start.POST(new Request(URL_BASE, { method: "POST", headers: { origin: "https://wam.example", "content-type": "text/plain" }, body: "x" }), params);
    expect(notJson.status).toBe(415);
    expect(calls.filter(call => call.startsWith("start:") || call.startsWith("confirm:"))).toEqual([]);
  });

  it("do the work for a good link", async () => {
    expect((await start.POST(post(startBody), params)).status).toBe(200);
    expect((await confirm.POST(post({ ...startBody, token: `1800000000.${"b".repeat(64)}` }), params)).status).toBe(200);
    expect((await photo.DELETE(new Request(`${URL_BASE}/foto/${ID}`, { method: "DELETE", headers: { origin: "https://wam.example" } }), photoParams(ID))).status).toBe(200);
    expect((await photos.GET(new Request(`${URL_BASE}/foto?album=umum&sebelum=f~x`), params)).status).toBe(200);
    expect(calls).toContain(`start:${"a".repeat(32)}`);
    expect(calls).toContain(`confirm:${"a".repeat(32)}`);
    expect(calls).toContain(`delete:${ID}`);
    expect(calls).toContain("own:umum:f~x");
  });

  it("never answers with a cache", async () => {
    expect((await photos.GET(new Request(`${URL_BASE}/foto`), params)).headers.get("cache-control")).toBe("no-store");
  });

  it("refuse an album filter that is not an album key", async () => {
    expect((await photos.GET(new Request(`${URL_BASE}/foto?album=../x`), params)).status).toBe(422);
  });
});
