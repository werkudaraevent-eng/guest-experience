import { describe, expect, it } from "vitest";
import { cloudWord, countWords } from "./words";

describe("the wish cloud (11 Dec 2026)", () => {
  it("counts words across wishes, the most written first, small words left out", () => {
    expect(countWords(["Damai, sehat, bersama", "sehat dan bahagia!", "Semoga SEHAT selalu"])).toEqual([
      { word: "sehat", count: 3 }, { word: "bahagia", count: 1 }, { word: "bersama", count: 1 }, { word: "damai", count: 1 },
    ]);
  });
  it("cleans a word's edges and drops numbers and single letters", () => {
    expect(cloudWord("“Natal!”")).toBe("natal");
    expect(countWords(["2026 a ok"])).toEqual([{ word: "ok", count: 1 }]);
  });
  it("keeps at most the asked number", () => {
    expect(countWords(["satu dua tiga empat"], 2)).toHaveLength(2);
  });
});
