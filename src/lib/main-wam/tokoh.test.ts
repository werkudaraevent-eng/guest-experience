import { describe, expect, it } from "vitest";
import { sampleTokoh } from "./sample-tokoh";
import { searchTokoh, tokohKinds } from "./tokoh";

const all = sampleTokoh();
const names = (query: string, kind: string | null = null) => searchTokoh(all, query, kind).map(entry => entry.name);

describe("Kartu tokoh: search and filter", () => {
  it("counts the types, the most common first", () => {
    expect(tokohKinds(all)[0]).toEqual({ kind: "Ahli Siasat", count: 2 });
    expect(tokohKinds(all).reduce((sum, item) => sum + item.count, 0)).toBe(all.length);
  });
  it("finds by name, tokoh, MBTI, role, level and department, every word, with the type on top", () => {
    expect(names("marie")).toEqual(["Rani"]);
    expect(names("istj")).toEqual(["Sari"]);
    expect(names("pencetus ide")).toEqual(["Sari"]);
    expect(names("legendary fajar")).toEqual(["Fajar"]);
    expect(names("", "Ahli Siasat")).toEqual(["Rani", "Bima"]);
    expect(names("ada", "Garda Depan")).toEqual([]);
  });
});
