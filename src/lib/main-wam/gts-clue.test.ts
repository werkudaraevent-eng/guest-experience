import { describe, expect, it } from "vitest";
import { closingOf, cluePoints, cluesIn, cluesPerPerson, cluesReady, playNote, writtenClues } from "./gts-clue";

/* Guess the Person from clues, and until when the games in the train are open. Names are invented. */

describe("clues of a colleague", () => {
  const five = Array.from({ length: 5 }, (_, i) => ({ text: `Clue ${i + 1}`, image_key: i === 1 ? "main-wam/game/clue/a.jpg" : null }));
  it("reads what is saved, in order, and is ready only with five texts", () => {
    expect(cluesIn(five)[1]).toEqual({ text: "Clue 2", key: "main-wam/game/clue/a.jpg" });
    expect(cluesReady(cluesIn(five))).toBe(true);
    expect(cluesReady(cluesIn(five.slice(0, 1)))).toBe(true);
    expect(cluesReady(cluesIn([{ text: " ", image_key: "a.jpg" }]))).toBe(false);
    expect(cluesReady([])).toBe(false);
  });
  it("answers nothing for a column that is not there or holds something else", () => {
    expect(cluesIn(undefined)).toEqual([]);
    expect(cluesIn("x")).toEqual([]);
    expect(cluesIn([null, { text: 4 }])).toEqual([{ text: "", key: null }, { text: "", key: null }]);
  });
  it("plays the written clues in order and skips an empty one between them", () => {
    expect(writtenClues(cluesIn(five.map((clue, i) => (i === 0 || i === 3 ? { ...clue, text: " " } : clue)))).map(clue => clue.text)).toEqual(["Clue 2", "Clue 3", "Clue 5"]);
  });
  it("says how many clues people have, as one number or from the fewest to the most", () => {
    expect(cluesPerPerson([3, 3])).toBe("3 clue");
    expect(cluesPerPerson([5, 1, 2])).toBe("1 sampai 5 clue");
    expect(cluesPerPerson([])).toBe("");
  });
  it("pays 100 on the first clue and 20 less for each one after, 70% of it for a nama panggilan", () => {
    expect([1, 2, 3, 4, 5].map(open => cluePoints(open, 100))).toEqual([100, 80, 60, 40, 20]);
    expect(cluePoints(2, 70)).toBe(56);
    expect(cluePoints(1, 40)).toBe(0);
    expect(cluePoints(5, 0)).toBe(0);
  });
});

describe("closing time", () => {
  // The train there: 10.35 to 17.02 WIB.
  const trips = [
    { kind: "bus", startsAt: "2027-01-05T01:00:00Z", endsAt: "2027-01-05T02:00:00Z" },
    { kind: "kereta", startsAt: "2027-01-05T03:35:00Z", endsAt: "2027-01-05T10:02:00Z" },
  ];
  it("is the arrival of the train while people travel", () => {
    expect(closingOf(trips, new Date("2027-01-05T04:00:00Z"))).toEqual({ at: "2027-01-05T10:02:00.000Z", arrival: true });
    expect(closingOf(trips, new Date("2027-01-05T01:30:00Z")).arrival).toBe(true);
  });
  it("is the arrival too when it opens days before the train leaves", () =>
    expect(closingOf(trips, new Date("2026-12-28T04:00:00Z"))).toEqual({ at: "2027-01-05T10:02:00.000Z", arrival: true }));
  it("is an hour from now after the arrival, or without a train", () => {
    expect(closingOf(trips, new Date("2027-01-05T10:10:00Z"))).toEqual({ at: "2027-01-05T11:10:00.000Z", arrival: false });
    expect(closingOf([], new Date("2027-01-05T04:00:00Z")).arrival).toBe(false);
    expect(closingOf([{ kind: "kereta", endsAt: null }], new Date("2027-01-05T04:00:00Z")).arrival).toBe(false);
  });
});

it("says when to play in words, the panitia's own when they wrote some", () => {
  expect(playNote("", false)).toBe("Dimainkan di awal perjalanan.");
  expect(playNote(" ", true)).toBe("Dimainkan di tengah perjalanan.");
  expect(playNote("Setelah makan siang.", true)).toBe("Setelah makan siang.");
});
