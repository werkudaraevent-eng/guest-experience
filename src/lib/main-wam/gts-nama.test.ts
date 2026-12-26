import { describe, expect, it } from "vitest";
import { bestScores, closeName, exampleAnswer, exampleTells, listNames, namesShare, peopleIn, peopleText, plainName, sureName } from "./gts-nama";

/* Guess the Person: what the names alone decide. Names are invented. */
const person = { fullName: "Muhammad Wahyudi Soesanto", nickname: "Yudi" };
const others = [{ fullName: "Rina Contoh", nickname: "Rina" }, { fullName: "Bagus Wahyudi", nickname: "Wahyudi" }];

describe("sureName", () => {
  it("gives the full name more than the nama panggilan or one part of the name", () => {
    for (const typed of ["Muhammad Wahyudi Soesanto", "pak muhammad wahyudi soesanto", "Wahyudi Soesanto", "Yudi Soesanto"]) expect(sureName(typed, person)).toBe(100);
    for (const typed of ["yudi", " YUDI ", "Pak Yudi", "Mas Yudi.", "soesanto", "Muhammad Wahyudi"]) expect(sureName(typed, person)).toBe(70);
    expect(sureName("Contoh", { fullName: "Contoh", nickname: "Contoh" })).toBe(100);
  });
  it("gives nothing for another colleague's name, and a little when this person carries it too", () => {
    expect(sureName("Rina", person, others)).toBe(0);
    expect(sureName("Wahyudi", person, others)).toBe(40);
    expect(sureName("Yudi", person, [{ fullName: "Yudi Lain", nickname: "Yudi" }])).toBe(70);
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
    expect(closeName("Wahyudi Susanto", person)).toBe(100);
    expect(closeName("Muhamad Wahyudi Susanto", person)).toBe(100);
    expect(closeName("Susanto", person)).toBe(70);
    expect(closeName("Yudy", person)).toBe(70);
    expect(closeName("Yuda", person)).toBe(40);
    expect(closeName("Wahyuda", person)).toBe(40);
    expect(closeName("Bagas", person)).toBe(0);
    expect(closeName("Yudi Bagas", person)).toBe(0);
    expect(closeName("Muhammad", person)).toBe(0);
    expect(closeName("a", person)).toBe(0);
  });
});

describe("more than one colleague in a photo", () => {
  it("matches the names in any order, each colleague once", () => {
    expect(bestScores([[0, 100], [70, 0]])).toEqual([100, 70]);
    // The first name fits both, the second only the first colleague.
    expect(bestScores([[70, 70], [70, 0]])).toEqual([70, 70]);
    expect(bestScores([[70, 0], [100, 0]])).toEqual([0, 100]);
    expect(bestScores([])).toEqual([]);
  });
  it("shares the bonus over everyone in the photo", () => {
    expect(namesShare([100, 70], 2)).toBe(0.85);
    expect(namesShare([100], 2)).toBe(0.5);
  });
  it("keeps the names as one text", () => {
    expect(peopleIn(peopleText([" Raka Wiratama", "", "Sekar Contoh"]))).toEqual(["Raka Wiratama", "Sekar Contoh"]);
    expect([listNames(["A"]), listNames(["A", "B"]), listNames(["A", "B", "C"])]).toEqual(["A", "A dan B", "A, B, dan C"]);
  });
});

describe("the example answer", () => {
  it("differs per level and has as many names as people", () => {
    expect(exampleAnswer(1, 1)).toBe("Raden Ajeng Kartini (nama lengkap) atau Kartini (panggilan)");
    expect(exampleAnswer(2, 1)).not.toBe(exampleAnswer(1, 1));
    expect(exampleAnswer(5, 2)).toBe("Sutan Sjahrir dan Raden Ajeng Kartini");
  });
  it("notices an example that names someone in the photo", () => {
    expect(exampleTells("Tulis: raka", ["Raka Wiratama"])).toBe(true);
    expect(exampleTells("Mohammad Hatta", ["Muhammad Raka", "Mohammad Contoh"])).toBe(false);
  });
});

it("keeps a name of one word that is also a title", () => {
  expect(plainName("Bang")).toBe("bang");
  expect(plainName("Bu Désirée O'Contoh")).toBe("desiree ocontoh");
});
