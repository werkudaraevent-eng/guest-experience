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

// 6 kelompok x 10:
// 1 Paralayang: 0..9
// 2 Jodipan: 10..19
// 3 Tugu: 20..29
// 4 Kayutangan: 30..39
// 5 Cangar: 40..49
// 6 Coban Rondo: 50..59
// Ungrouped: 60..63

describe("sample", () => {
  it("is the agreed layout: 6 kelompok, 60 people, 10 each, four people with none", () => {
    expect(groups).toHaveLength(6);
    expect(groups.reduce((sum, item) => sum + item.members.length, 0)).toBe(60);
    expect(groups.map(item => item.members.length)).toEqual([10, 10, 10, 10, 10, 10]);
    expect(sampleKelompokPeople).toHaveLength(64);
    expect(groupStats(groups, sampleKelompokPeople)).toEqual({ groups: 6, placed: 60, withoutGroup: 4, outOfRange: 0, withoutCoordinator: 6 });
  });
});

describe("size", () => {
  it("is fine from 9 to 11 and a warning outside, never a block", () => {
    expect(GROUP_SIZE).toEqual({ min: 9, max: 11 });
    expect([8, 9, 11, 12].map(sizeState)).toEqual(["kurang", "pas", "pas", "lebih"]);
    expect([8, 10, 12].map(sizeNote)).toEqual(["Di bawah 9", null, "Di atas 11"]);
    expect(sizeWarning({ number: 3, name: "Tugu" }, 8)).toBe("Kelompok 3 · Tugu jadi 8 orang, di bawah 9.");
    expect(sizeWarning({ number: 3, name: "Tugu" }, 12)).toBe("Kelompok 3 · Tugu jadi 12 orang, di atas 11.");
    expect(sizeWarning({ number: 3, name: "Tugu" }, 10)).toBeNull();
  });
  it("counts what the page opens with", () => {
    expect(groupStats(sampleKelompokVariant("ukuran"), sampleKelompokPeople)).toMatchObject({ outOfRange: 2, withoutCoordinator: 6 });
    expect(groupStats(sampleKelompokVariant("koordinator"), sampleKelompokPeople)).toMatchObject({ outOfRange: 0, withoutCoordinator: 2 });
  });
});

describe("one person moves", () => {
  it("leaves the first kelompok one smaller and the second one larger, nothing else changes", () => {
    const result = applyMoves(groups, [move(0, 2)]);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const { plan } = result;
    expect(plan.changed.map(item => [item.number, item.members.length])).toEqual([[1, 9], [2, 11]]);
    expect(plan.sizes.map(item => [item.before, item.after])).toEqual([[10, 9], [10, 11]]);
    expect(plan.warnings).toEqual([]);
    expect(plan.moves).toEqual([move(0, 2)]);
    expect(plan.groups.filter(item => item.number > 2)).toEqual(groups.filter(item => item.number > 2));
    expect(plan.groups.flatMap(item => item.members).length).toBe(60);
  });

  it("warns when a size leaves 9 to 11, and still allows it", () => {
    const small = sampleKelompokVariant("ukuran");
    const result = applyMoves(small, [{ employeeId: small[1].members[0].employeeId, toGroupId: small[4].id }]);
    expect(result.ok && result.plan.warnings).toEqual(["Kelompok 2 · Jodipan jadi 7 orang, di bawah 9.", "Kelompok 5 · Cangar jadi 13 orang, di atas 11."]);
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
    const other = applyMoves(led, [{ employeeId: led[0].members[0].employeeId, toGroupId: led[4].id }]);
    expect(other.ok && other.plan.lostCoordinators).toEqual([]);
    expect(other.ok && coordinatorOf(other.plan.groups[0])).toBe(leader);
  });

  it("lets someone with no kelompok join one", () => {
    const result = applyMoves(groups, [{ employeeId: person(60), toGroupId: kelompokGroupId(3) }]);
    expect(result.ok && result.plan.changed.map(item => [item.number, item.members.length])).toEqual([[3, 11]]);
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
    const result = applyMoves(groups, [move(0, 3), move(10, 3), move(30, 3)]);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.plan.changed.map(item => [item.number, item.members.length])).toEqual([[1, 9], [2, 9], [3, 13], [4, 9]]);
    expect(result.plan.warnings).toEqual(["Kelompok 3 · Tugu jadi 13 orang, di atas 11."]);
  });
  it("is checked as a request: at least one, at most 100, nobody twice, real ids", () => {
    expect(groupMovesSchema.safeParse({ moves: [] }).error?.issues[0].message).toBe("Pilih orang yang akan dipindahkan.");
    expect(groupMovesSchema.safeParse({ moves: [move(0, 2), move(0, 3)] }).error?.issues[0].message).toBe("Ada orang yang dipindahkan dua kali.");
    expect(groupMovesSchema.safeParse({ moves: Array.from({ length: 101 }, (_, index) => move(index % 64, 2)) }).success).toBe(false);
    expect(groupMovesSchema.safeParse({ moves: [{ employeeId: "bukan-id", toGroupId: kelompokGroupId(2) }] }).success).toBe(false);
    expect(groupMovesSchema.safeParse({ moves: [move(0, 2)] }).success).toBe(true);
  });
});

describe("a swap", () => {
  it("keeps both sizes: each goes to the other's kelompok", () => {
    const moves = swapMoves(groups, person(0), person(10))!;
    expect(moves).toEqual([move(0, 2), { employeeId: person(10), toGroupId: kelompokGroupId(1) }]);
    const result = applyMoves(groups, moves);
    expect(result.ok && result.plan.sizes.map(item => [item.before, item.after])).toEqual([[10, 10], [10, 10]]);
    expect(result.ok && result.plan.warnings).toEqual([]);
    expect(result.ok && result.plan.groups.flatMap(item => item.members).length).toBe(60);
  });
  it("takes both koordinator out when two leaders swap", () => {
    const led = sampleKelompokVariant("koordinator");
    const result = applyMoves(led, swapMoves(led, coordinatorOf(led[0])!, coordinatorOf(led[1])!)!);
    expect(result.ok && result.plan.lostCoordinators).toHaveLength(2);
  });
  it("is not a swap for people in the same kelompok or with none", () => {
    expect(swapMoves(groups, person(0), person(1))).toBeNull();
    expect(swapMoves(groups, person(0), person(60))).toBeNull();
  });
});

describe("the line that says what happens", () => {
  it("names the person and both kelompok", () => {
    expect(moveLine(groups, [move(0, 4)], nameOf)).toBe("Ajeng Contoh dari Kelompok 1 · Paralayang ke Kelompok 4 · Kayutangan");
    expect(moveLine(groups, [{ employeeId: person(60), toGroupId: kelompokGroupId(4) }], nameOf)).toBe(`${nameOf(person(60))} masuk ke Kelompok 4 · Kayutangan`);
    expect(moveLine(groups, [move(0, 4), move(10, 4), move(20, 4)], nameOf)).toBe("3 orang ke Kelompok 4 · Kayutangan");
    expect(moveLine(groups, [move(0, 4), move(10, 5)], nameOf)).toBe("2 orang pindah kelompok");
  });
});

describe("names", () => {
  it("refuses an empty name, one over 40 characters, and another kelompok's (any case, accents ignored)", () => {
    expect(groupNameProblem("  ", groups)).toBe("Tulis nama kelompok.");
    expect(groupNameProblem("x".repeat(41), groups)).toBe("Nama kelompok paling panjang 40 karakter.");
    expect(groupNameProblem("tugu", groups)).toBe("Nama ini sudah dipakai Kelompok 3 · Tugu. Pakai nama lain.");
    expect(groupNameProblem("  coban   RONDO ", groups)).toBe("Nama ini sudah dipakai Kelompok 6 · Coban Rondo. Pakai nama lain.");
    expect(groupNameProblem("Tugu", groups, kelompokGroupId(3))).toBeNull();
    expect(groupNameProblem("Arjuno", groups)).toBeNull();
    expect(groupNameProblem("x".repeat(40), groups)).toBeNull();
  });
  it("finds names two kelompok would share after an import", () => {
    expect(sharedNames(groups, [{ number: 1, name: "Tugu" }])).toEqual(['"Tugu" dipakai Kelompok 1 dan Kelompok 3.']);
    expect(sharedNames(groups, [{ number: 1, name: "Arjuno" }, { number: 3, name: "Tugu" }])).toEqual([]);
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
    expect(findPeopleWithGroup(sampleKelompokPeople, groups, "juwita")[0].group?.number).toBe(6);
    const without = findPeopleWithGroup(sampleKelompokPeople, groups, sampleKelompokPeople[60].name);
    expect(without[0].group).toBeNull();
    expect(findPeopleWithGroup(sampleKelompokPeople, groups, "contoh", 5)).toHaveLength(5);
  });
});

describe("what an import leaves", () => {
  const ids = (from: number, count: number) => Array.from({ length: count }, (_, index) => person(from + index));
  it("lists only the kelompok that change, with sizes before and after", () => {
    const same = importPlan(groups, [{ number: 1, name: "Paralayang", employeeIds: ids(0, 10) }]);
    expect(same).toEqual({ sizes: [], moved: 0 });
    const moved = importPlan(groups, [{ number: 2, name: "Jodipan", employeeIds: [...ids(10, 10), person(20)] }]);
    expect(moved.moved).toBe(1);
    expect(moved.sizes.map(item => [item.number, item.before, item.after])).toEqual([[2, 10, 11], [3, 10, 9]]);
    expect(moved.sizes.every(item => item.warning === null)).toBe(true);
  });
  it("warns about a size outside 9 to 11 and counts a new kelompok from zero", () => {
    const result = importPlan(groups, [{ number: 7, name: "Baru", employeeIds: [person(0), person(1), person(2)] }]);
    expect(result.moved).toBe(3);
    expect(result.sizes.find(item => item.number === 7)).toMatchObject({ before: 0, after: 3, isNew: true, warning: "Kelompok 7 · Baru jadi 3 orang, di bawah 9." });
    expect(result.sizes.find(item => item.number === 1)).toMatchObject({ before: 10, after: 7, warning: "Kelompok 1 · Paralayang jadi 7 orang, di bawah 9." });
  });
  it("lists a rename on its own", () => {
    expect(importPlan(groups, [{ number: 1, name: "Arjuno", employeeIds: ids(0, 10) }]).sizes).toEqual([{ number: 1, name: "Arjuno", before: 10, after: 10, isNew: false, warning: null }]);
  });
});

describe("putting a move back (Batalkan)", () => {
  it("sends each person back to the kelompok they left", () => {
    const moves = [move(20, 4), move(30, 3)];
    expect(reverseMoves(groups, moves)).toEqual([move(20, 3), move(30, 4)]);
    const after = applyMoves(groups, moves);
    expect(after.ok && applyMoves(after.plan.groups, reverseMoves(groups, moves)!).ok).toBe(true);
  });
  it("cannot undo a move of someone who had no kelompok", () => {
    expect(reverseMoves(groups, [move(60, 2)])).toBeNull();
    expect(reverseMoves(groups, [move(20, 4), move(60, 2)])).toBeNull();
  });
});

describe("the sizes line", () => {
  it("says the sizes the kelompok have", () => {
    expect(sizeSummary(groups)).toBe("Ukuran 10");
    expect(sizeSummary([group(2), group(3)])).toBe("Ukuran 10");
    expect(sizeSummary(sampleKelompokVariant("ukuran"))).toBe("Ukuran 8 sampai 12");
    expect(sizeSummary([])).toBeNull();
  });
});
