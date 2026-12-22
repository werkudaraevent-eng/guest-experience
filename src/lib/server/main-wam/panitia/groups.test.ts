import { beforeEach, describe, expect, it, vi } from "vitest";
import { kelompokGroupId, kelompokPersonId, sampleKelompok, sampleKelompokPeople } from "@/lib/main-wam/admin/sample-kelompok";
import type { MwGroup } from "@/lib/main-wam/types";

/*
 * Kelompok for panitia (K09, KONTRAK 49): the board lists the kelompok and the people panitia can offer a
 * kelompok (everyone at the event, plus whoever already sits in one), by nama panggilan and department
 * only. A koordinator change goes through Admin's own writer; a rename is refused (names are fixed).
 */

const state = vi.hoisted(() => ({
  groups: [] as MwGroup[],
  migrated: true,
  attendees: [] as string[],
  people: new Map<string, { id: string; name: string; department: string }>(),
  calls: [] as string[],
}));

vi.mock("server-only", () => ({}));
vi.mock("../read", () => ({ listGroupsReal: async () => ({ data: state.groups, migrated: state.migrated }) }));
vi.mock("../people", () => ({ mainWamPeople: async () => state.people, mainWamAttendees: async () => state.attendees }));
vi.mock("../admin/groups", () => ({
  setGroupCoordinator: async (id: string, employeeId: string | null) => { state.calls.push(`koordinator:${id}:${employeeId}`); return { groups: state.groups }; },
}));

const { changeGroup, groupsBoard } = await import("./groups");

beforeEach(() => {
  state.groups = sampleKelompok();
  state.migrated = true;
  state.people = new Map(sampleKelompokPeople.map(person => [person.id, { id: person.id, name: person.name, department: person.department }]));
  state.attendees = sampleKelompokPeople.map(person => person.id);
  state.calls = [];
});

describe("Kelompok's board for panitia", () => {
  it("lists the kelompok and everyone at the event, by nama panggilan and department, sorted by name", async () => {
    const board = await groupsBoard();
    expect(board.migrated).toBe(true);
    expect(board.groups).toHaveLength(6);
    expect(board.people).toHaveLength(sampleKelompokPeople.length);
    expect(board.people.every(person => person.attendee)).toBe(true);
    expect(Object.keys(board.people[0]).sort()).toEqual(["attendee", "department", "id", "name"]);
    // Sorted by name.
    const names = board.people.map(person => person.name);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, "id")));
  });

  it("keeps someone who sits in a kelompok but is not at the event (so the list still names them), marked as not attending", async () => {
    const outsider = kelompokPersonId(0);
    state.attendees = state.attendees.filter(id => id !== outsider);
    const board = await groupsBoard();
    const found = board.people.find(person => person.id === outsider);
    expect(found?.attendee).toBe(false);
    expect(board.people).toHaveLength(sampleKelompokPeople.length);
  });

  it("leaves out someone who is in neither the event nor a kelompok, and a person it cannot look up", async () => {
    const stray = "00000000-0000-4000-8701-000000009999";
    state.people.set(stray, { id: stray, name: "Zara Contoh", department: "CoE" });
    state.people.delete(kelompokPersonId(1));
    const board = await groupsBoard();
    expect(board.people.find(person => person.id === stray)).toBeUndefined();
    expect(board.people.find(person => person.id === kelompokPersonId(1))).toBeUndefined();
  });

  it("says so when the kelompok are not set up yet", async () => {
    state.groups = [];
    state.migrated = false;
    expect(await groupsBoard()).toMatchObject({ groups: [], migrated: false });
  });
});

describe("a change to one kelompok", () => {
  const id = kelompokGroupId(4);
  const leader = kelompokPersonId(19);

  it("says who leads, and null empties the koordinator", async () => {
    await changeGroup(id, { coordinatorId: leader });
    await changeGroup(id, { coordinatorId: null });
    expect(state.calls).toEqual([`koordinator:${id}:${leader}`, `koordinator:${id}:null`]);
  });

  it("refuses a rename whole, even with a koordinator in the same patch, without writing", async () => {
    const fixed = { status: 409, message: "Nama kelompok tetap dan tidak bisa diganti." };
    await expect(changeGroup(id, { name: "Arjuno" })).rejects.toMatchObject(fixed);
    await expect(changeGroup(id, { name: "Arjuno", coordinatorId: leader })).rejects.toMatchObject(fixed);
    expect(state.calls).toEqual([]);
  });
});
