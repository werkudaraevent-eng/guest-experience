import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { wrappedVideoTokenMatches } from "./wrapped";

/* Video penutup BOD: the confirm token binds the key, part, type, size and name, and runs out. */

const key = "main-wam/wrapped/video-0b6f8f9e-1c2d-4e5f-8a9b-0c1d2e3f4a5b.mp4";
const agreed = { part: "video", mime: "video/mp4", size: 1000, name: "pesan.mp4" } as const;

beforeEach(() => { vi.stubEnv("WAM_SESSION_SECRET", "uji-rahasia-yang-cukup-panjang-untuk-tes-0123456789"); });
afterEach(() => { vi.unstubAllEnvs(); vi.resetModules(); });

async function tokenFor(now: number) {
  vi.resetModules();
  vi.doMock("../r2", () => ({
    isR2Configured: () => true,
    presignUpload: async () => "https://storage.example/upload",
    readObject: async () => ({ bytes: new TextEncoder().encode(JSON.stringify({ video: null })), type: "application/json" }),
  }));
  vi.spyOn(Date, "now").mockReturnValue(now);
  const { startWrappedVideo } = await import("./wrapped");
  const started = await startWrappedVideo(agreed);
  vi.restoreAllMocks();
  return started;
}

describe("wrappedVideoTokenMatches", () => {
  it("matches only the exact agreed upload, before it expires", async () => {
    const now = Date.parse("2027-01-08T10:00:00.000Z");
    const { key: given, token } = await tokenFor(now);
    expect(given).toMatch(/^main-wam\/wrapped\/video-[0-9a-f-]{36}\.mp4$/);
    expect(wrappedVideoTokenMatches(token, given, agreed, now)).toBe(true);
    expect(wrappedVideoTokenMatches(token, given, { ...agreed, size: 1001 }, now)).toBe(false);
    expect(wrappedVideoTokenMatches(token, given, { ...agreed, name: "lain.mp4" }, now)).toBe(false);
    expect(wrappedVideoTokenMatches(token, key, agreed, now)).toBe(false);
    expect(wrappedVideoTokenMatches(token, given, agreed, now + 3 * 60 * 60 * 1000)).toBe(false);
  });

  it("refuses a malformed token", () => {
    expect(wrappedVideoTokenMatches("bukan.token", key, agreed)).toBe(false);
  });
});
