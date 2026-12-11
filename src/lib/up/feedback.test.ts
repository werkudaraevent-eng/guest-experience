import { describe, expect, it } from "vitest";
import { answered, emptyFeedback, feedbackSchema, wishSchema } from "./album";

describe("Wishing Corner feedback (11 Dec 2026)", () => {
  it("is optional under a wish and fills its defaults", () => {
    expect(wishSchema.parse({ message: "Damai" }).feedback).toBeUndefined();
    expect(feedbackSchema.parse({ senang: 4 })).toEqual({ ...emptyFeedback(), senang: 4 });
  });
  it("takes 1 to 5 only, and short words", () => {
    expect(feedbackSchema.safeParse({ senang: 6 }).success).toBe(false);
    expect(feedbackSchema.safeParse({ berkesan: "x".repeat(201) }).success).toBe(false);
  });
  it("counts as answered only when something was", () => {
    expect(answered(emptyFeedback())).toBe(false);
    expect(answered({ ...emptyFeedback(), berikutnya: "  " })).toBe(false);
    expect(answered({ ...emptyFeedback(), manfaat: 3 })).toBe(true);
  });
});
