import { describe, expect, it } from "vitest";
import { rankPhotoToken } from "./tv";

describe("the mark that names a person on the TV's ranking", () => {
  const secret = "x".repeat(40);

  it("is the same for the same person and secret, and 20 hex characters", () => {
    expect(rankPhotoToken(secret, "id-satu")).toBe(rankPhotoToken(secret, "id-satu"));
    expect(rankPhotoToken(secret, "id-satu")).toMatch(/^[0-9a-f]{20}$/);
  });

  it("differs by person and by secret, and does not carry the id", () => {
    expect(rankPhotoToken(secret, "id-satu")).not.toBe(rankPhotoToken(secret, "id-dua"));
    expect(rankPhotoToken(secret, "id-satu")).not.toBe(rankPhotoToken("y".repeat(40), "id-satu"));
    expect(rankPhotoToken(secret, "11111111-2222-3333-4444-555555555555")).not.toContain("1111");
  });
});
