import { describe, expect, it } from "vitest";
import { withFirstPage } from "./timeline";
import type { FeedPhoto } from "./types";

/** A post taken at minute `at` (a bigger number is newer). */
const post = (id: string, at: number) => ({ id, takenAt: new Date(Date.UTC(2027, 0, 5, 3, at)).toISOString() }) as FeedPhoto;
const ids = (page: { items: FeedPhoto[] }) => page.items.map(item => item.id).join("");

describe("withFirstPage", () => {
  const old = { items: [post("d", 40), post("c", 30), post("b", 20), post("a", 10)], next: "older-than-a" };

  it("puts new posts on top and keeps the older ones already loaded, with their cursor", () => {
    const page = withFirstPage(old, { items: [post("e", 50), post("d", 40), post("c", 30)], next: "older-than-c" });
    expect(ids(page)).toBe("edcba");
    expect(page.next).toBe("older-than-a");
  });
  it("drops a post that is gone from the first page, also at its end", () => {
    expect(ids(withFirstPage(old, { items: [post("e", 50), post("c", 30)], next: "x" }))).toBe("ecba");
    expect(ids(withFirstPage(old, { items: [post("d", 40), post("c", 30), post("a", 10)], next: "x" }))).toBe("dca");
  });
  it("is the first page alone when the lists do not meet, when it is the whole list, and when it is empty", () => {
    const far = { items: [post("z", 59), post("y", 58)], next: "older-than-y" };
    expect(withFirstPage(old, far)).toBe(far);
    expect(ids(withFirstPage(old, { items: [post("d", 40), post("c", 30)], next: null }))).toBe("dc");
    expect(withFirstPage(old, { items: [], next: null })).toEqual({ items: [], next: null });
  });
});
