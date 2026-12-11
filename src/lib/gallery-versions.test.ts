import { expect, it } from "vitest";
import { uploadRequestSchema, versionKeys, versionKindOf } from "./gallery";

const request = { original: { type: "image/jpeg", size: 10 }, large: { size: 5 }, thumb: { size: 2 }, width: 4, height: 3 };

it("takes WebP versions from a page loaded before JPEG versions, and JPEG when the phone says so", () => {
  expect(uploadRequestSchema.parse(request).versions).toBe("webp");
  expect(uploadRequestSchema.parse({ ...request, versions: "jpeg" }).versions).toBe("jpeg");
  expect(uploadRequestSchema.safeParse({ ...request, versions: "png" }).success).toBe(false);
});

it("keeps each version's format in its key, so the check after the upload expects the right one", () => {
  expect(versionKeys("a/b", "jpeg")).toEqual({ large_key: "a/b/large.jpg", thumb_key: "a/b/thumb.jpg" });
  expect(versionKeys("a/b", "webp")).toEqual({ large_key: "a/b/large.webp", thumb_key: "a/b/thumb.webp" });
  expect(versionKindOf("a/b/large.jpg")).toBe("jpeg");
  expect(versionKindOf("a/b/thumb.webp")).toBe("webp");
});
