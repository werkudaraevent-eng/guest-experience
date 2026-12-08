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
