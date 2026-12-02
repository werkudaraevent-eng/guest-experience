import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DownloadFailure } from "@/lib/main-wam/unduh/run";
import { readExifTime } from "@/lib/main-wam/fotografer/exif";

/*
 * The browser's side of a download (keputusan 46): fetching a photo directly and, only when the storage will not let the page read it, through
 * the app's own address; the share sheet, the file picker, the wake lock; which way a download is saved here; and one photo's save with its
 * capture time written in, on an iPhone (share sheet, a second tap when iOS wants one) and everywhere else (a download).
 */

const saveFile = vi.fn();
vi.mock("@/components/main-wam/momen/saveFile", async () => ({ ...(await vi.importActual<object>("@/components/main-wam/momen/saveFile")), saveFile: (...args: unknown[]) => saveFile(...args) }));
const { fetchPhotoBytes, resetFetchMemory, defaultSaveMode, shareFile, pickSave, createWakeLock, downloadBlob } = await import("./browser");
const { preparePhoto, deliverPhoto } = await import("./savePhoto");

const signal = () => new AbortController().signal;
const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0, 0xff, 0xdb, 0x00, 0x04, 0x01, 0x02, 0xff, 0xda, 0x00, 0x04, 0x00, 0x00, 0x11, 0x22, 0x33, 0xff, 0xd9]);
const ok = () => new Response(jpeg);
const answer = (status: number) => new Response("x", { status });

beforeEach(() => { resetFetchMemory(); saveFile.mockClear(); });
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe("fetching a photo's bytes", () => {
  it("goes straight to the address it was given and never touches the server copy when that works", async () => {
    const fetched: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (url: string) => { fetched.push(url); return ok(); }));
    expect(await fetchPhotoBytes({ url: "/api/x/berkas?unduh=1" }, signal())).toEqual(jpeg);
    expect(fetched).toEqual(["/api/x/berkas?unduh=1"]);
  });

  it("tries our own copy (&salin=1) when the page was not let read the storage (a TypeError: CORS), and returns that", async () => {
    const fetched: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (url: string) => { fetched.push(url); if (!url.includes("salin")) throw new TypeError("Failed to fetch"); return ok(); }));
    expect(await fetchPhotoBytes({ url: "/api/x/berkas?unduh=1" }, signal())).toEqual(jpeg);
    expect(fetched).toEqual(["/api/x/berkas?unduh=1", "/api/x/berkas?unduh=1&salin=1"]);
  });

  it("after three photos the storage would not give, goes to the copy first (no wasted request per photo), and a good direct read forgets the doubt", async () => {
    const fetched: string[] = [];
    let blocked = true;
    vi.stubGlobal("fetch", vi.fn(async (url: string) => { fetched.push(url); if (blocked && !url.includes("salin")) throw new TypeError("Failed to fetch"); return ok(); }));
    for (let n = 0; n < 3; n++) await fetchPhotoBytes({ url: `/p/${n}?unduh=1` }, signal());
    fetched.length = 0;
    await fetchPhotoBytes({ url: "/p/4?unduh=1" }, signal());
    expect(fetched).toEqual(["/p/4?unduh=1&salin=1"]);
    resetFetchMemory();
    blocked = false; fetched.length = 0;
    await fetchPhotoBytes({ url: "/p/5?unduh=1" }, signal());
    expect(fetched).toEqual(["/p/5?unduh=1"]);
  });

  it("does not blame the storage for an answer: 401 is signed out, 404 and 410 are gone, 429 and 5xx are busy, the rest is other", async () => {
    const kinds: [number, string][] = [[401, "login"], [404, "gone"], [410, "gone"], [429, "server"], [503, "server"], [403, "lain"]];
    for (const [status, kind] of kinds) {
      vi.stubGlobal("fetch", vi.fn(async () => answer(status)));
      resetFetchMemory();
      await expect(fetchPhotoBytes({ url: "/p/1" }, signal()), String(status)).rejects.toMatchObject({ name: "DownloadFailure", kind });
    }
    expect(DownloadFailure).toBeTruthy();
  });

  it("leaves a network that did not answer to the caller when the copy fails too, and an abort is never retried", async () => {
    const fetched: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (url: string) => { fetched.push(url); throw new TypeError("Failed to fetch"); }));
    await expect(fetchPhotoBytes({ url: "/p/1?unduh=1" }, signal())).rejects.toBeInstanceOf(TypeError);
    expect(fetched).toHaveLength(2);
    fetched.length = 0;
    const controller = new AbortController();
    controller.abort();
    vi.stubGlobal("fetch", vi.fn(async (url: string) => { fetched.push(url); throw new DOMException("aborted", "AbortError"); }));
    await expect(fetchPhotoBytes({ url: "/p/2" }, controller.signal)).rejects.toBeTruthy();
    expect(fetched).toHaveLength(1);
  });

  it("does not try the copy when the browser knows it is offline", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("Failed to fetch"); }));
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    await expect(fetchPhotoBytes({ url: "/p/1" }, signal())).rejects.toBeInstanceOf(TypeError);
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});

describe("how a download is saved here", () => {
  const userAgent = (value: string, extra: Record<string, unknown> = {}) => vi.stubGlobal("navigator", { userAgent: value, platform: "", maxTouchPoints: 0, onLine: true, ...extra });

  it("an iPhone or iPad taps per file (ketuk); an iPad that says it is a Mac too", () => {
    userAgent("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)");
    expect(defaultSaveMode(7, true)).toBe("ketuk");
    userAgent("Mozilla/5.0 (Macintosh)", { platform: "MacIntel", maxTouchPoints: 5 });
    expect(defaultSaveMode(1, true)).toBe("ketuk");
  });

  it("desktop Chrome and Edge stream one file into a chosen place, only for a single part and only while the tap is fresh; everything else downloads part after part", () => {
    userAgent("Mozilla/5.0 (Windows NT 10.0) Chrome/130");
    expect(defaultSaveMode(1, true)).toBe("auto");
    vi.stubGlobal("showSaveFilePicker", () => undefined);
    (window as unknown as { showSaveFilePicker: unknown }).showSaveFilePicker = () => undefined;
    expect(defaultSaveMode(1, true)).toBe("pilih");
    expect(defaultSaveMode(1, false)).toBe("auto");
    expect(defaultSaveMode(3, true)).toBe("auto");
    delete (window as unknown as { showSaveFilePicker?: unknown }).showSaveFilePicker;
  });

  it("an Android phone downloads part after part", () => {
    userAgent("Mozilla/5.0 (Linux; Android 14; Pixel 9 Pro) Chrome/130 Mobile");
    expect(defaultSaveMode(5, true)).toBe("auto");
  });
});

describe("the share sheet, the file picker and the wake lock", () => {
  const file = () => new File([jpeg], "a.jpg", { type: "image/jpeg" });

  it("shares a file, tells a closed sheet from a saved one, and refuses when files cannot be shared here", async () => {
    vi.stubGlobal("navigator", { canShare: () => true, share: vi.fn(async () => undefined) });
    expect(await shareFile(file())).toBe("dibagikan");
    vi.stubGlobal("navigator", { canShare: () => true, share: vi.fn(async () => { throw new DOMException("closed", "AbortError"); }) });
    expect(await shareFile(file())).toBe("dibatalkan");
    vi.stubGlobal("navigator", { canShare: () => true, share: vi.fn(async () => { throw new DOMException("no", "NotAllowedError"); }) });
    await expect(shareFile(file())).rejects.toMatchObject({ name: "NotAllowedError" });
    vi.stubGlobal("navigator", { canShare: () => false, share: vi.fn() });
    await expect(shareFile(file())).rejects.toThrow();
    vi.stubGlobal("navigator", {});
    await expect(shareFile(file())).rejects.toThrow();
  });

  it("asks where to save a ZIP and streams into the file; a closed dialog is null, not an error; no picker is an error (the plain download is used)", async () => {
    const written: Uint8Array[] = [];
    const writable = { write: vi.fn(async (chunk: Uint8Array) => { written.push(chunk); }), close: vi.fn(async () => undefined), abort: vi.fn(async () => undefined) };
    const open = vi.fn(async () => ({ createWritable: async () => writable }));
    (window as unknown as { showSaveFilePicker: unknown }).showSaveFilePicker = open;
    const picked = await pickSave("WAM-2026_Fotoku.zip");
    expect(open).toHaveBeenCalledWith(expect.objectContaining({ suggestedName: "WAM-2026_Fotoku.zip", types: [{ description: "ZIP", accept: { "application/zip": [".zip"] } }] }));
    await picked!.write(new Uint8Array([1, 2]));
    await picked!.close();
    expect(written).toEqual([new Uint8Array([1, 2])]);
    expect(writable.close).toHaveBeenCalled();
    (window as unknown as { showSaveFilePicker: unknown }).showSaveFilePicker = async () => { throw new DOMException("closed", "AbortError"); };
    expect(await pickSave("x.zip")).toBeNull();
    delete (window as unknown as { showSaveFilePicker?: unknown }).showSaveFilePicker;
    await expect(pickSave("x.zip")).rejects.toThrow();
  });

  it("keeps the screen awake, asks again when the page comes back, and lets go; a browser without it changes nothing", async () => {
    const release = vi.fn(async () => undefined);
    const request = vi.fn(async () => ({ release }));
    vi.stubGlobal("navigator", { wakeLock: { request } });
    const lock = createWakeLock();
    await lock.acquire();
    expect(request).toHaveBeenCalledWith("screen");
    document.dispatchEvent(new Event("visibilitychange"));
    await Promise.resolve();
    expect(request).toHaveBeenCalledTimes(2);
    lock.release();
    expect(release).toHaveBeenCalled();
    document.dispatchEvent(new Event("visibilitychange"));
    expect(request).toHaveBeenCalledTimes(2); // released: it does not ask again
    vi.stubGlobal("navigator", {});
    const none = createWakeLock();
    await expect(none.acquire()).resolves.toBeUndefined();
    none.release();
  });

  it("downloads a blob through a link and lets the blob go a while later", () => {
    const created: string[] = [], revoked: string[] = [];
    Object.defineProperty(URL, "createObjectURL", { configurable: true, writable: true, value: () => { created.push("blob:1"); return "blob:1"; } });
    Object.defineProperty(URL, "revokeObjectURL", { configurable: true, writable: true, value: (url: string) => { revoked.push(url); } });
    vi.useFakeTimers();
    downloadBlob(new Blob(["x"]), "a.zip");
    expect(saveFile).toHaveBeenCalledWith("blob:1", "a.zip");
    expect(revoked).toEqual([]);
    vi.advanceTimersByTime(31_000);
    expect(revoked).toEqual(["blob:1"]);
    vi.useRealTimers();
  });
});

describe("saving one photo", () => {
  const read = (blob: Blob) => new Promise<Uint8Array>(resolve => { const reader = new FileReader(); reader.onload = () => resolve(new Uint8Array(reader.result as ArrayBuffer)); reader.readAsArrayBuffer(blob); });

  it("fetches it, writes its capture time (WIB) into it, and names the file by that time", async () => {
    const file = (await preparePhoto({ url: "/p/1", name: "wam-2026_20270106-100215.jpg", takenAt: "2027-01-06T03:02:15Z" }, async () => jpeg))!;
    expect(file.name).toBe("wam-2026_20270106-100215.jpg");
    expect(file.type).toBe("image/jpeg");
    expect(file.lastModified).toBe(Date.parse("2027-01-06T03:02:15Z"));
    expect(readExifTime(await read(file))).toEqual({ text: "2027:01:06 10:02:15", offset: "+07:00" });
  });

  it("leaves the bytes alone when it does not know when the photo was taken, and is null when the bytes cannot be had", async () => {
    const file = (await preparePhoto({ url: "/p/1", name: "wam-2026_x.jpg", takenAt: null }, async () => jpeg))!;
    expect(await read(file)).toEqual(jpeg);
    expect(await preparePhoto({ url: "/p/1", name: "x.jpg", takenAt: "2027-01-06T03:02:15Z" }, async () => { throw new Error("no"); })).toBeNull();
  });

  it("an iPhone gets the share sheet (Simpan Gambar puts it in Foto, sorted by the time inside the file)", async () => {
    const share = vi.fn(async () => undefined);
    vi.stubGlobal("navigator", { userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)", platform: "", maxTouchPoints: 5, canShare: () => true, share });
    const file = new File([jpeg], "wam-2026_20270106-100215.jpg", { type: "image/jpeg" });
    expect(await deliverPhoto(file)).toBe("dibagikan");
    expect(share).toHaveBeenCalledWith({ files: [file] });
    expect(saveFile).not.toHaveBeenCalled();
  });

  it("an iPhone that refuses a share sheet opened after the wait asks for a second tap, which then opens it; a sheet that cannot share files downloads", async () => {
    let refuse = true;
    const share = vi.fn(async () => { if (refuse) throw new DOMException("not now", "NotAllowedError"); });
    vi.stubGlobal("navigator", { userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)", platform: "", maxTouchPoints: 5, canShare: () => true, share });
    const file = new File([jpeg], "a.jpg", { type: "image/jpeg" });
    expect(await deliverPhoto(file)).toBe("perlu-ketukan");
    refuse = false;
    expect(await deliverPhoto(file, true)).toBe("dibagikan");
    // Still refused on the second tap: the plain download, never a dead end.
    refuse = true;
    Object.defineProperty(URL, "createObjectURL", { configurable: true, writable: true, value: () => "blob:2" });
    Object.defineProperty(URL, "revokeObjectURL", { configurable: true, writable: true, value: () => undefined });
    expect(await deliverPhoto(file, true)).toBe("diunduh");
    expect(saveFile).toHaveBeenCalledWith("blob:2", "a.jpg");
  });

  it("a closed share sheet is not an error and saves nothing; anything that is not an iPhone downloads", async () => {
    vi.stubGlobal("navigator", { userAgent: "Mozilla/5.0 (iPhone)", platform: "", maxTouchPoints: 5, canShare: () => true, share: vi.fn(async () => { throw new DOMException("closed", "AbortError"); }) });
    const file = new File([jpeg], "a.jpg", { type: "image/jpeg" });
    expect(await deliverPhoto(file)).toBe("dibatalkan");
    Object.defineProperty(URL, "createObjectURL", { configurable: true, writable: true, value: () => "blob:3" });
    Object.defineProperty(URL, "revokeObjectURL", { configurable: true, writable: true, value: () => undefined });
    vi.stubGlobal("navigator", { userAgent: "Mozilla/5.0 (Linux; Android 14) Chrome/130", platform: "", maxTouchPoints: 5 });
    expect(await deliverPhoto(file)).toBe("diunduh");
    expect(saveFile).toHaveBeenCalledWith("blob:3", "a.jpg");
  });
});
