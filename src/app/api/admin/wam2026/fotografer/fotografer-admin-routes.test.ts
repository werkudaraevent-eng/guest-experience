import { beforeEach, describe, expect, it, vi } from "vitest";
import { TEAM_ID } from "@/lib/main-wam/fotografer/album";
import { ServiceError } from "@/lib/server/config";

/*
 * Admin WAM 2026 → Fotografer's APIs: every one asks for the admin session first (nothing is read or changed without it), refuses a
 * change that does not come from this site, validates, and only then works. The link comes back from the two calls that make one and from "Salin tautan".
 */

let session: "ok" | 401 | 403 = "ok";
const calls: string[] = [];
vi.mock("@/lib/server/admin-session", () => ({
  requireApiAdmin: async () => { if (session !== "ok") throw new ServiceError(session, session === 401 ? "Sesi berakhir." : "Akun Anda belum diberi akses ke bagian ini."); return "super"; },
  currentAdmin: async () => ({ name: "Admin Contoh" }),
}));
const ID = "33333333-3333-4333-8333-333333333333";
vi.mock("@/lib/server/main-wam/fotografer/admin", () => ({
  adminFotografer: async () => { calls.push("list"); return { migrated: true, storageReady: true, photographers: [] }; },
  createPhotographer: async (input: { name: string }, actor: string, origin: string) => { calls.push(`create:${input.name}:${actor}:${origin}`); return { id: "fg-1", link: "fg_x", address: `${origin}/wam2026/fotografer/fg_x` }; },
  changePhotographer: async (id: string) => { calls.push(`change:${id}`); },
  removePhotographer: async (id: string) => { calls.push(`remove:${id}`); },
  newLinkFor: async (id: string, origin: string, expiresAt?: string | null) => { calls.push(`newlink:${id}:${expiresAt === undefined ? "keep" : expiresAt}`); return { link: "fg_y", address: `${origin}/wam2026/fotografer/fg_y` }; },
  currentLink: async (id: string, origin: string) => { calls.push(`copy:${id}`); return { link: "fg_z", address: `${origin}/wam2026/fotografer/fg_z` }; },
  reopenTeam: async () => { calls.push("reopen"); },
  revoke: async (id: string) => { calls.push(`revoke:${id}`); },
  adminPhotos: async (id: string, query: { albumId?: string | null; before?: string | null }) => { calls.push(`photos:${id}:${query.albumId ?? "-"}:${query.before ?? "-"}`); return { items: [], next: null, total: 0, migrated: true }; },
  adminPhotoAddress: async (id: string) => { calls.push(`file:${id}`); return "https://r2.example/p.jpg?sig"; },
  hidePhoto: async (id: string, hidden: boolean, actor: string) => { calls.push(`hidephoto:${id}:${hidden}:${actor}`); },
  removePhoto: async (id: string, actor: string) => { calls.push(`removephoto:${id}:${actor}`); },
  hideAlbum: async (id: string, hidden: boolean) => { calls.push(`hidealbum:${id}:${hidden}`); },
  removeAlbum: async (id: string) => { calls.push(`removealbum:${id}`); return { photos: 7 }; },
}));
vi.mock("@/lib/server/main-wam/fotografer/gallery", () => ({ parseVariant: (raw: string | null) => (raw === "kecil" || raw === "sedang" ? raw : "besar") }));

const list = await import("./route");
const one = await import("./[id]/route");
const link = await import("./[id]/tautan/route");
const photos = await import("./[id]/foto/route");
const photo = await import("./foto/[photoId]/route");
const file = await import("./foto/[photoId]/berkas/route");
const album = await import("./album/[albumId]/route");

const ORIGIN = "https://wam.example";
const send = (method: string, body?: unknown, origin: string | null = ORIGIN) => new Request(`${ORIGIN}/api/admin/wam2026/fotografer/x`, {
  method, headers: { ...(body !== undefined ? { "content-type": "application/json" } : {}), ...(origin ? { origin } : {}) }, ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
});
const id = { params: Promise.resolve({ id: ID }) };
const photoId = { params: Promise.resolve({ photoId: ID }) };
const albumId = { params: Promise.resolve({ albumId: ID }) };

beforeEach(() => { session = "ok"; calls.length = 0; });

describe("the admin APIs", () => {
  it("refuse without the admin session or the right to this part, before anything is read or changed", async () => {
    for (const code of [401, 403] as const) {
      session = code;
      const answers = [
        await list.GET(), await list.POST(send("POST", { name: "Rina" })), await one.PATCH(send("PATCH", { name: "Rina" }), id), await one.DELETE(send("DELETE"), id),
        await link.GET(new Request(`${ORIGIN}/x`), id), await link.POST(send("POST", {}), id), await link.DELETE(send("DELETE"), id), await photos.GET(new Request(`${ORIGIN}/x`), id),
        await photo.PATCH(send("PATCH", { hidden: true }), photoId), await photo.DELETE(send("DELETE"), photoId), await file.GET(new Request(`${ORIGIN}/x`), photoId),
        await album.PATCH(send("PATCH", { hidden: true }), albumId), await album.DELETE(send("DELETE"), albumId),
      ];
      expect(answers.map(answer => answer.status)).toEqual(Array(13).fill(code));
    }
    expect(calls).toEqual([]);
  });

  it("refuse a change that does not come from this site", async () => {
    const foreign = "https://elsewhere.example";
    const answers = [
      await list.POST(send("POST", { name: "Rina" }, foreign)), await one.PATCH(send("PATCH", { name: "Rina" }, foreign), id), await one.DELETE(send("DELETE", undefined, foreign), id),
      await link.POST(send("POST", {}, foreign), id), await link.DELETE(send("DELETE", undefined, null), id), await photo.PATCH(send("PATCH", { hidden: true }, foreign), photoId),
      await photo.DELETE(send("DELETE", undefined, foreign), photoId), await album.PATCH(send("PATCH", { hidden: true }, foreign), albumId), await album.DELETE(send("DELETE", undefined, foreign), albumId),
    ];
    expect(answers.map(answer => answer.status)).toEqual(Array(9).fill(403));
    expect(calls).toEqual([]);
  });

  it("make a photographer and give the link, once, in the answer", async () => {
    const answer = await list.POST(send("POST", { name: "Rina Lensa", studio: "Studio Aksara", expiresAt: "2027-01-09T23:59:00+07:00" }));
    expect(answer.status).toBe(200);
    expect((await answer.json()).data).toEqual({ id: "fg-1", link: "fg_x", address: `${ORIGIN}/wam2026/fotografer/fg_x` });
    expect(calls).toEqual([`create:Rina Lensa:Admin Contoh:${ORIGIN}`]);
    expect((await list.GET()).status).toBe(200);
    expect(JSON.stringify(await (await list.GET()).json())).not.toContain("fg_");
  });

  it("refuse a photographer without a name, and an id that is not an id", async () => {
    expect((await list.POST(send("POST", { name: " " }))).status).toBe(422);
    expect((await one.PATCH(send("PATCH", { name: "Rina" }), { params: Promise.resolve({ id: "x" }) })).status).toBe(422);
    expect((await photo.PATCH(send("PATCH", { hidden: "ya" }), photoId)).status).toBe(422);
    expect(calls).toEqual([]);
  });

  it("replace a link (the expiry only when it is given), and revoke one", async () => {
    expect((await link.POST(send("POST", {}), id)).status).toBe(200);
    expect((await link.POST(send("POST", { expiresAt: null }), id)).status).toBe(200);
    expect((await link.POST(send("POST", { expiresAt: "2027-01-09T23:59:00+07:00" }), id)).status).toBe(200);
    expect((await link.DELETE(send("DELETE"), id)).status).toBe(200);
    expect(calls).toEqual([`newlink:${ID}:keep`, `newlink:${ID}:null`, `newlink:${ID}:2027-01-09T23:59:00+07:00`, `revoke:${ID}`]);
  });

  it("hand the link out again to copy, and keep it out of every cache", async () => {
    const answer = await link.GET(new Request(`${ORIGIN}/x`), id);
    expect((await answer.json()).data.address).toBe(`${ORIGIN}/wam2026/fotografer/fg_z`);
    expect(answer.headers.get("cache-control")).toBe("no-store");
    expect(calls).toEqual([`copy:${ID}`]);
  });

  it("stop and open Tim WAM's uploads without ever making a link", async () => {
    const team = { params: Promise.resolve({ id: TEAM_ID }) };
    expect((await (await link.DELETE(send("DELETE"), team)).json()).message).toBe("Unggahan Tim WAM dihentikan.");
    expect(await (await link.POST(send("POST", {}), team)).json()).toMatchObject({ data: null, message: "Unggahan Tim WAM dibuka lagi." });
    expect(calls).toEqual([`revoke:${TEAM_ID}`, "reopen"]);
  });

  it("hide, show and delete a photo and an album, naming who did it", async () => {
    await photo.PATCH(send("PATCH", { hidden: true }), photoId);
    await photo.PATCH(send("PATCH", { hidden: false }), photoId);
    await photo.DELETE(send("DELETE"), photoId);
    await album.PATCH(send("PATCH", { hidden: true }), albumId);
    const removed = await album.DELETE(send("DELETE"), albumId);
    expect((await removed.json()).data).toEqual({ photos: 7 });
    expect(calls).toEqual([`hidephoto:${ID}:true:Admin Contoh`, `hidephoto:${ID}:false:Admin Contoh`, `removephoto:${ID}:Admin Contoh`, `hidealbum:${ID}:true`, `removealbum:${ID}`]);
  });

  it("page a photographer's photos by album and cursor, and send a file to storage without a cache", async () => {
    expect((await photos.GET(new Request(`${ORIGIN}/x?album=${ID}&sebelum=f~x`), id)).status).toBe(200);
    expect((await photos.GET(new Request(`${ORIGIN}/x?album=nope`), id)).status).toBe(422);
    const redirect = await file.GET(new Request(`${ORIGIN}/x?ukuran=sedang`), photoId);
    expect(redirect.status).toBe(302);
    expect(redirect.headers.get("cache-control")).toBe("private, no-store");
    expect(calls).toEqual([`photos:${ID}:${ID}:f~x`, `file:${ID}`]);
  });
});
