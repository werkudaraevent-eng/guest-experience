import { describe, expect, it } from "vitest";
import { makePhotoCode, photoFileName, photoLinkProblem, visitPhotoFolder, VISIT_PHOTO_CODE, VISIT_PHOTOS_MOST } from "./gallery";

describe("foto kunjungan", () => {
  it("makes a short code a link check accepts", () => {
    const code = makePhotoCode("Kunjungan PT Maju Bersama", "2026-12-11");
    expect(code).toMatch(/^maju1112-[a-hj-km-np-z2-9]{8}$/);
    expect(VISIT_PHOTO_CODE.test(code)).toBe(true);
    expect(VISIT_PHOTO_CODE.test("A".repeat(43))).toBe(false);
  });
  it("says why a link cannot take a photo", () => {
    const visit = { status: "aktif" };
    expect(photoLinkProblem({ active: true }, visit, 0)).toBeNull();
    expect(photoLinkProblem({ active: false }, visit, 0)).toMatch(/dimatikan/);
    expect(photoLinkProblem({ active: true }, { status: "batal" }, 0)).toMatch(/tidak berlaku/);
    expect(photoLinkProblem({ active: true }, visit, VISIT_PHOTOS_MOST)).toMatch(/500/);
  });
  it("keeps files under the visit", () => {
    expect(visitPhotoFolder("v1", "p1")).toBe("hosting/v1/photos/p1");
    expect(photoFileName("JCWF", "2026-12-11", "abcdef12-0000", "jpg")).toMatch(/\.jpg$/);
  });
});
