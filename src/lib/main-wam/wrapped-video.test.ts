import { describe, expect, it } from "vitest";
import {
  fileSizeLabel, INVITATION_VIDEO_BYTES, isWrappedVideoKey, parseWrappedVideoManifest, sniffVideo, videoManifestKey, videoSlotOf,
  WRAPPED_VIDEO_BYTES, wrappedVideoAdminOf,
  wrappedVideoConfirmSchema, wrappedVideoKey, wrappedVideoOf, wrappedVideoStartSchema,
} from "./wrapped";

/* Video penutup BOD: what may be uploaded, what is kept, and what Wrapped plays. */

const id = "0b6f8f9e-1c2d-4e5f-8a9b-0c1d2e3f4a5b";
const video = { key: `main-wam/wrapped/video-${id}.mp4`, mime: "video/mp4", size: 52_428_800, name: "pesan-bod.mp4", version: "1767225600000", uploadedAt: "2027-01-08T10:00:00.000Z" };
const poster = { key: `main-wam/wrapped/poster-${id}.jpg`, mime: "image/jpeg", size: 300_000, name: "sampul.jpg", version: "1767225700000", uploadedAt: "2027-01-08T10:05:00.000Z" };

describe("upload schema", () => {
  it("takes MP4 and WebM up to 300 MB, and a JPG, PNG or WebP cover up to 4 MB", () => {
    expect(wrappedVideoStartSchema.safeParse({ part: "video", mime: "video/mp4", size: WRAPPED_VIDEO_BYTES, name: "pesan.mp4" }).success).toBe(true);
    expect(wrappedVideoStartSchema.safeParse({ part: "video", mime: "video/webm", size: 10, name: "pesan.webm" }).success).toBe(true);
    expect(wrappedVideoStartSchema.safeParse({ part: "poster", mime: "image/webp", size: 4 * 1024 * 1024, name: "sampul.webp" }).success).toBe(true);
  });

  it("refuses other types, oversize files and a cover sent as a video", () => {
    const tooBig = wrappedVideoStartSchema.safeParse({ part: "video", mime: "video/mp4", size: WRAPPED_VIDEO_BYTES + 1, name: "pesan.mp4" });
    expect(tooBig.success).toBe(false);
    expect(tooBig.error?.issues[0]?.message).toBe("Video lebih dari 300 MB. Perkecil dulu, lalu unggah lagi.");
    const mov = wrappedVideoStartSchema.safeParse({ part: "video", mime: "video/quicktime", size: 10, name: "pesan.mov" });
    expect(mov.error?.issues[0]?.message).toBe("Pilih video MP4 atau WebM.");
    expect(wrappedVideoStartSchema.safeParse({ part: "video", mime: "image/jpeg", size: 10, name: "a.jpg" }).success).toBe(false);
    expect(wrappedVideoStartSchema.safeParse({ part: "poster", mime: "image/png", size: 4 * 1024 * 1024 + 1, name: "a.png" }).success).toBe(false);
    expect(wrappedVideoStartSchema.safeParse({ part: "video", mime: "video/mp4", size: 0, name: "a.mp4" }).success).toBe(false);
    expect(wrappedVideoStartSchema.safeParse({ part: "video", mime: "video/mp4", size: 10, name: "a\u0000.mp4" }).success).toBe(false);
  });

  it("confirm needs the key and a token of the agreed shape", () => {
    const base = { part: "video", mime: "video/mp4", size: 10, name: "pesan.mp4", key: video.key };
    expect(wrappedVideoConfirmSchema.safeParse({ ...base, token: `1767225600.${"a".repeat(64)}` }).success).toBe(true);
    expect(wrappedVideoConfirmSchema.safeParse({ ...base, token: "bukan-token" }).success).toBe(false);
  });
});

describe("keys", () => {
  it("are named by the server per part and type", () => {
    expect(wrappedVideoKey("video", id, "video/webm")).toBe(`main-wam/wrapped/video-${id}.webm`);
    expect(isWrappedVideoKey(wrappedVideoKey("poster", id, "image/png"), "poster")).toBe(true);
    expect(isWrappedVideoKey(video.key, "poster")).toBe(false);
    expect(isWrappedVideoKey("main-wam/wrapped/video.json", "video")).toBe(false);
    expect(isWrappedVideoKey(`main-wam/tema/video-${id}.mp4`, "video")).toBe(false);
  });
});

describe("kept manifest", () => {
  it("reads back what was kept", () => {
    expect(parseWrappedVideoManifest({ video, poster })).toEqual({ video, poster });
  });

  it("leaves out anything unreadable, and a cover without a video", () => {
    expect(parseWrappedVideoManifest(null)).toEqual({ video: null, poster: null });
    expect(parseWrappedVideoManifest({ video: { ...video, key: "lain/berkas.mp4" }, poster })).toEqual({ video: null, poster: null });
    expect(parseWrappedVideoManifest({ video: { ...video, mime: "video/quicktime" } }).video).toBeNull();
    expect(parseWrappedVideoManifest({ video: { ...video, version: "v 1" } }).video).toBeNull();
    expect(parseWrappedVideoManifest({ video, poster: { ...poster, mime: "image/gif" } })).toEqual({ video, poster: null });
  });

  it("gives Wrapped addresses on this site with the version, never the storage key", () => {
    expect(wrappedVideoOf({ video: null, poster: null })).toBeNull();
    expect(wrappedVideoOf({ video, poster })).toEqual({
      src: `/api/wam/acara/kiriman/video/video?v=${video.version}`,
      poster: `/api/wam/acara/kiriman/video/poster?v=${poster.version}`,
    });
    const admin = wrappedVideoAdminOf({ video, poster: null }, true);
    expect(admin.storage).toBe(true);
    expect(admin.video).toMatchObject({ name: "pesan-bod.mp4", size: video.size, src: `/api/wam/acara/kiriman/video/video?v=${video.version}` });
    expect(JSON.stringify(admin)).not.toContain(video.key);
  });
});

describe("sniffVideo and fileSizeLabel", () => {
  it("knows MP4 and WebM by their first bytes", () => {
    expect(sniffVideo(new Uint8Array([0, 0, 0, 0x20, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d]))).toBe("mp4");
    expect(sniffVideo(new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42]))).toBe("webm");
    expect(sniffVideo(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0]))).toBeNull();
    expect(sniffVideo(new Uint8Array([]))).toBeNull();
  });

  it("says sizes in MB or KB", () => {
    expect(fileSizeLabel(52_428_800)).toBe("50 MB");
    expect(fileSizeLabel(134_637_158)).toBe("128,4 MB");
    expect(fileSizeLabel(300_000)).toBe("293 KB");
  });
});

describe("the invitation's slot", () => {
  const kept = { video: { ...video, key: `main-wam/undangan/video-${id}.mp4` } };

  it("keeps its own keys, JSON and addresses, never Wrapped's", () => {
    expect(videoManifestKey("undangan")).toBe("main-wam/undangan/video.json");
    expect(videoManifestKey()).toBe("main-wam/wrapped/video.json");
    expect(wrappedVideoKey("video", id, "video/mp4", "undangan")).toBe(kept.video.key);
    expect(isWrappedVideoKey(kept.video.key, "video")).toBe(false);
    expect(parseWrappedVideoManifest({ video }, "undangan").video).toBeNull();
    expect(wrappedVideoOf(parseWrappedVideoManifest(kept, "undangan"), "undangan")?.src).toBe("/api/wam/acara/kiriman/video/video?slot=undangan&v=1767225600000");
    expect(videoSlotOf(null)).toBe("wrapped");
    expect(videoSlotOf("lain")).toBe("wrapped");
  });

  it("takes a video of at most 40 MB", () => {
    const input = { slot: "undangan", part: "video", mime: "video/mp4", name: "undangan.mp4" };
    expect(wrappedVideoStartSchema.safeParse({ ...input, size: INVITATION_VIDEO_BYTES }).success).toBe(true);
    const tooBig = wrappedVideoStartSchema.safeParse({ ...input, size: INVITATION_VIDEO_BYTES + 1 });
    expect(tooBig.error?.issues[0]?.message).toBe("Video undangan lebih dari 40 MB. Perkecil dulu, lalu unggah lagi.");
  });
});
