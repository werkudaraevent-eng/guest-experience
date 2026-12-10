import { describe, expect, it } from "vitest";
import { asSessionGroups, groupId, matchNames, sessionGroupsSchema } from "./session-groups";

const session = "00000000-0000-4000-8000-000000000601";
const base = { sessionIds: [session], announced: false, dresscode: "", album: "ctl" };

describe("Kelompok sesi", () => {
  it("matches pasted names to people, ignoring case, spaces, accents and numbering", () => {
    const people = [{ id: "a", name: "Rani Putri" }, { id: "b", name: "Bima Sakti" }, { id: "c", name: "Dewi" }, { id: "d", name: "Dewi" }];
    expect(matchNames("1. rani  putri\nBIMA SAKTI\nTidak Ada\nDewi\n\n", people)).toEqual({ ids: ["a", "b"], missing: ["Tidak Ada", "Dewi"] });
    // Rows copied from Excel: the number and unit cells are ignored, the name cell counts.
    expect(matchNames("1\tRani Putri\tWNS\n2\tOrang Lain\tMRP", people)).toEqual({ ids: ["a"], missing: ["Orang Lain MRP"] });
  });
  it("refuses one person in two groups and a group without a name", () => {
    const two = sessionGroupsSchema.safeParse({ ...base, groups: [{ id: "kelompok-1", name: "A", memberIds: ["x"] }, { id: "kelompok-2", name: "B", memberIds: ["x"] }] });
    expect(two.success).toBe(false);
    expect(sessionGroupsSchema.safeParse({ ...base, groups: [{ id: "kelompok-1", name: " ", memberIds: [] }] }).success).toBe(false);
    // Two groups with the same name are still two groups.
    expect(sessionGroupsSchema.safeParse({ ...base, groups: [{ id: "kelompok-1", name: "A", memberIds: ["x"] }, { id: "kelompok-2", name: "A", memberIds: ["x"] }] }).success).toBe(false);
  });
  it("refuses an album address that is not one", () => {
    expect(sessionGroupsSchema.safeParse({ ...base, album: "/up/ctl", groups: [] }).success).toBe(false);
    expect(sessionGroupsSchema.parse({ ...base, album: "", groups: [] }).album).toBe("");
  });
  it("reads what is stored safely", () => {
    expect(asSessionGroups(null)).toEqual({ sessionIds: [], announced: false, dresscode: "", album: "ctl", groups: [] });
    expect(asSessionGroups({ sessionIds: [session], announced: true, album: "ctl", groups: [{ id: "kelompok-1", name: "A", memberIds: ["x"] }, { nope: 1 }] }).groups).toHaveLength(1);
  });
  it("gives a new group an id no other group has", () => {
    expect(groupId([])).toBe("kelompok-1");
    expect(["kelompok-1", "kelompok-3"]).not.toContain(groupId(["kelompok-1", "kelompok-3"]));
  });
});
