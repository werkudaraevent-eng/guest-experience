import { describe, expect, it } from "vitest";
import { closeName, plainName, sureName } from "./gts-nama";

/* Guess the Person: what the names alone decide. Names are invented. */
const person = { fullName: "Muhammad Wahyudi Soesanto", nickname: "Yudi" };
const others = [{ fullName: "Rina Contoh", nickname: "Rina" }, { fullName: "Bagus Wahyudi", nickname: "Wahyudi" }];

describe("sureName", () => {
  it("takes the full name, the nama panggilan and a part of the name, however it is written", () => {
    for (const typed of ["Muhammad Wahyudi Soesanto", "yudi", " YUDI ", "Pak Yudi", "Mas Yudi.", "soesanto", "Wahyudi Soesanto"]) expect(sureName(typed, person)).toBe(100);
  });
  it("gives nothing for another colleague's name, and half when this person carries it too", () => {
    expect(sureName("Rina", person, others)).toBe(0);
    expect(sureName("Wahyudi", person, others)).toBe(50);
    expect(sureName("Yudi", person, [{ fullName: "Yudi Lain", nickname: "Yudi" }])).toBe(100);
  });
  it("leaves slips and very common names to the AI, and refuses what is no name", () => {
    expect(sureName("Yudy", person, others)).toBeNull();
    expect(sureName("Muhammad", person, others)).toBeNull();
    expect(sureName("Siapa ya", person, others)).toBeNull();
    expect(sureName("?? 123", person, others)).toBe(0);
  });
});

describe("closeName", () => {
  it("scores by sound, then by one letter off", () => {
    expect(closeName("Susanto", person)).toBe(100);
    expect(closeName("Yudy", person)).toBe(100);
    expect(closeName("Yuda", person)).toBe(50);
    expect(closeName("Wahyuda", person)).toBe(50);
    expect(closeName("Bagas", person)).toBe(0);
    expect(closeName("Muhammad", person)).toBe(0);
    expect(closeName("a", person)).toBe(0);
  });
});

it("keeps a name of one word that is also a title", () => {
  expect(plainName("Bang")).toBe("bang");
  expect(plainName("Bu Désirée O'Contoh")).toBe("desiree ocontoh");
});
