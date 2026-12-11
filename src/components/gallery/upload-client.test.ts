import { afterEach, expect, it, vi } from "vitest";

const heicTo = vi.fn(async () => new Blob(["jpeg-bytes"], { type: "image/jpeg" }));
vi.mock("heic-to/next", () => ({ heicTo }));
afterEach(() => { vi.unstubAllGlobals(); heicTo.mockClear(); });

it("keeps a photo the browser can open as it is", async () => {
  const { openPhoto } = await import("./upload-client");
  const bitmap = { width: 10, height: 10 } as ImageBitmap;
  vi.stubGlobal("createImageBitmap", vi.fn(async () => bitmap));
  const file = new File(["x"], "a.jpg", { type: "image/jpeg" });
  const opened = await openPhoto(file);
  expect(opened.original).toBe(file);
  expect(heicTo).not.toHaveBeenCalled();
});

it("turns a HEIC the browser cannot open into a JPEG and stores that", async () => {
  const { openPhoto } = await import("./upload-client");
  const bitmap = { width: 10, height: 10 } as ImageBitmap;
  vi.stubGlobal("createImageBitmap", vi.fn().mockRejectedValueOnce(new Error("no")).mockResolvedValueOnce(bitmap));
  const opened = await openPhoto(new File(["heic"], "IMG_1.HEIC", { type: "image/heic" }));
  expect(heicTo).toHaveBeenCalledWith(expect.objectContaining({ type: "image/jpeg", quality: 0.85 }));
  expect(opened.original.name).toBe("IMG_1.jpg");
  expect(opened.original.type).toBe("image/jpeg");
});

it("says plainly when a HEIC cannot be converted, and refuses a file that is no photo", async () => {
  const { openPhoto } = await import("./upload-client");
  vi.stubGlobal("createImageBitmap", vi.fn(async () => { throw new Error("no"); }));
  heicTo.mockRejectedValueOnce(new Error("bad"));
  await expect(openPhoto(new File(["h"], "x.heic", { type: "image/heic" }))).rejects.toThrow(/Ubah ke JPEG/);
  await expect(openPhoto(new File(["t"], "notes.txt", { type: "text/plain" }))).rejects.toThrow(/tidak bisa dibuka sebagai foto/);
});

/** A canvas like Safari's (every iPhone browser): asked for WebP it answers PNG; JPEG it writes. Or one that writes WebP. */
function fakeCanvas(writesWebp: boolean) {
  const context = { fillStyle: "", fillRect: vi.fn(), drawImage: vi.fn() };
  const canvas = {
    width: 0, height: 0, getContext: () => context,
    toBlob(done: (blob: Blob | null) => void, type: string) { done(new Blob(["v"], { type: type === "image/webp" && !writesWebp ? "image/png" : type })); },
  };
  vi.stubGlobal("document", { createElement: () => canvas });
  return context;
}
/** The server's answers, and what the browser sent where. */
function fakeServer() {
  const sent: { url: string; init: RequestInit }[] = [];
  vi.stubGlobal("fetch", vi.fn(async (url: string, init: RequestInit) => {
    sent.push({ url, init });
    if (url === "/start") return Response.json({ ok: true, data: { id: "p1", uploads: { original: "https://r2/o", large: "https://r2/l", thumb: "https://r2/t" } } });
    if (url.startsWith("https://r2/")) return new Response(null, { status: 200 });
    return Response.json({ ok: true, data: { id: "p1", status: "ready" } });
  }));
  return sent;
}
const api = { start: "/start", complete: (id: string) => `/done/${id}` };

it("sends JPEG versions on a browser that cannot write WebP (iPhone), and says so to the server", async () => {
  const { uploadPhoto } = await import("./upload-client");
  vi.stubGlobal("createImageBitmap", vi.fn(async () => ({ width: 4000, height: 3000, close: vi.fn() })));
  const context = fakeCanvas(false);
  const sent = fakeServer();
  await expect(uploadPhoto(new File(["x"], "a.jpg", { type: "image/jpeg" }), api)).resolves.toEqual({ id: "p1", status: "ready" });
  expect(JSON.parse(String(sent[0].init.body)).versions).toBe("jpeg");
  const types = Object.fromEntries(sent.filter(call => call.url.startsWith("https://r2/")).map(call => [call.url, (call.init.headers as Record<string, string>)["Content-Type"]]));
  expect(types).toEqual({ "https://r2/o": "image/jpeg", "https://r2/l": "image/jpeg", "https://r2/t": "image/jpeg" });
  expect(context.fillRect).toHaveBeenCalled();
});

it("keeps WebP versions where the browser writes WebP", async () => {
  const { uploadPhoto } = await import("./upload-client");
  vi.stubGlobal("createImageBitmap", vi.fn(async () => ({ width: 800, height: 600, close: vi.fn() })));
  fakeCanvas(true);
  const sent = fakeServer();
  await uploadPhoto(new File(["x"], "a.png", { type: "image/png" }), api);
  expect(JSON.parse(String(sent[0].init.body)).versions).toBe("webp");
  expect((sent.find(call => call.url === "https://r2/l")!.init.headers as Record<string, string>)["Content-Type"]).toBe("image/webp");
});
