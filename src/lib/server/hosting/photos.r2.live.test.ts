import { randomUUID } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { expect, it, vi } from "vitest";

/*
 * Live check against the real storage (R2) with the project's own .env: one photo goes in, is read back through the same code the TV
 * route uses, and is removed. Skipped unless LIVE_R2=1, so an ordinary test run never touches storage:
 *   LIVE_R2=1 npx vitest run src/lib/server/hosting/photos.r2.live.test.ts
 */
vi.mock("server-only", () => ({}));
if (process.env.LIVE_R2 === "1" && existsSync(".env")) {
  for (const line of readFileSync(".env", "utf8").split(/\r?\n/)) {
    const found = /^(R2_[A-Z_]+)=(.*)$/.exec(line);
    if (found && !process.env[found[1]]) process.env[found[1]] = found[2].trim().replace(/^["']|["']$/g, "");
  }
}

it.skipIf(process.env.LIVE_R2 !== "1")("keeps a photo in the real storage, reads it back through the TV route, and removes it", async () => {
  const sharp = (await import("sharp")).default;
  const { storeVisitPhoto, visitPhotoImage, forgetPhotos } = await import("./photos");
  const { keyOfAddress } = await import("@/lib/hosting/photo-store");
  const { readObject } = await import("../r2");
  const visit = randomUUID();
  // A 3000 × 2000 picture, taken "sideways" (orientation 6): it must come out upright, 1333 × 2000.
  const source = new Uint8Array(await sharp({ create: { width: 3000, height: 2000, channels: 3, background: { r: 20, g: 80, b: 180 } } }).withMetadata({ orientation: 6 }).jpeg().toBuffer());
  let key: string | null = null;
  try {
    const stored = await storeVisitPhoto(visit, source);
    key = keyOfAddress(stored.src, visit);
    expect(key).toMatch(new RegExp(`^hosting/${visit}/`));
    expect(stored).toMatchObject({ width: 1333, height: 2000, soft: false });
    // Through the TV's route.
    const { GET } = await import("@/app/api/tv/foto-tamu/[visit]/[name]/route");
    const response = await GET(new Request("https://journey.test/x"), { params: Promise.resolve({ visit, name: stored.src.split("/").pop()! }) });
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/webp");
    const meta = await sharp(Buffer.from(await response.arrayBuffer())).metadata();
    expect(meta).toMatchObject({ format: "webp", width: 1333, height: 2000 });
    expect(meta.exif).toBeUndefined();
    expect((await visitPhotoImage(visit, "11111111-1111-4111-8111-111111111111.webp"))).toBeNull();
  } finally {
    if (key) await forgetPhotos([key]);
  }
  expect(key && await readObject(key)).toBeNull();
}, 60_000);
