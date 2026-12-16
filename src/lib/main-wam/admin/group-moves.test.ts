import { describe, expect, it } from "vitest";
import {
  applyMoves, coordinatorOf, findPeopleWithGroup, GROUP_SIZE, groupCoordinatorSchema, groupMovesSchema, groupNameProblem, groupRenameSchema, groupStats, importPlan, moveLine, sharedNames,
  reverseMoves, sizeNote, sizeState, sizeSummary, sizeWarning, swapMoves,
} from "./group-moves";
import { kelompokGroupId, kelompokPersonId, sampleKelompok, sampleKelompokPeople, sampleKelompokVariant } from "./sample-kelompok";

const groups = sampleKelompok();
const person = (index: number) => kelompokPersonId(index);
const group = (number: number) => groups.find(item => item.number === number)!;
const nameOf = (id: string) => sampleKelompokPeople.find(item => item.id === id)?.fullName ?? "?";
const move = (index: number, to: number) => ({ employeeId: person(index), toGroupId: kelompokGroupId(to) });

describe("sample", () => {
  it("is the real layout: 11 kelompok, 69 people, 5 to 7 each, four people with none", () => {
    expect(groups).toHaveLength(11);
    expect(groups.reduce((sum, item) => sum + item.members.length, 0)).toBe(69);
    expect(groups.map(item => item.members.length).sort().join("")).toBe("66666666777");
    expect(sampleKelompokPeople).toHaveLength(73);
    expect(groupStats(groups, sampleKelompokPeople)).toEqual({ groups: 11, placed: 69, withoutGroup: 4, outOfRange: 0, withoutCoordinator: 11 });
  });
});

describe("size", () => {
  it("is fine from 5 to 7 and a warning outside, never a block", () => {
    expect(GROUP_SIZE).toEqual({ min: 5, max: 7 });
    expect([4, 5, 7, 8].map(sizeState)).toEqual(["kurang", "pas", "pas", "lebih"]);
    expect([4, 6, 8].map(sizeNote)).toEqual(["Di bawah 5", null, "Di atas 7"]);
    expect(sizeWarning({ number: 3, name: "Coban Rondo" }, 4)).toBe("Kelompok 3 · Coban Rondo jadi 4 orang, di bawah 5.");
    expect(sizeWarning({ number: 3, name: "Coban Rondo" }, 8)).toBe("Kelompok 3 · Coban Rondo jadi 8 orang, di atas 7.");
    expect(sizeWarning({ number: 3, name: "Coban Rondo" }, 6)).toBeNull();
  });
  it("counts what the page opens with", () => {
    expect(groupStats(sampleKelompokVariant("ukuran"), sampleKelompokPeople)).toMatchObject({ outOfRange: 2, withoutCoordinator: 11 });
    expect(groupStats(sampleKelompokVariant("koordinator"), sampleKelompokPeople)).toMatchObject({ outOfRange: 0, withoutCoordinator: 7 });
  });
});

describe("one person moves", () => {
  it("leaves the first kelompok one smaller and the second one larger, nothing else changes", () => {
    const result = applyMoves(groups, [move(0, 2)]);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const { plan } = result;
    expect(plan.changed.map(item => [item.number, item.members.length])).toEqual([[1, 6], [2, 7]]);
    expect(plan.sizes.map(item => [item.before, item.after])).toEqual([[7, 6], [6, 7]]);
    expect(plan.warnings).toEqual([]);
    expect(plan.moves).toEqual([move(0, 2)]);
    // The other nine are the very same objects, untouched.
    expect(plan.groups.filter(item => item.number > 2)).toEqual(groups.filter(item => item.number > 2));
    expect(plan.groups.flatMap(item => item.members).length).toBe(69);
  });

  it("warns when a size leaves 5 to 7, and still allows it", () => {
    const small = sampleKelompokVariant("ukuran");
    const result = applyMoves(small, [{ employeeId: small[1].members[0].employeeId, toGroupId: small[4].id }]);
    expect(result.ok && result.plan.warnings).toEqual(["Kelompok 2 · Rome Beauty jadi 3 orang, di bawah 5.", "Kelompok 5 · Songgoriti jadi 9 orang, di atas 7."]);
  });

  it("makes a kelompok without its koordinator when the koordinator goes, and a newcomer never leads", () => {
    const led = sampleKelompokVariant("koordinator");
    const leader = coordinatorOf(led[0])!;
    const result = applyMoves(led, [{ employeeId: leader, toGroupId: led[4].id }]);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.plan.lostCoordinators).toEqual([{ groupId: led[0].id, employeeId: leader }]);
    expect(coordinatorOf(result.plan.groups[0])).toBeNull();
    expect(coordinatorOf(result.plan.groups[4])).toBeNull();
    expect(result.plan.groups[4].members.find(member => member.employeeId === leader)?.coordinator).toBe(false);
    // Someone else moving out keeps the koordinator.
    const other = applyMoves(led, [{ employeeId: led[0].members[0].employeeId, toGroupId: led[4].id }]);
    expect(other.ok && other.plan.lostCoordinators).toEqual([]);
    expect(other.ok && coordinatorOf(other.plan.groups[0])).toBe(leader);
  });

  it("lets someone with no kelompok join one", () => {
    const result = applyMoves(groups, [{ employeeId: person(69), toGroupId: kelompokGroupId(3) }]);
    expect(result.ok && result.plan.changed.map(item => [item.number, item.members.length])).toEqual([[3, 7]]);
    expect(result.ok && result.plan.lostCoordinators).toEqual([]);
  });

  it("ignores a move to the kelompok the person is already in, and refuses a kelompok that is not there", () => {
    const same = applyMoves(groups, [move(0, 1)]);
    expect(same.ok && same.plan.moves).toEqual([]);
    expect(same.ok && same.plan.changed).toEqual([]);
    expect(applyMoves(groups, [{ employeeId: person(0), toGroupId: "00000000-0000-4000-8000-0000000000ff" }])).toEqual({ ok: false, error: "Kelompok tujuan tidak ditemukan. Muat ulang halaman." });
    expect(applyMoves(groups, [move(0, 2), move(0, 3)])).toEqual({ ok: false, error: "Ada orang yang dipindahkan dua kali." });
  });
});

describe("many people move", () => {
  it("takes several people to one kelompok and counts every kelompok they leave", () => {
    const result = applyMoves(groups, [move(0, 3), move(7, 3), move(20, 3)]);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.plan.changed.map(item => [item.number, item.members.length])).toEqual([[1, 6], [2, 5], [3, 9], [4, 6]]);
    expect(result.plan.warnings).toEqual(["Kelompok 3 · Coban Rondo jadi 9 orang, di atas 7."]);
  });
  it("is checked as a request: at least one, at most 100, nobody twice, real ids", () => {
    expect(groupMovesSchema.safeParse({ moves: [] }).error?.issues[0].message).toBe("Pilih orang yang akan dipindahkan.");
    expect(groupMovesSchema.safeParse({ moves: [move(0, 2), move(0, 3)] }).error?.issues[0].message).toBe("Ada orang yang dipindahkan dua kali.");
    expect(groupMovesSchema.safeParse({ moves: Array.from({ length: 101 }, (_, index) => move(index % 73, 2)) }).success).toBe(false);
    expect(groupMovesSchema.safeParse({ moves: [{ employeeId: "bukan-id", toGroupId: kelompokGroupId(2) }] }).success).toBe(false);
    expect(groupMovesSchema.safeParse({ moves: [move(0, 2)] }).success).toBe(true);
  });
});

describe("a swap", () => {
  it("keeps both sizes: each goes to the other's kelompok", () => {
    const moves = swapMoves(groups, person(0), person(7))!;
    expect(moves).toEqual([move(0, 2), { employeeId: person(7), toGroupId: kelompokGroupId(1) }]);
    const result = applyMoves(groups, moves);
    expect(result.ok && result.plan.sizes.map(item => [item.before, item.after])).toEqual([[7, 7], [6, 6]]);
    expect(result.ok && result.plan.warnings).toEqual([]);
    expect(result.ok && result.plan.groups.flatMap(item => item.members).length).toBe(69);
  });
  it("takes both koordinator out when two leaders swap", () => {
    const led = sampleKelompokVariant("koordinator");
    const result = applyMoves(led, swapMoves(led, coordinatorOf(led[0])!, coordinatorOf(led[1])!)!);
    expect(result.ok && result.plan.lostCoordinators).toHaveLength(2);
  });
  it("is not a swap for people in the same kelompok or with none", () => {
    expect(swapMoves(groups, person(0), person(1))).toBeNull();
    expect(swapMoves(groups, person(0), person(70))).toBeNull();
  });
});

describe("the line that says what happens", () => {
  it("names the person and both kelompok", () => {
    expect(moveLine(groups, [move(0, 4)], nameOf)).toBe("Ajeng Contoh dari Kelompok 1 · Manalagi ke Kelompok 4 · Kayutangan");
    expect(moveLine(groups, [{ employeeId: person(70), toGroupId: kelompokGroupId(4) }], nameOf)).toBe(`${nameOf(person(70))} masuk ke Kelompok 4 · Kayutangan`);
    expect(moveLine(groups, [move(0, 4), move(8, 4), move(20, 4)], nameOf)).toBe("3 orang ke Kelompok 4 · Kayutangan");
    expect(moveLine(groups, [move(0, 4), move(8, 5)], nameOf)).toBe("2 orang pindah kelompok");
  });
});

describe("names", () => {
  it("refuses an empty name, one over 40 characters, and another kelompok's (any case, accents ignored)", () => {
    expect(groupNameProblem("  ", groups)).toBe("Tulis nama kelompok.");
    expect(groupNameProblem("x".repeat(41), groups)).toBe("Nama kelompok paling panjang 40 karakter.");
    expect(groupNameProblem("tugu", groups)).toBe("Nama ini sudah dipakai Kelompok 10 · Tugu. Pakai nama lain.");
    expect(groupNameProblem("  Cwie   MIE ", groups)).toBe("Nama ini sudah dipakai Kelompok 8 · Cwie Mie. Pakai nama lain.");
    expect(groupNameProblem("Tugu", groups, kelompokGroupId(10))).toBeNull();
    expect(groupNameProblem("Arjuno", groups)).toBeNull();
    expect(groupNameProblem("x".repeat(40), groups)).toBeNull();
  });
  it("finds names two kelompok would share after an import", () => {
    expect(sharedNames(groups, [{ number: 3, name: "Tugu" }])).toEqual(['"Tugu" dipakai Kelompok 3 dan Kelompok 10.']);
    expect(sharedNames(groups, [{ number: 3, name: "Arjuno" }, { number: 10, name: "Tugu" }])).toEqual([]);
    expect(sharedNames(groups, [{ number: 1, name: "Kawi" }, { number: 2, name: "kawi" }])).toEqual(['"Kawi" dipakai Kelompok 1 dan Kelompok 2.']);
    expect(groupRenameSchema.safeParse({ name: "Arjuno" }).success).toBe(true);
    expect(groupCoordinatorSchema.safeParse({ employeeId: null }).success).toBe(true);
    expect(groupCoordinatorSchema.safeParse({ employeeId: "x" }).success).toBe(false);
  });
});

describe("searching people", () => {
  it("shows each match with the kelompok, or none", () => {
    expect(findPeopleWithGroup(sampleKelompokPeople, groups, "")).toEqual([]);
    const rows = findPeopleWithGroup(sampleKelompokPeople, groups, "ajeng");
    expect(rows).toHaveLength(1);
    expect(rows[0].group?.number).toBe(1);
    expect(findPeopleWithGroup(sampleKelompokPeople, groups, "tantri")[0].group?.number).toBe(11);
    const without = findPeopleWithGroup(sampleKelompokPeople, groups, sampleKelompokPeople[70].name);
    expect(without[0].group).toBeNull();
    expect(findPeopleWithGroup(sampleKelompokPeople, groups, "contoh", 5)).toHaveLength(5);
  });
});

describe("what an import leaves", () => {
  const ids = (from: number, count: number) => Array.from({ length: count }, (_, index) => person(from + index));
  it("lists only the kelompok that change, with sizes before and after", () => {
    // Kelompok 1 keeps its seven; Kelompok 2 gets one of Kelompok 3's people.
    const same = importPlan(groups, [{ number: 1, name: "Manalagi", employeeIds: ids(0, 7) }]);
    expect(same).toEqual({ sizes: [], moved: 0 });
    const moved = importPlan(groups, [{ number: 2, name: "Rome Beauty", employeeIds: [...ids(7, 6), person(13)] }]);
    expect(moved.moved).toBe(1);
    expect(moved.sizes.map(item => [item.number, item.before, item.after])).toEqual([[2, 6, 7], [3, 6, 5]]);
    expect(moved.sizes.every(item => item.warning === null)).toBe(true);
  });
  it("warns about a size outside 5 to 7 and counts a new kelompok from zero", () => {
    const result = importPlan(groups, [{ number: 12, name: "Baru", employeeIds: [person(0), person(1), person(2)] }]);
    expect(result.moved).toBe(3);
    expect(result.sizes.find(item => item.number === 12)).toMatchObject({ before: 0, after: 3, isNew: true, warning: "Kelompok 12 · Baru jadi 3 orang, di bawah 5." });
    expect(result.sizes.find(item => item.number === 1)).toMatchObject({ before: 7, after: 4, warning: "Kelompok 1 · Manalagi jadi 4 orang, di bawah 5." });
  });
  it("lists a rename on its own", () => {
    expect(importPlan(groups, [{ number: 1, name: "Arjuno", employeeIds: ids(0, 7) }]).sizes).toEqual([{ number: 1, name: "Arjuno", before: 7, after: 7, isNew: false, warning: null }]);
  });
});

describe("putting a move back (Batalkan)", () => {
  it("sends each person back to the kelompok they left", () => {
    const moves = [move(14, 4), move(19, 3)];
    expect(reverseMoves(groups, moves)).toEqual([move(14, 3), move(19, 4)]);
    const after = applyMoves(groups, moves);
    expect(after.ok && applyMoves(after.plan.groups, reverseMoves(groups, moves)!).ok).toBe(true);
  });
  it("cannot undo a move of someone who had no kelompok", () => {
    expect(reverseMoves(groups, [move(69, 2)])).toBeNull();
    expect(reverseMoves(groups, [move(14, 4), move(69, 2)])).toBeNull();
  });
});

describe("the sizes line", () => {
  it("says the sizes the kelompok have", () => {
    expect(sizeSummary(groups)).toBe("Ukuran 6 atau 7");
    expect(sizeSummary([group(2), group(3)])).toBe("Ukuran 6");
    expect(sizeSummary(sampleKelompokVariant("ukuran"))).toBe("Ukuran 4 sampai 8");
    expect(sizeSummary([])).toBeNull();
  });
});
