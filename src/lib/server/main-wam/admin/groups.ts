import "server-only";
import { GROUP_IDENTITY_WAITING, type ActivityImport, type ActivityInput, type GroupIdentity, type GroupImport, type GroupInput, type MemberRoleInput, type MembersInput } from "@/lib/main-wam/admin/groups";
import { applyMoves, GROUP_NAME_FIXED, groupNameProblem, sharedNames, type GroupMovesInput } from "@/lib/main-wam/admin/group-moves";
import { ACTIVITY_GROUP_COLUMNS, activityGroupFromRow, GROUP_COLUMNS, GROUP_COLUMNS_IDENTITY, groupFromRow } from "@/lib/main-wam/rows";
import type { MwActivityGroup, MwGroup } from "@/lib/main-wam/types";
import { isSupabaseConfigured, ServiceError } from "../../config";
import { mwMissing, type Read } from "../errors";
import { viewerGroupsChanged } from "../viewer";
import { adminFail, adminWaiting, assertPeople, db, rpcFail } from "./common";

/*
 * Admin WAM → Main WAM → Kelompok (agen E): kelompok and their members (one kelompok per person,
 * one koordinator), and kelompok kegiatan per session (one per person per session). Members are
 * set as a whole through migration 202611200501's functions, in one transaction. Every answer is
 * the whole list again.
 */

export async function adminGroups(): Promise<Read<MwGroup[]>> {
  if (!isSupabaseConfigured()) return { data: [], migrated: false };
  const read = (columns: string) => db().from("mw_groups").select(columns).order("number").limit(200);
  let { data, error } = await read(GROUP_COLUMNS_IDENTITY);
  // Before migration 202612230002: the kelompok without tagline, specialization, motto and roles.
  if (error && mwMissing(error)) ({ data, error } = await read(GROUP_COLUMNS));
  if (error) { if (mwMissing(error)) return { data: [], migrated: false }; adminFail(error); }
  return { data: ((data ?? []) as unknown as Record<string, unknown>[]).map(row => groupFromRow(row)), migrated: true };
}
/** After a write: the kelompok as they are now, and the app's own shared copy let go. */
async function groupsOrWait(): Promise<MwGroup[]> {
  viewerGroupsChanged();
  const { data, migrated } = await adminGroups();
  if (!migrated) throw adminWaiting();
  return data;
}

const groupRefusals = (number?: number) => ({
  duplicate: number ? `Nomor kelompok ${number} sudah dipakai.` : "Nomor kelompok sudah dipakai.",
  inUse: "Kelompok ini sudah punya foto Momen untuk anggotanya, jadi tidak bisa dihapus. Pindahkan anggotanya saja.",
  invalid: "Nomor kelompok 1–99 dan nama 1–40 karakter.",
});

/** A name another kelompok already has is refused (KONTRAK 49), apart from the database's own rules. */
async function assertFreeName(name: string, exceptId?: string): Promise<void> {
  const problem = groupNameProblem(name, await groupsOrWait(), exceptId);
  if (problem) throw new ServiceError(409, problem);
}

export async function createGroup(input: GroupInput): Promise<{ groups: MwGroup[]; id: string }> {
  await assertFreeName(input.name);
  const { data, error } = await db().from("mw_groups").insert({ number: input.number, name: input.name, sort: input.number }).select("id").single();
  if (error) adminFail(error, groupRefusals(input.number));
  return { groups: await groupsOrWait(), id: data.id as string };
}

/**
 * The number of a kelompok. Its name is fixed (GROUP_NAME_FIXED): a name other than the stored one is refused
 * before anything is written, and the name is never part of the update.
 */
export async function updateGroup(id: string, input: GroupInput): Promise<{ groups: MwGroup[] }> {
  const group = (await groupsOrWait()).find(item => item.id === id);
  if (!group) throw new ServiceError(404, "Kelompok tidak ditemukan. Muat ulang halaman.");
  if (input.name !== group.name) throw new ServiceError(409, GROUP_NAME_FIXED);
  const { data, error } = await db().from("mw_groups").update({ number: input.number, sort: input.number }).eq("id", id).select("id");
  if (error) adminFail(error, groupRefusals(input.number));
  if (!data?.length) throw new ServiceError(404, "Kelompok tidak ditemukan. Muat ulang halaman.");
  return { groups: await groupsOrWait() };
}

export async function deleteGroup(id: string): Promise<{ groups: MwGroup[] }> {
  const { data, error } = await db().from("mw_groups").delete().eq("id", id).select("id");
  if (error) adminFail(error, groupRefusals());
  if (!data?.length) throw new ServiceError(404, "Kelompok tidak ditemukan. Muat ulang halaman.");
  return { groups: await groupsOrWait() };
}

/** Exactly these members (people in another kelompok move here) and this koordinator. */
export async function setGroupMembers(id: string, input: MembersInput): Promise<{ groups: MwGroup[] }> {
  await assertPeople(input.employeeIds);
  const { error } = await db().rpc("mw_admin_set_group_members", { p_group: id, p_members: input.employeeIds, p_coordinator: input.coordinatorId });
  if (error) rpcFail(error);
  return { groups: await groupsOrWait() };
}

/**
 * Moves people between kelompok (Admin and Panitia, KONTRAK 49), all or nothing: the kelompok are read
 * fresh, the moves are applied to them (the same function the screen shows its preview with), and only the
 * kelompok that change are saved, through the import's one transaction. A koordinator who moves out leaves
 * their kelompok without one; nobody is left out and nobody is in two kelompok.
 */
export async function moveGroupMembers(input: GroupMovesInput): Promise<{ groups: MwGroup[]; moved: number; lostCoordinators: number }> {
  const groups = await groupsOrWait();
  const result = applyMoves(groups, input.moves);
  if (!result.ok) throw new ServiceError(404, result.error);
  const { plan } = result;
  if (!plan.moves.length) return { groups, moved: 0, lostCoordinators: 0 };
  await assertPeople(plan.moves.map(move => move.employeeId));
  const payload = plan.changed.map(group => ({
    number: group.number, name: group.name, employeeIds: group.members.map(member => member.employeeId),
    coordinatorId: group.members.find(member => member.coordinator)?.employeeId ?? null,
  }));
  const { error } = await db().rpc("mw_admin_import_groups", { p_groups: payload });
  if (error) rpcFail(error, groupRefusals());
  return { groups: await groupsOrWait(), moved: plan.moves.length, lostCoordinators: plan.lostCoordinators.length };
}

/** Who leads a kelompok (a member; the previous koordinator stops), or nobody. */
export async function setGroupCoordinator(id: string, employeeId: string | null): Promise<{ groups: MwGroup[] }> {
  const group = (await groupsOrWait()).find(item => item.id === id);
  if (!group) throw new ServiceError(404, "Kelompok tidak ditemukan. Muat ulang halaman.");
  if (employeeId && !group.members.some(member => member.employeeId === employeeId)) throw new ServiceError(422, "Koordinator harus anggota kelompok ini.");
  const { error } = await db().rpc("mw_admin_set_group_members", { p_group: id, p_members: group.members.map(member => member.employeeId), p_coordinator: employeeId });
  if (error) rpcFail(error);
  return { groups: await groupsOrWait() };
}

/** Refused plainly while the identity columns wait for migration 202612230002 (Admin may see the migration's name). */
function identityFail(error: { code?: string; message?: string }): never {
  if (mwMissing(error)) throw new ServiceError(503, GROUP_IDENTITY_WAITING);
  return adminFail(error, { invalid: "Tagline dan spesialisasi paling panjang 80 karakter, motto 120, peran 40." });
}

/** The team's tagline, specialization and motto. The name is never part of it (GROUP_NAME_FIXED). */
export async function setGroupIdentity(id: string, input: GroupIdentity): Promise<{ groups: MwGroup[] }> {
  const { data, error } = await db().from("mw_groups").update({ tagline: input.tagline, specialization: input.specialization, motto: input.motto }).eq("id", id).select("id");
  if (error) identityFail(error);
  if (!data?.length) throw new ServiceError(404, "Kelompok tidak ditemukan. Muat ulang halaman.");
  return { groups: await groupsOrWait() };
}

/** One member's role in their team; empty clears it. Refused when the person is not in this kelompok. */
export async function setMemberRole(id: string, input: MemberRoleInput): Promise<{ groups: MwGroup[] }> {
  const { data, error } = await db().from("mw_group_members").update({ team_role: input.role }).eq("group_id", id).eq("employee_id", input.employeeId).select("employee_id");
  if (error) identityFail(error);
  if (!data?.length) throw new ServiceError(404, "Orang ini bukan anggota kelompok ini. Muat ulang halaman.");
  return { groups: await groupsOrWait() };
}

/** Kelompok from a sheet: each listed kelompok gets exactly its rows, in one transaction. */
export async function importGroups(input: GroupImport): Promise<{ groups: MwGroup[]; saved: number }> {
  const stored = await groupsOrWait();
  const renamed = input.groups.filter(group => stored.some(existing => existing.number === group.number && existing.name !== group.name));
  if (renamed.length) throw new ServiceError(409, `${GROUP_NAME_FIXED} Kelompok ${renamed.map(group => group.number).join(", ")} harus memakai nama yang sekarang.`);
  const shared = sharedNames(stored, input.groups);
  if (shared.length) throw new ServiceError(409, `Nama kelompok kembar: ${shared.join(" ")} Ganti salah satunya.`);
  await assertPeople(input.groups.flatMap(group => group.employeeIds));
  const { data, error } = await db().rpc("mw_admin_import_groups", { p_groups: input.groups });
  if (error) rpcFail(error, groupRefusals());
  return { groups: await groupsOrWait(), saved: Number(data ?? input.groups.length) };
}

/* ── Kelompok kegiatan ────────────────────────────────────────────────────────────────────────── */

export async function adminActivityGroups(): Promise<Read<MwActivityGroup[]>> {
  if (!isSupabaseConfigured()) return { data: [], migrated: false };
  const { data, error } = await db().from("mw_activity_groups").select(ACTIVITY_GROUP_COLUMNS).order("sort").order("label").limit(1000);
  if (error) { if (mwMissing(error)) return { data: [], migrated: false }; adminFail(error); }
  return { data: (data ?? []).map(row => activityGroupFromRow(row as Record<string, unknown>)), migrated: true };
}
async function activityOrWait(): Promise<MwActivityGroup[]> {
  const { data, migrated } = await adminActivityGroups();
  if (!migrated) throw adminWaiting();
  return data;
}
const activityRefusals = (label?: string) => ({
  duplicate: label ? `${label} sudah ada di sesi ini.` : "Nama kelompok kegiatan sudah ada di sesi ini.",
  inUse: "Sesi ini sudah tidak ada. Muat ulang halaman.",
  invalid: "Nama 1–40 karakter dan catatan paling panjang 200 karakter.",
});

export async function createActivityGroup(input: ActivityInput, members: readonly string[] = []): Promise<{ groups: MwActivityGroup[]; id: string }> {
  const { data, error } = await db().from("mw_activity_groups").insert({ session_id: input.sessionId, kind: input.kind, label: input.label, note: input.note, sort: input.sort }).select("id").single();
  if (error) adminFail(error, activityRefusals(input.label));
  if (members.length) await setActivityMembers(data.id as string, members);
  return { groups: await activityOrWait(), id: data.id as string };
}

/** The fields, and the members when given (moving people inside the session is allowed). */
export async function updateActivityGroup(id: string, input: ActivityInput, members?: readonly string[]): Promise<{ groups: MwActivityGroup[] }> {
  const { data, error } = await db().from("mw_activity_groups").update({ session_id: input.sessionId, kind: input.kind, label: input.label, note: input.note, sort: input.sort }).eq("id", id).select("id");
  if (error) adminFail(error, activityRefusals(input.label));
  if (!data?.length) throw new ServiceError(404, "Kelompok kegiatan tidak ditemukan. Muat ulang halaman.");
  if (members) await setActivityMembers(id, members);
  return { groups: await activityOrWait() };
}

async function setActivityMembers(id: string, members: readonly string[]): Promise<void> {
  await assertPeople(members);
  const { error } = await db().rpc("mw_admin_set_activity_members", { p_group: id, p_members: members });
  if (error) rpcFail(error, { duplicate: "Satu orang hanya boleh di satu kelompok kegiatan per sesi." });
}

export async function deleteActivityGroup(id: string): Promise<{ groups: MwActivityGroup[] }> {
  const { data, error } = await db().from("mw_activity_groups").delete().eq("id", id).select("id");
  if (error) adminFail(error);
  if (!data?.length) throw new ServiceError(404, "Kelompok kegiatan tidak ditemukan. Muat ulang halaman.");
  return { groups: await activityOrWait() };
}

/** Kelompok kegiatan of one session from a sheet, matched by name, in one transaction. */
export async function importActivityGroups(input: ActivityImport): Promise<{ groups: MwActivityGroup[]; saved: number }> {
  await assertPeople(input.groups.flatMap(group => group.employeeIds));
  const { data, error } = await db().rpc("mw_admin_import_activity_groups", { p_session: input.sessionId, p_groups: input.groups });
  if (error) rpcFail(error, activityRefusals());
  return { groups: await activityOrWait(), saved: Number(data ?? input.groups.length) };
}
