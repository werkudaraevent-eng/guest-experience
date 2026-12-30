import { describe, expect, it } from "vitest";
import { ROOMMATE_ONLY_KEYS, roommateHabits } from "./sekamar";
import { PUBLISHED_ANSWER_KEYS } from "./teman";

describe("Berbagi kamar: what only a roommate sees", () => {
  it("is the approved list, and none of it is published to every colleague", () => {
    expect(ROOMMATE_ONLY_KEYS).toEqual(["7", "8", "9", "10", "11"]);
    expect(ROOMMATE_ONLY_KEYS.filter(key => PUBLISHED_ANSWER_KEYS.includes(key))).toEqual([]);
  });
  it("keeps the order, drops other questions, and leaves no trace of a withheld choice", () => {
    expect(roommateHabits([
      { key: "11", lines: ["Saya merokok"] }, { key: "14c", lines: ["RAHASIA alergi"] }, { key: "9", lines: ["Mendengkur", "Sering ke kamar mandi malam"] }, { key: "7", lines: ["Sebelum 22.00"] },
    ])).toEqual([{ key: "7", lines: ["Sebelum 22.00"] }, { key: "9", lines: ["Mendengkur"] }, { key: "11", lines: ["Saya merokok"] }]);
    expect(roommateHabits([{ key: "9", lines: ["Tidak ingin menjawab"] }])).toEqual([]);
    expect(roommateHabits([{ key: "9", lines: ["Sering ke kamar mandi malam"] }])).toEqual([]);
  });
});
