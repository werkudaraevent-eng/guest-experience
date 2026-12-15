import { describe, expect, it } from "vitest";
import { nextScene, sceneInputSchema, screenInputSchema } from "./event-screen";

describe("Layar acara (15 Dec 2026)", () => {
  it("goes to the next scene and round to the first", () => {
    const scenes = [{ id: "a" }, { id: "b" }];
    expect(nextScene(scenes, null)).toBe("a");
    expect(nextScene(scenes, "a")).toBe("b");
    expect(nextScene(scenes, "b")).toBe("a");
    expect(nextScene([], "a")).toBeNull();
  });
  it("asks a video or picture for its file and a QR or Wall for its address", () => {
    expect(sceneInputSchema.safeParse({ kind: "video", title: "Bumper" }).success).toBe(false);
    expect(sceneInputSchema.safeParse({ kind: "video", title: "Bumper", file: { mime: "image/png", size: 10 } }).success).toBe(false);
    expect(sceneInputSchema.safeParse({ kind: "video", title: "Bumper", file: { mime: "video/mp4", size: 10 } }).success).toBe(true);
    expect(sceneInputSchema.safeParse({ kind: "qr", title: "QR" }).success).toBe(false);
    expect(sceneInputSchema.safeParse({ kind: "album", title: "Wall", source: "/up/ctl/wall" }).success).toBe(true);
    expect(sceneInputSchema.safeParse({ kind: "qr", title: "QR", source: "javascript:alert(1)" }).success).toBe(false);
  });
  it("keeps a screen's address short and plain", () => {
    expect(screenInputSchema.safeParse({ slug: "CTL-Panggung", title: "x" }).success).toBe(true);
    expect(screenInputSchema.safeParse({ slug: "a", title: "x" }).success).toBe(false);
  });
});
