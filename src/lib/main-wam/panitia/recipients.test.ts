import { describe, expect, it } from "vitest";
import { audiencePeople, chosenLabel, departmentIds, departmentList, reachOf, searchPeople, sortPeople, type Recipient } from "./recipients";

const person = (id: string, name: string, department: string, over: Partial<Recipient> = {}): Recipient => ({ id, name, department, bod: false, panitia: false, photo: null, phone: true, ...over });
const PEOPLE = [
  person("1", "Dewi", "CoE", { phone: false }),
  person("2", "Adit", "CoE", { panitia: true }),
  person("3", "Bu Ratna", "BOD", { bod: true, phone: false }),
  person("4", "Citra", "Finance"),
];

describe("reachOf", () => {
  it("counts everyone, those with a phone on, and those only the bell reaches", () => {
    expect(reachOf(PEOPLE)).toEqual({ total: 4, withPhone: 2, bellOnly: 2 });
    expect(reachOf([])).toEqual({ total: 0, withPhone: 0, bellOnly: 0 });
  });
});

describe("audiencePeople: who a choice means", () => {
  it("everyone, panitia, departments, or exact people", () => {
    expect(audiencePeople(PEOPLE, { type: "semua" })).toHaveLength(4);
    expect(audiencePeople(PEOPLE, { type: "panitia" }).map(item => item.id)).toEqual(["2"]);
    expect(audiencePeople(PEOPLE, { type: "departemen", departments: new Set(["CoE", "Finance"]) }).map(item => item.id)).toEqual(["1", "2", "4"]);
    expect(audiencePeople(PEOPLE, { type: "orang", ids: ["4", "1", "nobody"] }).map(item => item.id)).toEqual(["1", "4"]);
    expect(audiencePeople(PEOPLE, { type: "orang", ids: new Set(["3"]) })).toHaveLength(1);
  });
});

describe("the list: order, search, departments", () => {
  it("lists BOD first, then by name", () => {
    expect(sortPeople(PEOPLE).map(item => item.name)).toEqual(["Bu Ratna", "Adit", "Citra", "Dewi"]);
  });

  it("finds by name or department, ignoring case and spaces around", () => {
    expect(searchPeople(PEOPLE, "  ADI ").map(item => item.id)).toEqual(["2"]);
    expect(searchPeople(PEOPLE, "coe").map(item => item.id)).toEqual(["2", "1"]);
    expect(searchPeople(PEOPLE, "zzz")).toEqual([]);
    expect(searchPeople(PEOPLE, "")).toHaveLength(4);
  });

  it("gives a department's people, and the departments with their counts in name order", () => {
    expect(departmentIds(PEOPLE, "CoE")).toEqual(["1", "2"]);
    expect(departmentList([...PEOPLE, person("5", "Eka", "")])).toEqual([{ name: "BOD", count: 1 }, { name: "CoE", count: 2 }, { name: "Finance", count: 1 }]);
  });

  it("writes the audience of chosen people for the sent list", () => {
    expect(chosenLabel(12)).toBe("12 orang pilihan");
  });
});
