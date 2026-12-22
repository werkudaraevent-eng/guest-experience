import { beforeEach, describe, expect, it, vi } from "vitest";
import { coordinatorOf } from "@/lib/main-wam/admin/group-moves";
import { kelompokGroupId, kelompokPersonId, sampleKelompokVariant } from "@/lib/main-wam/admin/sample-kelompok";
import type { MwGroup } from "@/lib/main-wam/types";

/*
 * Kelompok's server writers against a stand-in database (KONTRAK 49): people move between kelompok through
 * the import's one transaction with only the kelompok that change, a koordinator who moves out leaves their
 * kelompok without one, a swap keeps both sizes, a koordinator must be a member, a kelompok keeps its name
 * (names are fixed), no two kelompok share a name, and nothing is written when there is nothing to do or the people are not active employees.
 */
type Call = { table: string; op: string; args: unknown[]; filters: [string, unknown][] };
const db = vi.hoisted(() => ({
  calls: [] as Call[],
  answer: (() => ({ data: [], error: null })) as (call: Call) => { data: unknown; error: unknown },
}));

function builder(table: string) {
  const call: Call = { table, op: "select", args: [], filters: [] };
  const chain: Record<string, unknown> = {};
  for (const op of ["insert", "update", "upsert", "delete"]) chain[op] = (...args: unknown[]) => { call.op = op; call.args = args; return chain; };
  chain.select = (...args: unknown[]) => { if (call.op === "select") call.args = args; return chain; };
  for (const name of ["eq", "in", "is", "gt", "lte"]) chain[name] = (column: string, value: unknown) => { call.filters.push([`${name}:${column}`, value]); return chain; };
  for (const name of ["order", "limit", "range", "single", "maybeSingle"]) chain[name] = () => chain;
  chain.then = (resolve: (value: unknown) => void) => { db.calls.push(call); resolve(db.answer(call)); };
  return chain;
}
vi.mock("../../supabase/admin", () => ({ createPrivilegedClient: () => ({ from: builder, rpc: (name: string, args: unknown) => (builder(`rpc:${name}`).insert as (value: unknown) => unknown)(args) }) }));
vi.mock("../../admin-session", () => ({ currentAdmin: async () => ({ kind: "person", role: "admin", name: "Admin Contoh", employeeId: "33333333-3333-4333-8333-333333333333" }) }));
vi.mock("../people", () => ({ mainWamPeople: async () => new Map() }));
vi.mock("../../config", async importActual => ({ ...(await importActual<object>()), isSupabaseConfigured: () => true }));

const { moveGroupMembers, setGroupCoordinator, updateGroup, createGroup, importGroups } = await import("./groups");

const rowsOf = (groups: readonly MwGroup[]) => groups.map(group => ({
  id: group.id, number: group.number, name: group.name, sort: group.sort,
  mw_group_members: group.members.map(member => ({ employee_id: member.employeeId, coordinator: member.coordinator })),
}));

let groups: MwGroup[];
let inactive: string[];
const rpc = (name: string) => db.calls.filter(call => call.table === `rpc:${name}`);
const person = (index: number) => kelompokPersonId(index);
const group = (number: number) => kelompokGroupId(number);

beforeEach(() => {
  db.calls = [];
  groups = sampleKelompokVariant("koordinator");
  inactive = [];
  db.answer = call => {
    if (call.table === "mw_groups" && call.op === "select") return { data: rowsOf(groups), error: null };
    if (call.table === "mw_groups" && call.op === "update") return { data: [{ id: (call.filters.find(([name]) => name === "eq:id")?.[1] as string) }], error: null };
    if (call.table === "mw_groups" && call.op === "insert") return { data: { id: "new-group" }, error: null };
    if (call.table === "employees") return { data: (call.filters.find(([name]) => name === "in:id")![1] as string[]).filter(id => !inactive.includes(id)).map(id => ({ id })), error: null };
    return { data: 1, error: null };
  };
});

const payload = () => (rpc("mw_admin_import_groups")[0].args[0] as { p_groups: { number: number; name: string; employeeIds: string[]; coordinatorId: string | null }[] }).p_groups;

describe("moveGroupMembers", () => {
  it("saves only the two kelompok that change, through the import's one transaction", async () => {
    const mover = groups[2].members.find(member => !member.coordinator)!.employeeId;
    const result = await moveGroupMembers({ moves: [{ employeeId: mover, toGroupId: group(5) }] });
    expect(rpc("mw_admin_set_group_members")).toHaveLength(0);
    const sent = payload();
    expect(sent.map(item => item.number)).toEqual([3, 5]);
    expect(sent[0].employeeIds).not.toContain(mover);
    expect(sent[0].employeeIds).toHaveLength(groups[2].members.length - 1);
    expect(sent[1].employeeIds).toContain(mover);
    expect(sent[1].employeeIds).toHaveLength(groups[4].members.length + 1);
    // Each keeps its own name, and the koordinator who stays stays.
    expect(sent.map(item => item.name)).toEqual([groups[2].name, groups[4].name]);
    expect(sent[0].coordinatorId).toBe(coordinatorOf(groups[2]));
    expect(result).toMatchObject({ moved: 1, lostCoordinators: 0 });
  });

  it("leaves the kelompok without a koordinator when the koordinator moves out, and the newcomer never leads", async () => {
    const leader = coordinatorOf(groups[0])!;
    const result = await moveGroupMembers({ moves: [{ employeeId: leader, toGroupId: group(2) }] });
    const sent = payload();
    expect(sent.find(item => item.number === 1)!.coordinatorId).toBeNull();
    expect(sent.find(item => item.number === 2)!.coordinatorId).toBe(coordinatorOf(groups[1]));
    expect(sent.find(item => item.number === 2)!.employeeIds).toContain(leader);
    expect(result.lostCoordinators).toBe(1);
  });

  it("swaps two people in one call so both sizes stay", async () => {
    const a = groups[3].members.find(member => !member.coordinator)!.employeeId;
    const b = groups[5].members.find(member => !member.coordinator)!.employeeId;
    const result = await moveGroupMembers({ moves: [{ employeeId: a, toGroupId: group(6) }, { employeeId: b, toGroupId: group(4) }] });
    const sent = payload();
    expect(sent.map(item => [item.number, item.employeeIds.length])).toEqual([[4, groups[3].members.length], [6, groups[5].members.length]]);
    expect(sent[0].employeeIds).toContain(b);
    expect(sent[1].employeeIds).toContain(a);
    expect(result.moved).toBe(2);
  });

  it("puts someone with no kelompok into one, and several people into one kelompok", async () => {
    await moveGroupMembers({ moves: [{ employeeId: person(69), toGroupId: group(2) }, { employeeId: person(70), toGroupId: group(2) }] });
    const sent = payload();
    expect(sent).toHaveLength(1);
    expect(sent[0].number).toBe(2);
    expect(sent[0].employeeIds).toEqual(expect.arrayContaining([person(69), person(70)]));
    expect(sent[0].employeeIds).toHaveLength(groups[1].members.length + 2);
  });

  it("does not touch the database when everyone is already in that kelompok", async () => {
    const already = groups[2].members[1].employeeId;
    const result = await moveGroupMembers({ moves: [{ employeeId: already, toGroupId: group(3) }] });
    expect(result.moved).toBe(0);
    expect(db.calls.some(call => call.table === "employees" || call.table.startsWith("rpc:"))).toBe(false);
  });

  it("refuses a kelompok that no longer exists, in words, without writing", async () => {
    await expect(moveGroupMembers({ moves: [{ employeeId: person(0), toGroupId: "00000000-0000-4000-8702-000000000099" }] })).rejects.toMatchObject({ status: 404, message: "Kelompok tujuan tidak ditemukan. Muat ulang halaman." });
    expect(rpc("mw_admin_import_groups")).toHaveLength(0);
  });

  it("refuses someone who is not an active employee, without writing", async () => {
    inactive = [person(69)];
    await expect(moveGroupMembers({ moves: [{ employeeId: person(69), toGroupId: group(2) }] })).rejects.toMatchObject({ status: 422, message: "Ada satu orang yang tidak ada di Data karyawan atau sudah nonaktif." });
    expect(rpc("mw_admin_import_groups")).toHaveLength(0);
  });

  it("answers 'menunggu pembaruan sistem' while the database function is missing", async () => {
    const answer = db.answer;
    db.answer = call => (call.table === "rpc:mw_admin_import_groups" ? { data: null, error: { code: "42883", message: "function mw_admin_import_groups does not exist" } } : answer(call));
    await expect(moveGroupMembers({ moves: [{ employeeId: person(69), toGroupId: group(2) }] })).rejects.toMatchObject({ status: 503 });
  });
});

describe("setGroupCoordinator", () => {
  it("makes a member the koordinator through the members function with the current people", async () => {
    const member = groups[1].members[2].employeeId;
    await setGroupCoordinator(group(2), member);
    const [call] = rpc("mw_admin_set_group_members");
    const sent = call.args[0] as { p_group: string; p_members: string[]; p_coordinator: string };
    expect(sent).toMatchObject({ p_group: group(2), p_coordinator: member });
    // The same people, whatever the order (the koordinator is read first).
    expect([...sent.p_members].sort()).toEqual(groups[1].members.map(item => item.employeeId).sort());
  });

  it("can leave a kelompok without a koordinator", async () => {
    await setGroupCoordinator(group(1), null);
    expect(rpc("mw_admin_set_group_members")[0].args[0]).toMatchObject({ p_group: group(1), p_coordinator: null });
  });

  it("refuses someone who is not in the kelompok, and a kelompok that is gone", async () => {
    await expect(setGroupCoordinator(group(2), person(69))).rejects.toMatchObject({ status: 422, message: "Koordinator harus anggota kelompok ini." });
    await expect(setGroupCoordinator("00000000-0000-4000-8702-000000000099", null)).rejects.toMatchObject({ status: 404 });
    expect(rpc("mw_admin_set_group_members")).toHaveLength(0);
  });
});

describe("names (Admin and Panitia, KONTRAK 49)", () => {
  it("refuses a rename, whatever the new name, without writing: kelompok names are fixed", async () => {
    const fixed = { status: 409, message: "Nama kelompok tetap dan tidak bisa diganti." };
    await expect(updateGroup(group(4), { number: 4, name: "Arjuno" })).rejects.toMatchObject(fixed);
    await expect(updateGroup(group(4), { number: 4, name: groups[0].name })).rejects.toMatchObject(fixed);
    await expect(updateGroup(group(4), { number: 4, name: groups[3].name.toLowerCase() })).rejects.toMatchObject(fixed);
    expect(db.calls.some(call => call.table === "mw_groups" && call.op !== "select")).toBe(false);
  });

  it("renumbers a kelompok that keeps its own name, and never writes the name", async () => {
    await updateGroup(group(4), { number: 14, name: groups[3].name });
    const update = db.calls.find(call => call.table === "mw_groups" && call.op === "update")!;
    expect(update.args[0]).toEqual({ number: 14, sort: 14 });
    expect(update.filters).toEqual([["eq:id", group(4)]]);
  });

  it("refuses a new kelompok with a name another kelompok has, without writing", async () => {
    await expect(createGroup({ number: 12, name: groups[0].name })).rejects.toMatchObject({ status: 409 });
    expect(db.calls.some(call => call.table === "mw_groups" && call.op !== "select")).toBe(false);
  });

  it("refuses a kelompok that is gone", async () => {
    await expect(updateGroup("00000000-0000-4000-8702-000000000099", { number: 4, name: "Baru" })).rejects.toMatchObject({ status: 404 });
  });

  it("refuses an import where two kelompok would share a name, naming them", async () => {
    const a = groups[0], b = groups[1];
    await expect(importGroups({ groups: [{ number: 2, name: a.name, employeeIds: [b.members[0].employeeId], coordinatorId: null }] })).rejects.toMatchObject({ status: 409 });
    expect(rpc("mw_admin_import_groups")).toHaveLength(0);
  });

  it("refuses an import that would give an existing kelompok another name, without writing", async () => {
    const a = groups[0];
    await expect(importGroups({ groups: [{ number: a.number, name: "Nama Lain", employeeIds: [a.members[0].employeeId], coordinatorId: null }] }))
      .rejects.toMatchObject({ status: 409, message: expect.stringContaining("Nama kelompok tetap") });
    expect(rpc("mw_admin_import_groups")).toHaveLength(0);
  });
});
