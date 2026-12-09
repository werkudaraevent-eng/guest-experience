import { expect, it } from "vitest";
import { linkProblem, uploadLinkInput } from "./gallery-links";

const base = { active: true, starts_at: null, expires_at: null, max_photos: null };
const now = Date.parse("2026-12-07T03:00:00Z");

it("allows a plain active link", () => expect(linkProblem(base, 0, now)).toBeNull());
it("refuses a switched-off link", () => expect(linkProblem({ ...base, active: false }, 0, now)).toMatch(/dinonaktifkan/));
it("refuses before it opens and after it ends", () => {
  expect(linkProblem({ ...base, starts_at: "2026-12-08T00:00:00Z" }, 0, now)).toMatch(/belum dibuka/);
  expect(linkProblem({ ...base, expires_at: "2026-12-06T00:00:00Z" }, 0, now)).toMatch(/berakhir/);
});
it("refuses once the photo limit is used up", () => {
  expect(linkProblem({ ...base, max_photos: 5 }, 4, now)).toBeNull();
  expect(linkProblem({ ...base, max_photos: 5 }, 5, now)).toMatch(/Batas/);
});
it("needs a name and keeps photos from being shown by default", () => {
  expect(uploadLinkInput.safeParse({ label: "  " }).success).toBe(false);
  expect(uploadLinkInput.parse({ label: "Budi" })).toMatchObject({ auto_publish: false, max_photos: null, expires_at: null });
});
