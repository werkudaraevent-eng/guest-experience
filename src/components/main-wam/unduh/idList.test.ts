import { beforeEach, describe, expect, it, vi } from "vitest";
import type { IdPage } from "@/lib/main-wam/unduh/ids";
import { DownloadFailure } from "@/lib/main-wam/unduh/run";

/* Reading the light id list of a whole tab or album (keputusan 46): page after page by cursor, up to the cap, with the failures in words. */

let pages: Record<string, IdPage | Error> = {};
const request = vi.fn(async (url: string, _init?: unknown) => { void _init; const page = pages[url]; if (!page) throw new Error(`unexpected ${url}`); if (page instanceof Error) throw page; return { data: page, message: "" }; });
vi.mock("@/components/pra-wam/api", () => ({ praWamRequest: (url: string, init?: unknown) => request(url, init as never) }));

const { loadAllIds } = await import("./idList");
const source = { page: (cursor?: string) => `/ids${cursor ? `?c=${cursor}` : ""}`, fileUrl: (id: string) => `/file/${id}`, kind: "fotografer" as const };
const rows = (from: number, count: number) => Array.from({ length: count }, (_, n) => ({ id: `id${from + n}`, takenAt: "2027-01-05T03:00:00Z", bytes: 1000 + n }));
beforeEach(() => { request.mockClear(); pages = {}; });

describe("loadAllIds", () => {
  it("follows the cursor page after page and answers download items with their file address, kind and size", async () => {
    pages = { "/ids": { items: rows(0, 3), next: "a", total: 5, migrated: true }, "/ids?c=a": { items: rows(3, 2), next: null, total: null, migrated: true } };
    const result = await loadAllIds(source);
    expect(result.items.map(item => item.id)).toEqual(["id0", "id1", "id2", "id3", "id4"]);
    expect(result.items[0]).toEqual({ id: "id0", takenAt: "2027-01-05T03:00:00Z", url: "/file/id0", bytes: 1000, kind: "fotografer" });
    expect(result).toMatchObject({ truncated: false, total: 5 });
    expect(request.mock.calls.map(call => call[0])).toEqual(["/ids", "/ids?c=a"]);
  });

  it("stops at the cap and says the rest was left out", async () => {
    pages = { "/ids": { items: rows(0, 4), next: "a", total: 10, migrated: true }, "/ids?c=a": { items: rows(4, 4), next: "b", total: null, migrated: true } };
    const result = await loadAllIds(source, undefined, 6);
    expect(result.items).toHaveLength(6);
    expect(result.truncated).toBe(true);
    expect(request).toHaveBeenCalledTimes(2);
  });

  it("is an empty list for a scope with nothing", async () => {
    pages = { "/ids": { items: [], next: null, total: 0, migrated: true } };
    expect(await loadAllIds(source)).toEqual({ items: [], truncated: false, total: 0 });
  });

  it("turns a request that failed into the words the sheet uses: no connection, signed out, busy; anything else is passed on", async () => {
    const failure = (status?: number) => Object.assign(new Error("x"), { name: "PraWamApiError", status });
    for (const [error, kind] of [[failure(undefined), "offline"], [failure(401), "login"], [failure(503), "server"], [failure(429), "server"]] as const) {
      pages = { "/ids": error };
      await expect(loadAllIds(source)).rejects.toMatchObject({ kind });
      await expect(loadAllIds(source)).rejects.toBeInstanceOf(DownloadFailure);
    }
    pages = { "/ids": failure(404) };
    await expect(loadAllIds(source)).rejects.not.toBeInstanceOf(DownloadFailure);
  });

  it("stops at an abort between pages", async () => {
    pages = { "/ids": { items: rows(0, 1), next: "a", total: 2, migrated: true } };
    const controller = new AbortController();
    request.mockImplementationOnce(async url => { controller.abort(); return { data: pages[url as string] as IdPage, message: "" }; });
    await expect(loadAllIds(source, controller.signal)).rejects.toBeTruthy();
  });
});
