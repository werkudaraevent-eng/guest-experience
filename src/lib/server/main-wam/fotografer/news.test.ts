import { beforeEach, describe, expect, it, vi } from "vitest";
import { TEAM_ID } from "@/lib/main-wam/fotografer/album";
import { parsePhotographerSeen, photographerSeenCookie } from "@/lib/main-wam/fotografer/seen";

/* Momen's line about the photographers' new photos: what counts, for whom, and how often the database is asked. */

const album = (id: string, photographerId: string, hiddenAt: string | null = null) => ({ id, photographerId, hiddenAt, deletedAt: null });
let albums: ReturnType<typeof album>[] = [];
let photos: { id: string; albumId: string; thumbKey: string; createdAt: string }[] = [];
const latest = vi.fn(async (out: string[], limit: number) => photos.filter(photo => !out.includes(photo.albumId)).slice(0, limit));
vi.mock("./store", () => ({ albumsOf: async () => ({ data: albums, migrated: true }), latestPhotoRows: (out: string[], limit: number) => latest(out, limit) }));
vi.mock("./storage", () => ({ storageReady: () => true, fileAddress: async (key: string) => `https://r2/${key}` }));

const { photographerNews } = await import("./news");

const at = (minute: number) => new Date(Date.UTC(2027, 0, 5, 3, 0) + minute * 60_000).toISOString();
const row = (n: number, albumId: string) => ({ id: `p${n}`, albumId, thumbKey: `k${n}`, createdAt: at(n) });
beforeEach(() => {
  latest.mockClear();
  albums = [album("a", "rina"), album("t", TEAM_ID), album("h", "rina", at(0))];
  photos = [row(5, "t"), row(4, "a"), row(3, "h"), row(2, "a"), row(1, "a")];
});

describe("photographerNews", () => {
  it("counts the photographers' shown photos only: none of the team's, none of a hidden album", async () => {
    expect(await photographerNews(0)).toEqual({ count: 3, more: false, thumbs: ["https://r2/k4", "https://r2/k2", "https://r2/k1"], newest: at(4) });
  });

  it("counts from when this phone last looked, and is null when nothing came since", async () => {
    expect(await photographerNews(Date.parse(at(1)))).toMatchObject({ count: 2, newest: at(4) });
    expect(await photographerNews(Date.parse(at(4)))).toBeNull();
    expect(latest).toHaveBeenCalledTimes(1); // one answer for everyone
  });

  it("stops counting at 99", async () => {
    photos = Array.from({ length: 300 }, (_, index) => row(400 - index, "a"));
    expect(await photographerNews(0)).toMatchObject({ count: 99, more: true, thumbs: { length: 3 } });
  });

  it("does not ask for photos when no photographer has an album", async () => {
    albums = [album("t", TEAM_ID)];
    expect(await photographerNews(0)).toBeNull();
    expect(latest).not.toHaveBeenCalled();
  });
});

describe("the mark on the phone", () => {
  it("reads back what it wrote, and anything else as never", () => {
    const cookie = photographerSeenCookie(1_799_118_000_123.7, true);
    expect(cookie).toMatch(/^mw_foto_fotografer=1799118000123; Path=\/; Max-Age=\d+; SameSite=Lax; Secure$/);
    expect(parsePhotographerSeen("1799118000123")).toBe(1799118000123);
    for (const raw of [undefined, null, "", "abc", "-1", "1e13", "99999999999999999"]) expect(parsePhotographerSeen(raw)).toBe(0);
  });
});
