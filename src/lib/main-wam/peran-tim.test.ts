import { describe, expect, it } from "vitest";
import { groupFromRow } from "./rows";
import { rolesInTeam, TEAM_ROLE_TEXT, TEAM_ROLES, teamRoleOf } from "./peran-tim";

describe("peran di tim", () => {
  it("has a short line for each of the nine roles, without dashes, ellipses or exclamation marks", () => {
    expect(TEAM_ROLES).toHaveLength(9);
    for (const role of TEAM_ROLES) expect(TEAM_ROLE_TEXT[role]).toMatch(/^[^—…!]+\.$/);
  });

  it("reads a stored role loosely and lists a team's roles once, in order", () => {
    expect(teamRoleOf("  pencetus  IDE ")).toBe("Pencetus ide");
    expect(teamRoleOf("")).toBeNull();
    expect(teamRoleOf("Kapten")).toBeNull();
    expect(rolesInTeam(["Eksekutor", "", "Pencetus ide", "eksekutor", undefined])).toEqual(["Pencetus ide", "Eksekutor"]);
  });

  it("reads the team's identity and roles when the columns exist, and leaves them out before the migration", () => {
    const after = groupFromRow({ id: "g", number: 3, name: "CARBON", sort: 3, tagline: "T", specialization: "S", motto: "M", mw_group_members: [{ employee_id: "a", coordinator: false, team_role: "Eksekutor" }] });
    expect(after).toMatchObject({ tagline: "T", specialization: "S", motto: "M", members: [{ employeeId: "a", teamRole: "Eksekutor" }] });
    const before = groupFromRow({ id: "g", number: 3, name: "CARBON", sort: 3, mw_group_members: [{ employee_id: "a", coordinator: false }] });
    expect("tagline" in before).toBe(false);
    expect("teamRole" in before.members[0]).toBe(false);
  });
});
