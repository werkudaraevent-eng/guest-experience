import { TEAM_ID } from "@/lib/main-wam/fotografer/album";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ServiceError } from "../../config";
import type { AlbumRow, PhotographerRow, PhotoRow } from "./store";

/*
 * The photographer gallery's server rules without a database or storage: who a link opens (and the one calm "not valid" for every
 * other case), the two-step upload (token, album, limits, a repeat kept once, files cleaned when the row cannot be kept), deleting
 * one's own photo only, what a participant may see (shown photos of shown albums), the admin's link handling, and how it behaves
 * before the migration.
 */

const SECRET = "s".repeat(40);
vi.mock("@/lib/pra-wam/session-token", () => ({ praWamSecret: () => SECRET }));

type Db = { migrated: boolean; photographers: PhotographerRow[]; albums: AlbumRow[]; photos: PhotoRow[]; links: Map<string, string>; stats: { albumId: string; photos: number; hidden: number; coverId: string | null }[] };
const empty = (): Db => ({ migrated: true, photographers: [], albums: [], photos: [], links: new Map(), stats: [] });
let db = empty();
let misses = 0;
let missLimitReached = false;
const calls: string[] = [];
let storageOn = true;
let checkFails: ServiceError | null = null;
let insertFails = false;
let sessions: { data: { id: string; title: string; status: string; startsAt: string; endsAt: string | null; sort: number; kind: string }[]; migrated: boolean } = { data: [], migrated: true };

vi.mock("../../http", async original => ({
  ...(await original<object>()),
  enforceRateLimit: async (_request: Request, scope: string) => { calls.push(`ip:${scope}`); if (scope === "fotografer-salah") { misses++; if (missLimitReached) throw new ServiceError(429, "Terlalu banyak permintaan. Tunggu sepuluh menit sebelum mencoba kembali."); } },
}));
vi.mock("./limit", () => ({ linkLimit: async (scope: string) => { calls.push(`link:${scope}`); } }));
vi.mock("../read", () => ({ allSessionsReal: async () => sessions }));
vi.mock("../settings", () => ({ readMainWamSettings: async () => ({ event: { startDate: "2027-01-05", endDate: "2027-01-08" } }) }));
vi.mock("./storage", async () => {
  const actual = await vi.importActual<typeof import("./storage")>("./storage");
  return {
    ...actual,
    storageReady: () => storageOn,
    uploadAddresses: async (id: string) => ({ besar: `put:${id}:besar`, sedang: `put:${id}:sedang`, kecil: `put:${id}:kecil` }),
    checkUploaded: async (id: string) => { calls.push(`check:${id}`); if (checkFails) throw checkFails; },
    keepUploaded: async (photographerId: string, id: string) => { calls.push(`keep:${id}`); return actual.keysOf(photographerId, id); },
    removeUploads: async (id: string) => { calls.push(`removeUploads:${id}`); },
    removePhotoFiles: async (id: string, kept: (string | null | undefined)[]) => { calls.push(`removeFiles:${id}:${kept.filter(Boolean).length}`); },
    fileAddress: async (key: string | null | undefined, variant: string, download?: string) => (key ? `r2:${key}:${variant}${download ? `:attachment=${download}` : ""}` : null),
  };
});
vi.mock("../momen/storage", () => ({ redirectSeconds: (size: string) => (size === "besar" ? 300 : 3000), viewAddress: async () => null }));
vi.mock("./store", () => {
  const missing = () => !db.migrated;
  return {
    photographerByLink: async (link: string) => { const id = db.links.get(link); return missing() ? null : db.photographers.find(row => row.id === id) ?? null; },
    photographerById: async (id: string) => (missing() ? null : db.photographers.find(row => row.id === id) ?? null),
    listPhotographers: async () => ({ data: missing() ? [] : db.photographers, migrated: !missing() }),
    albumsOf: async (photographerId: string | null) => ({ data: missing() ? [] : db.albums.filter(album => !album.deletedAt && (!photographerId || album.photographerId === photographerId)), migrated: !missing() }),
    albumById: async (id: string) => db.albums.find(album => album.id === id) ?? null,
    albumStats: async () => (missing() ? [] : db.stats),
    countPhotos: async (photographerId: string) => db.photos.filter(photo => photo.photographerId === photographerId && !photo.deletedAt).length,
    ensureAlbum: async (draft: { photographerId: string; key: string; kind: AlbumRow["kind"]; title: string; day: string | null; sortAt: string | null; sessionId: string | null }) => {
      calls.push(`album:${draft.key}`);
      let found = db.albums.find(album => album.photographerId === draft.photographerId && album.key === draft.key);
      if (!found) { found = { id: `album-${db.albums.length + 1}`, photographerId: draft.photographerId, key: draft.key, kind: draft.kind, title: draft.title, day: draft.day, sortAt: draft.sortAt, sessionId: draft.sessionId, hiddenAt: null, deletedAt: null }; db.albums.push(found); }
      return found;
    },
    photoById: async (id: string) => db.photos.find(photo => photo.id === id) ?? null,
    photosByIds: async (ids: string[]) => db.photos.filter(photo => ids.includes(photo.id) && !photo.deletedAt),
    insertPhoto: async (photo: { id: string; photographerId: string; albumId: string; clientId: string; bigKey: string; mediumKey: string; thumbKey: string; size: number; width: number; height: number; takenAt: string }) => {
      if (insertFails) throw new ServiceError(503, "Database belum dapat memproses permintaan.");
      const row: PhotoRow = { ...photo, createdAt: "2027-01-05T03:00:00.000Z", hiddenAt: null, deletedAt: null };
      db.photos.push(row);
      calls.push(`insert:${photo.takenAt}`);
      return row;
    },
    hardDeletePhoto: async (id: string) => { calls.push(`delete:${id}`); db.photos = db.photos.filter(photo => photo.id !== id); },
    touchUpload: async () => undefined,
    listPhotoRows: async (query: { photographerId?: string; albumId?: string; albumIds?: string[]; notAlbumIds?: string[]; includeHidden?: boolean; cursor?: { at: string; id: string } | null; limit: number }) => ({
      // The list is newest capture first when it is paged by a cursor (the store's own order; the other tests keep their insertion order).
      data: db.photos.filter(photo => !photo.deletedAt && (!query.photographerId || photo.photographerId === query.photographerId) && (!query.albumId || photo.albumId === query.albumId) && (!query.albumIds || query.albumIds.includes(photo.albumId)) && !query.notAlbumIds?.includes(photo.albumId) && (query.includeHidden || !photo.hiddenAt)
        && (!query.cursor || photo.takenAt < query.cursor.at || (photo.takenAt === query.cursor.at && photo.id < query.cursor.id))).slice(0, query.limit + 1), migrated: !missing(),
    }),
    isCurrentLink: async (id: string, link: string) => db.links.get(link) === id,
    replaceLink: async (id: string, link: string, madeAt: string, expiresAt?: string | null) => { const row = db.photographers.find(item => item.id === id); if (!row) return false; for (const [key, value] of db.links) if (value === id) db.links.delete(key); db.links.set(link, id); row.revokedAt = null; row.tokenMadeAt = madeAt; row.tokenHint = link.slice(-4); if (expiresAt !== undefined) row.expiresAt = expiresAt; calls.push(`replace:${expiresAt === undefined ? "keep" : expiresAt}`); return true; },
    revokeLink: async (id: string) => { const row = db.photographers.find(item => item.id === id); if (!row) return false; row.revokedAt = "2027-01-05T00:00:00.000Z"; return true; },
    deletePhotographer: async (id: string) => { calls.push(`deletePhotographer:${id}`); db.photographers = db.photographers.filter(row => row.id !== id); },
    insertPhotographer: async (input: { id: string; madeAt: string; name: string; studio: string | null; expiresAt: string | null; link: string; createdBy: string }) => {
      const row: PhotographerRow = { id: input.id, name: input.name, studio: input.studio, tokenHint: input.link.slice(-4), tokenMadeAt: input.madeAt.replace("Z", "+00:00"), expiresAt: input.expiresAt, revokedAt: null, createdBy: input.createdBy, lastUploadAt: null, createdAt: "2027-01-05T00:00:00.000Z" };
      db.photographers.push(row); db.links.set(input.link, row.id); return row;
    },
    updatePhotographer: async () => true, setAlbumHidden: async () => true, setPhotoHidden: async () => true, softDeletePhoto: async () => null, deleteAlbum: async () => ({ found: true, photos: [] }),
  };
});

const portal = await import("./portal");
const gallery = await import("./gallery");
const admin = await import("./admin");
const tokens = await import("./token");
const storage = await import("./storage");

const NOW = new Date("2027-01-06T03:00:00Z");
const request = () => new Request("https://wam.example/api/fotografer/x", { headers: { origin: "https://wam.example" } });
const SESSION = "11111111-1111-4111-8111-111111111111";
const photographer = (over: Partial<PhotographerRow> = {}): PhotographerRow => ({ id: "fg-1", name: "Rina Lensa", studio: "Studio Aksara", tokenHint: "wxyz", tokenMadeAt: "2027-01-01T00:00:00.000Z", expiresAt: null, revokedAt: null, createdBy: "Admin", lastUploadAt: null, createdAt: "2027-01-01T00:00:00.000Z", ...over });
const LINK = tokens.newLink();
const album = (over: Partial<AlbumRow> = {}): AlbumRow => ({ id: "album-1", photographerId: "fg-1", key: "hari:2027-01-05", kind: "hari", title: "Seluruh hari", day: "2027-01-05", sortAt: "2027-01-04T17:00:00.000Z", sessionId: null, hiddenAt: null, deletedAt: null, ...over });
const photo = (over: Partial<PhotoRow> = {}): PhotoRow => ({ id: "33333333-3333-4333-8333-333333333333", photographerId: "fg-1", albumId: "album-1", clientId: "a".repeat(32), bigKey: "k/big.jpg", mediumKey: "k/mid.jpg", thumbKey: "k/thumb.jpg", size: 1_500_000, width: 2560, height: 1707, takenAt: "2027-01-05T02:12:33.000Z", createdAt: "2027-01-05T03:00:00.000Z", hiddenAt: null, deletedAt: null, ...over });
const startInput = { clientId: "a".repeat(32), albumKey: "hari:2027-01-05", takenAt: "2027-01-05T09:12:33+07:00", width: 2560, height: 1707, size: 1_500_000, midSize: 60_000, thumbSize: 12_000 };

beforeEach(() => {
  db = empty(); misses = 0; missLimitReached = false; calls.length = 0; storageOn = true; checkFails = null; insertFails = false;
  sessions = { data: [{ id: SESSION, title: "Pembukaan WAM", status: "terbit", startsAt: "2027-01-05T09:00:00+07:00", endsAt: "2027-01-05T10:00:00+07:00", sort: 1, kind: "sesi" }], migrated: true };
  db.photographers.push(photographer()); db.links.set(LINK, "fg-1");
});

describe("who a link opens", () => {
  it("opens for a good link", async () => {
    expect((await portal.authorizeLink(request(), LINK, NOW)).id).toBe("fg-1");
    expect(misses).toBe(0);
  });

  it.each([
    ["an unknown link", () => `fg_${"Z".repeat(43)}`],
    ["a link of the wrong shape", () => "bukan-tautan"],
    ["an empty link", () => ""],
    ["a path trick", () => "../../admin"],
  ])("answers %s with the one calm 404 and counts it against the network", async (_name, link) => {
    await expect(portal.authorizeLink(request(), link(), NOW)).rejects.toMatchObject({ status: 404, message: "Tautan tidak berlaku." });
    expect(misses).toBe(1);
  });

  it("answers an expired, a revoked and a not-yet-migrated link the same way", async () => {
    db.photographers[0] = photographer({ expiresAt: "2027-01-06T00:00:00.000Z" });
    await expect(portal.authorizeLink(request(), LINK, NOW)).rejects.toMatchObject({ status: 404, message: "Tautan tidak berlaku." });
    db.photographers[0] = photographer({ revokedAt: "2027-01-05T00:00:00.000Z" });
    await expect(portal.authorizeLink(request(), LINK, NOW)).rejects.toMatchObject({ status: 404, message: "Tautan tidak berlaku." });
    db.photographers[0] = photographer(); db.migrated = false;
    await expect(portal.authorizeLink(request(), LINK, NOW)).rejects.toMatchObject({ status: 404, message: "Tautan tidak berlaku." });
    expect(misses).toBe(3);
  });

  it("slows a network that keeps trying wrong links (429)", async () => {
    missLimitReached = true;
    await expect(portal.authorizeLink(request(), "fg_nope", NOW)).rejects.toMatchObject({ status: 429 });
  });

  it("is checked from the request's network first (every call counts)", async () => {
    await portal.authorizeLink(request(), LINK, NOW);
    expect(calls[0]).toBe("ip:fotografer");
  });

  it("serves the page only for a good link and never throws for a bad one", async () => {
    expect((await portal.authorizeLinkForPage(LINK, new Headers(), NOW))?.id).toBe("fg-1");
    expect(await portal.authorizeLinkForPage("fg_nope", new Headers(), NOW)).toBeNull();
    db.migrated = false;
    expect(await portal.authorizeLinkForPage(LINK, new Headers(), NOW)).toBeNull();
  });
});

describe("a link as a secret", () => {
  it("is long, random, and kept only as a hash", () => {
    const first = tokens.newLink(), second = tokens.newLink();
    expect(first).toMatch(/^fg_[A-Za-z0-9_-]{43}$/);
    expect(first).not.toBe(second);
    expect(tokens.hashLink(first)).toMatch(/^[0-9a-f]{64}$/);
    expect(tokens.hashLink(first)).not.toContain(first.slice(3, 20));
    expect(tokens.linkHint(first)).toBe(first.slice(-4));
  });

  it("is worked out from the secret, the photographer and the moment: the same again, another for any other", () => {
    const at = "2027-01-02T03:04:05.678Z", secret = "s".repeat(40);
    const link = tokens.linkFor("fg-1", at, secret)!;
    expect(tokens.looksLikeLink(link)).toBe(true);
    // Postgres writes the same instant its own way.
    expect(tokens.linkFor("fg-1", "2027-01-02T03:04:05.678+00:00", secret)).toBe(link);
    for (const other of [tokens.linkFor("fg-2", at, secret), tokens.linkFor("fg-1", "2027-01-02T03:04:05.679Z", secret), tokens.linkFor("fg-1", at, "t".repeat(40))]) expect(other).not.toBe(link);
    expect(tokens.linkFor("fg-1", at, null)).toBeNull();
    expect(tokens.linkFor("fg-1", "", secret)).toBeNull();
  });

  it("compares two hashes only when both are hashes", () => {
    const hash = tokens.hashLink(LINK);
    expect(tokens.sameHash(hash, hash)).toBe(true);
    expect(tokens.sameHash(hash, tokens.hashLink("fg_other"))).toBe(false);
    expect(tokens.sameHash(hash, "short")).toBe(false);
    expect(tokens.looksLikeLink(LINK)).toBe(true);
    expect(tokens.looksLikeLink("fg_short")).toBe(false);
  });
});

describe("uploading", () => {
  it("starts with three signed addresses and a token that names the sizes", async () => {
    const answer = await portal.startPortalUpload(photographer(), startInput, NOW);
    expect(answer.kind).toBe("unggah");
    if (answer.kind !== "unggah") return;
    expect(answer.uploads.besar).toContain(answer.id);
    expect(answer.token).toMatch(/^\d+\.[0-9a-f]{64}$/);
    expect(calls).toContain("link:fotografer-mulai");
  });

  it("answers a photo it already has with 'selesai', also one the admin deleted (it is not brought back)", async () => {
    const id = storage.photoIdFor("fg-1", startInput.clientId);
    db.photos.push(photo({ id, deletedAt: "2027-01-05T05:00:00.000Z" }));
    expect(await portal.startPortalUpload(photographer(), startInput, NOW)).toEqual({ kind: "selesai", id });
    expect(calls).not.toContain("link:fotografer-mulai");
  });

  it("refuses an album that is not a published session or a day of the event", async () => {
    await expect(portal.startPortalUpload(photographer(), { ...startInput, albumKey: `sesi:${"2".repeat(8)}-2222-4222-8222-222222222222` }, NOW)).rejects.toMatchObject({ status: 422 });
    await expect(portal.startPortalUpload(photographer(), { ...startInput, albumKey: "hari:2027-02-01" }, NOW)).rejects.toMatchObject({ status: 422 });
    sessions.data[0].status = "draf";
    await expect(portal.startPortalUpload(photographer(), { ...startInput, albumKey: `sesi:${SESSION}` }, NOW)).rejects.toMatchObject({ status: 422 });
    sessions.data[0].status = "terbit";
    expect((await portal.startPortalUpload(photographer(), { ...startInput, albumKey: `sesi:${SESSION}` }, NOW)).kind).toBe("unggah");
    expect((await portal.startPortalUpload(photographer(), { ...startInput, albumKey: "umum" }, NOW)).kind).toBe("unggah");
  });

  it("stops at the photo limit of one link", async () => {
    for (let index = 0; index < 5000; index++) db.photos.push(photo({ id: `00000000-0000-4000-8000-${String(index).padStart(12, "0")}`, clientId: String(index).padStart(32, "0") }));
    await expect(portal.startPortalUpload(photographer(), startInput, NOW)).rejects.toMatchObject({ status: 409 });
  });

  it("says storage is not ready, not a broken page", async () => {
    storageOn = false;
    await expect(portal.startPortalUpload(photographer(), startInput, NOW)).rejects.toMatchObject({ status: 503 });
  });

  async function started() {
    const answer = await portal.startPortalUpload(photographer(), startInput, NOW);
    if (answer.kind !== "unggah") throw new Error("expected an upload");
    return { ...startInput, token: answer.token, id: answer.id };
  }

  it("keeps the photo: checks the files, copies them, makes the album, keeps the capture time", async () => {
    const confirm = await started();
    const answer = await portal.confirmPortalUpload(photographer(), confirm, NOW);
    expect(answer.id).toBe(confirm.id);
    expect(db.photos).toHaveLength(1);
    expect(db.photos[0]).toMatchObject({ photographerId: "fg-1", width: 2560, height: 1707, size: 1_500_000, takenAt: "2027-01-05T02:12:33.000Z" });
    expect(db.photos[0].bigKey).toContain("main-wam/fotografer/fg-1/");
    expect(db.photos[0].mediumKey).toMatch(/-sedang\.jpg$/);
    expect(db.photos[0].thumbKey).toMatch(/-kecil\.jpg$/);
    expect(db.albums.map(item => item.key)).toEqual(["hari:2027-01-05"]);
    expect(calls.indexOf(`check:${confirm.id}`)).toBeLessThan(calls.indexOf(`keep:${confirm.id}`));
    expect(calls).toContain(`removeUploads:${confirm.id}`);
  });

  it("files a photo under the day it was taken when no album was chosen, and under Umum outside the event", async () => {
    const send = async (clientId: string, takenAt: string) => {
      const input = { ...startInput, clientId, albumKey: "otomatis", takenAt };
      const answer = await portal.startPortalUpload(photographer(), input, NOW);
      if (answer.kind !== "unggah") throw new Error("expected an upload");
      await portal.confirmPortalUpload(photographer(), { ...input, token: answer.token }, NOW);
      return db.albums.find(item => item.id === db.photos.at(-1)!.albumId)!.key;
    };
    expect(await send("b".repeat(32), "2027-01-05T23:59:00+07:00")).toBe("hari:2027-01-05");
    expect(await send("c".repeat(32), "2027-01-06T00:10:00+07:00")).toBe("hari:2027-01-06");
    expect(await send("d".repeat(32), "2026-12-28T10:00:00+07:00")).toBe("umum");
    // A clock far in the future counts as now, for the album too.
    expect(await send("e".repeat(32), "2030-01-01T00:00:00+07:00")).toBe("hari:2027-01-06");
  });

  it("refuses a token that was not made for these sizes, or is not a token at all", async () => {
    const confirm = await started();
    await expect(portal.confirmPortalUpload(photographer(), { ...confirm, size: confirm.size + 1 }, NOW)).rejects.toMatchObject({ status: 403 });
    await expect(portal.confirmPortalUpload(photographer(), { ...confirm, token: `${Math.floor(NOW.getTime() / 1000) + 600}.${"0".repeat(64)}` }, NOW)).rejects.toMatchObject({ status: 403 });
    // A token for another photographer's id never opens this one's photo.
    await expect(portal.confirmPortalUpload(photographer({ id: "fg-2" }), confirm, NOW)).rejects.toMatchObject({ status: 403 });
    expect(db.photos).toHaveLength(0);
  });

  it("refuses an expired token", async () => {
    const confirm = await started();
    await expect(portal.confirmPortalUpload(photographer(), confirm, new Date(NOW.getTime() + 16 * 60_000))).rejects.toMatchObject({ status: 403 });
  });

  it("keeps a photo confirmed twice once", async () => {
    const confirm = await started();
    await portal.confirmPortalUpload(photographer(), confirm, NOW);
    await portal.confirmPortalUpload(photographer(), confirm, NOW);
    expect(db.photos).toHaveLength(1);
    expect(calls.filter(call => call.startsWith("keep:"))).toHaveLength(1);
  });

  it("keeps nothing when the files are not what was agreed", async () => {
    const confirm = await started();
    checkFails = new ServiceError(422, "Ukuran berkas tidak sesuai. Coba unggah ulang.");
    await expect(portal.confirmPortalUpload(photographer(), confirm, NOW)).rejects.toMatchObject({ status: 422 });
    expect(db.photos).toHaveLength(0);
    expect(calls.some(call => call.startsWith("keep:"))).toBe(false);
  });

  it("takes the copied files away again when the row cannot be kept", async () => {
    const confirm = await started();
    insertFails = true;
    await expect(portal.confirmPortalUpload(photographer(), confirm, NOW)).rejects.toMatchObject({ status: 503 });
    expect(calls).toContain(`removeFiles:${confirm.id}:3`);
    expect(db.photos).toHaveLength(0);
  });

  it("keeps a capture time that is in the future as now (a wrong clock), not as it says", async () => {
    const confirm = await started();
    await portal.confirmPortalUpload(photographer(), { ...confirm, takenAt: "2030-01-01T00:00:00+07:00" }, NOW);
    expect(db.photos[0].takenAt).toBe(NOW.toISOString());
  });
});

describe("a photographer's own photos", () => {
  it("lists only theirs, with every album's count", async () => {
    db.albums.push(album(), album({ id: "album-2", photographerId: "fg-2", key: "umum", kind: "umum", day: null }));
    db.photos.push(photo(), photo({ id: "44444444-4444-4444-8444-444444444444", photographerId: "fg-2", albumId: "album-2" }));
    db.stats = [{ albumId: "album-1", photos: 1, hidden: 0, coverId: null }, { albumId: "album-2", photos: 1, hidden: 0, coverId: null }];
    const page = await portal.ownPhotos(photographer(), {});
    expect(page.items.map(item => item.id)).toEqual(["33333333-3333-4333-8333-333333333333"]);
    expect(page.counts).toEqual([{ key: "hari:2027-01-05", kind: "hari", title: "Seluruh hari", photos: 1 }]);
    expect(page.items[0].urls.tile).toContain("thumb.jpg");
  });

  it("shows hidden photos to their own photographer (it is their work)", async () => {
    db.albums.push(album());
    db.photos.push(photo({ hiddenAt: "2027-01-05T04:00:00.000Z" }));
    expect((await portal.ownPhotos(photographer(), {})).items).toHaveLength(1);
  });

  it("refuses a cursor that is not its own, and answers nothing for an album that does not exist", async () => {
    await expect(portal.ownPhotos(photographer(), { before: "x~y~z" })).rejects.toMatchObject({ status: 422 });
    expect((await portal.ownPhotos(photographer(), { album: "umum" })).items).toEqual([]);
  });

  it("deletes one of their own, files and row; never someone else's, never an unknown one", async () => {
    db.albums.push(album());
    db.photos.push(photo(), photo({ id: "44444444-4444-4444-8444-444444444444", photographerId: "fg-2" }));
    await portal.deleteOwnPhoto(photographer(), "33333333-3333-4333-8333-333333333333");
    expect(db.photos.map(row => row.id)).toEqual(["44444444-4444-4444-8444-444444444444"]);
    expect(calls).toContain("removeFiles:33333333-3333-4333-8333-333333333333:3");
    await expect(portal.deleteOwnPhoto(photographer(), "44444444-4444-4444-8444-444444444444")).rejects.toMatchObject({ status: 404 });
    await expect(portal.deleteOwnPhoto(photographer(), "55555555-5555-4555-8555-555555555555")).rejects.toMatchObject({ status: 404 });
    expect(db.photos).toHaveLength(1);
  });
});

describe("what a participant may see", () => {
  beforeEach(() => {
    db.albums.push(album(), album({ id: "album-2", key: "umum", kind: "umum", day: null, sortAt: null }), album({ id: "album-3", key: `sesi:${SESSION}`, kind: "sesi", title: "Pembukaan WAM", hiddenAt: "2027-01-05T05:00:00.000Z" }));
    db.photos.push(photo(), photo({ id: "44444444-4444-4444-8444-444444444444", hiddenAt: "2027-01-05T04:00:00.000Z" }), photo({ id: "55555555-5555-4555-8555-555555555555", albumId: "album-3" }));
    db.stats = [{ albumId: "album-1", photos: 1, hidden: 1, coverId: "33333333-3333-4333-8333-333333333333" }, { albumId: "album-3", photos: 1, hidden: 0, coverId: "55555555-5555-4555-8555-555555555555" }];
  });

  it("lists albums that are shown and have a shown photo: not a hidden album, not an empty one", async () => {
    const answer = await gallery.appAlbums();
    expect(answer.migrated).toBe(true);
    expect(answer.albums.map(item => item.id)).toEqual(["album-1"]);
    expect(answer.albums[0]).toMatchObject({ photos: 1, photographer: { name: "Rina Lensa", label: "Studio Aksara" } });
    expect(answer.albums[0].cover).toContain("thumb.jpg");
  });

  it("pages a shown album without its hidden photos, with an item model ready for a ZIP", async () => {
    const page = await gallery.appAlbumPage("album-1".replace("album-1", "00000000-0000-4000-8000-000000000001"), null).catch(error => error);
    expect(page).toMatchObject({ status: 404 });
    db.albums[0].id = "00000000-0000-4000-8000-000000000001";
    for (const row of db.photos) if (row.albumId === "album-1") row.albumId = db.albums[0].id;
    db.stats[0].albumId = db.albums[0].id;
    const shown = await gallery.appAlbumPage(db.albums[0].id, null);
    expect(shown.items.map(item => item.id)).toEqual(["33333333-3333-4333-8333-333333333333"]);
    expect(shown.items[0]).toMatchObject({
      fileName: "wam-2026_20270105-091233.jpg", width: 2560, height: 1707, takenAt: "2027-01-05T02:12:33.000Z",
      album: { title: "Seluruh hari" }, photographer: { name: "Rina Lensa", label: "Studio Aksara" },
      urls: { view: "/api/wam/acara/fotografer/foto/33333333-3333-4333-8333-333333333333/berkas?ukuran=besar", download: "/api/wam/acara/fotografer/foto/33333333-3333-4333-8333-333333333333/berkas?ukuran=besar&unduh=1" },
    });
    expect(shown.total).toBe(1);
  });

  it("lists the ids of a shown album for Pilih semua and Unduh semua: id, capture time and size only, never an address, hidden photos left out", async () => {
    const albumId = "00000000-0000-4000-8000-000000000001";
    db.albums[0].id = albumId;
    for (const row of db.photos) if (row.albumId === "album-1") row.albumId = albumId;
    db.stats[0].albumId = albumId;
    const list = await gallery.appAlbumIds(albumId, null);
    expect(list).toEqual({ items: [{ id: "33333333-3333-4333-8333-333333333333", takenAt: "2027-01-05T02:12:33.000Z", bytes: 1_500_000 }], next: null, total: 1, migrated: true });
    expect(JSON.stringify(list)).not.toContain("k/");
  });

  it("one album's id stands for its source's shown albums of the same session or day; 'fotografer' and 'tim' never mix (2 Jan 2027)", async () => {
    const mine = "00000000-0000-4000-8000-000000000001", second = "00000000-0000-4000-8000-000000000002", team = "00000000-0000-4000-8000-000000000004", hiddenPlace = "00000000-0000-4000-8000-000000000005", general = "00000000-0000-4000-8000-000000000006", hiddenTeam = "00000000-0000-4000-8000-000000000007";
    db.photographers.push(photographer({ id: "fg-2", name: "Bimo Kamera", studio: null }), photographer({ id: TEAM_ID, name: "Tim WAM", studio: null }));
    db.albums = [album({ id: mine }), album({ id: second, photographerId: "fg-2" }), album({ id: team, photographerId: TEAM_ID }), album({ id: hiddenPlace, photographerId: "fg-3", hiddenAt: "2027-01-05T05:00:00.000Z" }),
      album({ id: general, key: "umum", kind: "umum", day: null }), album({ id: hiddenTeam, photographerId: TEAM_ID, key: "umum", kind: "umum", day: null, hiddenAt: "2027-01-05T05:00:00.000Z" })];
    db.photos = db.albums.map((row, index) => photo({ id: `00000000-0000-4000-8f02-00000000000${index + 1}`, albumId: row.id, photographerId: row.photographerId }));
    db.stats = db.albums.map(row => ({ albumId: row.id, photos: 1, hidden: 0, coverId: null }));
    const ids = (page: { items: { id: string }[] }) => page.items.map(item => item.id.slice(-1));
    for (const [scope, expected] of [[mine, ["1", "2"]], [second, ["1", "2"]], [team, ["3"]], ["fotografer", ["1", "2", "5"]], ["tim", ["3"]], ["semua", ["1", "2", "3", "5"]]] as const) {
      const page = await gallery.appAlbumPage(scope, null);
      expect(ids(page)).toEqual(expected);
      expect(page.total).toBe(expected.length);
      expect(await gallery.appAlbumIds(scope, null)).toMatchObject({ total: expected.length, next: null });
      expect(ids(await gallery.appAlbumIds(scope, null))).toEqual(expected);
    }
    await expect(gallery.appAlbumPage(hiddenTeam, null)).rejects.toMatchObject({ status: 404 });
  });

  it("pages that id list by the album's own cursor (500 a page) and carries the total on the first page only", async () => {
    const albumId = "00000000-0000-4000-8000-000000000001";
    db.albums[0].id = albumId;
    db.photos.length = 0;
    for (let n = 0; n < 503; n++) db.photos.push(photo({ id: `00000000-0000-4000-8f02-${String(n).padStart(12, "0")}`, albumId, takenAt: new Date(Date.UTC(2027, 0, 5, 3, 0, 0) - n * 1000).toISOString() }));
    db.stats = [{ albumId, photos: 503, hidden: 0, coverId: null }];
    const first = await gallery.appAlbumIds(albumId, null);
    expect(first.items).toHaveLength(500);
    expect(first.total).toBe(503);
    expect(first.next).toMatch(/^f~/);
    const second = await gallery.appAlbumIds(albumId, first.next);
    expect(second.items).toHaveLength(3);
    expect(second.next).toBeNull();
    expect(second.total).toBeNull();
    expect(new Set([...first.items, ...second.items].map(item => item.id)).size).toBe(503);
    await expect(gallery.appAlbumIds(albumId, "x~y~z")).rejects.toMatchObject({ status: 422 });
  });

  it("answers 404 for the id list of a hidden album, an unknown one and a malformed id, like the grid does", async () => {
    db.albums[2].id = "00000000-0000-4000-8000-000000000003";
    await expect(gallery.appAlbumIds("00000000-0000-4000-8000-000000000003", null)).rejects.toMatchObject({ status: 404 });
    await expect(gallery.appAlbumIds("00000000-0000-4000-8000-0000000000ff", null)).rejects.toMatchObject({ status: 404 });
    await expect(gallery.appAlbumIds("zzz", null)).rejects.toMatchObject({ status: 404 });
  });

  it("answers 404 for a hidden album, an unknown one and a malformed id", async () => {
    db.albums[2].id = "00000000-0000-4000-8000-000000000003";
    await expect(gallery.appAlbumPage("00000000-0000-4000-8000-000000000003", null)).rejects.toMatchObject({ status: 404 });
    await expect(gallery.appAlbumPage("00000000-0000-4000-8000-0000000000ff", null)).rejects.toMatchObject({ status: 404 });
    await expect(gallery.appAlbumPage("zzz", null)).rejects.toMatchObject({ status: 404 });
  });

  it("opens a file only of a shown photo in a shown album; a download is the 2560 px copy under a plain name", async () => {
    const shown = await gallery.appPhotoAddress("33333333-3333-4333-8333-333333333333", "kecil");
    expect(shown.address).toContain("thumb.jpg");
    const download = await gallery.appPhotoAddress("33333333-3333-4333-8333-333333333333", "kecil", { download: true });
    expect(download.address).toContain("big.jpg");
    expect(download.address).toContain("attachment=wam-2026_20270105-091233.jpg");
    await expect(gallery.appPhotoAddress("44444444-4444-4444-8444-444444444444", "besar")).rejects.toMatchObject({ status: 404 }); // hidden photo
    await expect(gallery.appPhotoAddress("55555555-5555-4555-8555-555555555555", "besar")).rejects.toMatchObject({ status: 404 }); // hidden album
    await expect(gallery.appPhotoAddress("66666666-6666-4666-8666-666666666666", "besar")).rejects.toMatchObject({ status: 404 }); // unknown
    db.photos[0].deletedAt = "2027-01-05T06:00:00.000Z";
    await expect(gallery.appPhotoAddress("33333333-3333-4333-8333-333333333333", "besar")).rejects.toMatchObject({ status: 404 }); // deleted
  });

  it("keeps showing the photos of a photographer whose link was revoked (the link only stops uploads)", async () => {
    db.photographers[0].revokedAt = "2027-01-05T00:00:00.000Z";
    expect((await gallery.appAlbums()).albums).toHaveLength(1);
  });

  it("parses a variant, 2560 px unless asked for less", () => {
    expect(gallery.parseVariant("kecil")).toBe("kecil");
    expect(gallery.parseVariant("sedang")).toBe("sedang");
    expect(gallery.parseVariant("apa-saja")).toBe("besar");
    expect(gallery.parseVariant(null)).toBe("besar");
  });
});

describe("before the migration", () => {
  beforeEach(() => { db.migrated = false; });

  it("lists no albums and says the tables are not there yet (the Galeri tab says 'menunggu pembaruan sistem')", async () => {
    expect(await gallery.appAlbums()).toEqual({ albums: [], migrated: false });
    expect(await gallery.appAlbumPage("semua", null)).toMatchObject({ items: [], next: null, migrated: false });
  });

  it("answers the admin with an empty board that says so", async () => {
    expect(await admin.adminFotografer()).toMatchObject({ migrated: false, photographers: [] });
  });

  it("gives the portal nothing to open", async () => {
    await expect(portal.authorizeLink(request(), LINK, NOW)).rejects.toMatchObject({ status: 404 });
  });
});

describe("the admin's links", () => {
  it("gives the same working link again at any time, and only the newest one", async () => {
    const made = await admin.createPhotographer({ name: "Bimo", studio: null, expiresAt: null }, "Admin Contoh", "https://wam.example");
    expect(await admin.currentLink(made.id, "https://wam.example", NOW)).toEqual({ link: made.link, address: made.address });
    expect((await portal.authorizeLink(request(), made.link, NOW)).id).toBe(made.id);
    const renewed = await admin.newLinkFor(made.id, "https://wam.example", undefined, NOW);
    expect(renewed.link).not.toBe(made.link);
    expect((await admin.currentLink(made.id, "https://wam.example", NOW)).link).toBe(renewed.link);
    await expect(portal.authorizeLink(request(), made.link, NOW)).rejects.toMatchObject({ status: 404 });
  });

  it("does not hand out a link that is revoked, expired, unknown, or random from before (that one still works)", async () => {
    // fg-1's LINK is a random one, like every link made before 2 Jan 2027.
    await expect(admin.currentLink("fg-1", "https://wam.example", NOW)).rejects.toMatchObject({ status: 409, message: expect.stringContaining("masih berlaku") });
    expect((await portal.authorizeLink(request(), LINK, NOW)).id).toBe("fg-1");
    const made = await admin.createPhotographer({ name: "Bimo", studio: null, expiresAt: "2027-01-06T00:00:00.000Z" }, "Admin", "https://wam.example");
    await expect(admin.currentLink(made.id, "https://wam.example", NOW)).rejects.toMatchObject({ status: 409 });
    await admin.newLinkFor(made.id, "https://wam.example", null, NOW);
    await admin.revoke(made.id);
    await expect(admin.currentLink(made.id, "https://wam.example", NOW)).rejects.toMatchObject({ status: 409 });
    await expect(admin.currentLink("fg-9", "https://wam.example", NOW)).rejects.toMatchObject({ status: 404 });
  });

  it("never gives a link to Tim WAM's entry; its uploads can be stopped and opened again", async () => {
    db.photographers.push(photographer({ id: TEAM_ID, name: "Tim WAM" }));
    await expect(admin.currentLink(TEAM_ID, "https://wam.example", NOW)).rejects.toMatchObject({ status: 404 });
    await expect(admin.newLinkFor(TEAM_ID, "https://wam.example", undefined, NOW)).rejects.toMatchObject({ status: 404 });
    await admin.revoke(TEAM_ID);
    await admin.reopenTeam();
    expect(db.photographers.at(-1)!.revokedAt).toBeNull();
  });

  it("makes a photographer and gives the link once, as an address under /wam2026/fotografer", async () => {
    const made = await admin.createPhotographer({ name: "Bimo", studio: null, expiresAt: null }, "Admin Contoh", "https://wam.example");
    expect(made.address).toBe(`https://wam.example/wam2026/fotografer/${made.link}`);
    expect(made.link).toMatch(/^fg_/);
    expect(db.links.get(made.link)).toBe(made.id);
    const board = await admin.adminFotografer();
    expect(JSON.stringify(board)).not.toContain(made.link);
    expect(board.photographers.find(row => row.id === made.id)).toMatchObject({ name: "Bimo", status: "aktif" });
  });

  it("stops the old link when a new one is made, and revives a revoked photographer", async () => {
    db.photographers[0] = photographer({ revokedAt: "2027-01-05T00:00:00.000Z" });
    const renewed = await admin.newLinkFor("fg-1", "https://wam.example", undefined, NOW);
    expect(db.links.has(LINK)).toBe(false);
    expect(db.links.get(renewed.link)).toBe("fg-1");
    expect(db.photographers[0].revokedAt).toBeNull();
  });

  it("clears a passed expiry when a new link is made without a new one, and keeps a future one", async () => {
    db.photographers[0] = photographer({ expiresAt: "2027-01-01T00:00:00.000Z" });
    await admin.newLinkFor("fg-1", "https://wam.example", undefined, NOW);
    expect(calls).toContain("replace:null");
    db.photographers[0] = photographer({ expiresAt: "2027-02-01T00:00:00.000Z" });
    await admin.newLinkFor("fg-1", "https://wam.example", undefined, NOW);
    expect(calls).toContain("replace:keep");
    await admin.newLinkFor("fg-1", "https://wam.example", "2027-01-09T23:59:00+07:00", NOW);
    expect(calls).toContain("replace:2027-01-09T23:59:00+07:00");
  });

  it("revokes a link, and says 404 for a photographer that is not there", async () => {
    await admin.revoke("fg-1");
    expect(db.photographers[0].revokedAt).not.toBeNull();
    await expect(admin.revoke("fg-9")).rejects.toMatchObject({ status: 404 });
    await expect(admin.newLinkFor("fg-9", "https://wam.example")).rejects.toMatchObject({ status: 404 });
  });

  it("removes a photographer only when no photo is left", async () => {
    db.albums.push(album()); db.photos.push(photo());
    await expect(admin.removePhotographer("fg-1")).rejects.toMatchObject({ status: 409 });
    db.photos = [];
    await admin.removePhotographer("fg-1");
    expect(db.photographers).toHaveLength(0);
  });

  it("counts a photographer's photos and albums for the board", async () => {
    db.albums.push(album());
    db.stats = [{ albumId: "album-1", photos: 3, hidden: 2, coverId: null }];
    const board = await admin.adminFotografer(NOW);
    expect(board.photographers[0]).toMatchObject({ photos: 5, hiddenPhotos: 2, status: "aktif" });
    expect(board.photographers[0].albums[0]).toMatchObject({ photos: 3, hidden: 2 });
  });
});
