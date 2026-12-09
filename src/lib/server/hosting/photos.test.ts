import { beforeEach, describe, expect, it, vi } from "vitest";

const store = vi.hoisted(() => ({ put: [] as { key: string; type: string; size: number }[], gone: [] as string[][], read: new Map<string, Uint8Array>() }));
vi.mock("server-only", () => ({}));
vi.mock("../r2", () => ({
  putObject: async (key: string, bytes: Uint8Array, type: string) => { store.put.push({ key, type, size: bytes.byteLength }); store.read.set(key, bytes); },
  readObject: async (key: string) => (store.read.has(key) ? { bytes: store.read.get(key)!, type: "image/webp" } : null),
  removeObjects: async (keys: string[]) => { store.gone.push(keys); },
}));

const VISIT = "aaaaaaaa-aaaa-4aaa-8aaa-000000000001";
beforeEach(() => { store.put = []; store.gone = []; store.read.clear(); });

async function picture(width: number, height: number, format: "jpeg" | "png" = "jpeg", orientation?: number): Promise<Uint8Array> {
  const sharp = (await import("sharp")).default;
  let image = sharp({ create: { width, height, channels: 3, background: { r: 30, g: 90, b: 200 } } });
  if (orientation) image = image.withMetadata({ orientation });
  return new Uint8Array(await (format === "png" ? image.png() : image.jpeg()).toBuffer());
}

describe("a visit's TV photo on the server", () => {
  it("makes a large photo at most 2000 px on the long side, as WebP, and keeps it under its visit", async () => {
    const { storeVisitPhoto } = await import("./photos");
    const stored = await storeVisitPhoto(VISIT, await picture(4000, 3000));
    expect(Math.max(stored.width, stored.height)).toBe(2000);
    expect(stored.width / stored.height).toBeCloseTo(4 / 3, 1);
    expect(stored.soft).toBe(false);
    expect(store.put).toHaveLength(1);
    expect(store.put[0]).toMatchObject({ type: "image/webp" });
    expect(store.put[0].key).toMatch(new RegExp(`^hosting/${VISIT}/[0-9a-f-]{36}\\.webp$`));
    expect(stored.src).toBe(`/api/tv/foto-tamu/${VISIT}/${store.put[0].key.split("/").pop()}`);
  });

  it("never enlarges a small photo, and says it is small for a TV", async () => {
    const { storeVisitPhoto } = await import("./photos");
    const stored = await storeVisitPhoto(VISIT, await picture(800, 600, "png"));
    expect(stored).toMatchObject({ width: 800, height: 600, soft: true });
  });

  it("turns a photo upright by its own orientation", async () => {
    const { fitVisitPhoto } = await import("./photos");
    // Stored 600 × 400 with "rotate 90°": it is shown 400 × 600.
    const made = await fitVisitPhoto(await picture(600, 400, "jpeg", 6));
    expect(made).toMatchObject({ width: 400, height: 600 });
  });

  it("refuses an empty file, a type that is not a photo, a file too large, and one that cannot be read", async () => {
    const { fitVisitPhoto, VISIT_PHOTO_MAX_BYTES } = await import("./photos");
    await expect(fitVisitPhoto(new Uint8Array())).rejects.toMatchObject({ status: 422 });
    await expect(fitVisitPhoto(new TextEncoder().encode("<svg xmlns='http://www.w3.org/2000/svg'></svg>"))).rejects.toMatchObject({ status: 415 });
    await expect(fitVisitPhoto(new Uint8Array(VISIT_PHOTO_MAX_BYTES + 1))).rejects.toMatchObject({ status: 413 });
    // The start of a JPEG, then nothing: the first bytes say photo, the picture is not.
    await expect(fitVisitPhoto(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16, 74, 70, 73, 70, 0, 1]))).rejects.toMatchObject({ status: 422 });
    expect(store.put).toEqual([]);
  });

  it("gives a stored photo back by its visit and name only, and never reads a place that is not one of ours", async () => {
    const { storeVisitPhoto, visitPhotoImage } = await import("./photos");
    const stored = await storeVisitPhoto(VISIT, await picture(1600, 900));
    const name = stored.src.split("/").pop()!;
    expect((await visitPhotoImage(VISIT, name))?.type).toBe("image/webp");
    expect(await visitPhotoImage(VISIT, "11111111-1111-4111-8111-111111111111.webp")).toBeNull();
    expect(await visitPhotoImage("..", name)).toBeNull();
    expect(await visitPhotoImage(VISIT, "../../x.webp")).toBeNull();
  });

  it("forgets photos without ever failing the change that freed them", async () => {
    const { forgetPhotos } = await import("./photos");
    await forgetPhotos([]);
    expect(store.gone).toEqual([]);
    await forgetPhotos([`hosting/${VISIT}/a.webp`]);
    expect(store.gone).toEqual([[`hosting/${VISIT}/a.webp`]]);
  });
});
