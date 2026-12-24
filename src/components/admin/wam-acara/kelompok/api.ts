import { adminRequest, AdminApiError } from "@/components/admin/shared/api";
import { applyMoves, sharedNames, type Move } from "@/lib/main-wam/admin/group-moves";
import { GROUP_IDENTITY_WAITING, type GroupIdentity, type GroupImport } from "@/lib/main-wam/admin/groups";
import { changesLeft, type TeamPhotoView } from "@/lib/main-wam/kelompok-foto";
import type { MwGroup } from "@/lib/main-wam/types";
import { mainWamAdminApi } from "@/lib/routes";

/*
 * What the Kelompok page asks of the server. Every answer is the whole list of kelompok again, so the
 * page always shows what is saved. `httpApi` calls Admin WAM's routes; `localApi` does the same on a
 * copy in memory (the dev preview and the tests), with the same rules as the server.
 */

export type MoveAnswer = { groups: MwGroup[]; moved: number; lostCoordinators: number };
/** Every kelompok's photo by group id (migration 202612240001). */
export type TeamPhotos = Record<string, TeamPhotoView>;

export type KelompokApi = {
  reload(): Promise<MwGroup[]>;
  move(moves: Move[]): Promise<MoveAnswer>;
  coordinator(groupId: string, employeeId: string | null): Promise<MwGroup[]>;
  importGroups(groups: GroupImport["groups"]): Promise<MwGroup[]>;
  /** The team's tagline, specialization and motto (never the name). */
  identity(groupId: string, input: GroupIdentity): Promise<MwGroup[]>;
  /** One member's role; "" clears it. */
  role(groupId: string, employeeId: string, role: string): Promise<MwGroup[]>;
  /** The kelompok's photo set by the admin (the members' count stays); answers every kelompok's photo. */
  photoUpload(groupId: string, file: File): Promise<TeamPhotos>;
  /** The members' count back to 0, so they may upload 2 times again. */
  photoReset(groupId: string): Promise<TeamPhotos>;
  /** The photo removed (the count stays). */
  photoRemove(groupId: string): Promise<TeamPhotos>;
};

/** A browser-side problem (a photo that cannot be read or shrunk) in the admin's own error type, so the page shows its words. */
const asAdminError = (error: unknown) => (error instanceof AdminApiError || !(error instanceof Error) ? error : new AdminApiError(error.message));

export const httpApi: KelompokApi = {
  async reload() {
    return (await adminRequest<{ groups: MwGroup[] }>(mainWamAdminApi.groups)).data!.groups;
  },
  async move(moves) {
    return (await adminRequest<MoveAnswer>(mainWamAdminApi.groupMove, { method: "POST", body: JSON.stringify({ moves }) })).data!;
  },
  async coordinator(groupId, employeeId) {
    return (await adminRequest<{ groups: MwGroup[] }>(mainWamAdminApi.groupCoordinator(groupId), { method: "PUT", body: JSON.stringify({ employeeId }) })).data!.groups;
  },
  async importGroups(groups) {
    return (await adminRequest<{ groups: MwGroup[] }>(mainWamAdminApi.groups, { method: "POST", body: JSON.stringify({ action: "impor", groups }) })).data!.groups;
  },
  async identity(groupId, input) {
    return (await adminRequest<{ groups: MwGroup[] }>(mainWamAdminApi.group(groupId), { method: "PATCH", body: JSON.stringify(input) })).data!.groups;
  },
  async role(groupId, employeeId, role) {
    return (await adminRequest<{ groups: MwGroup[] }>(mainWamAdminApi.group(groupId), { method: "PATCH", body: JSON.stringify({ employeeId, role }) })).data!.groups;
  },
  async photoUpload(groupId, file) {
    // Loaded on use: Momen's photo pipeline stays out of the page until a photo is picked.
    const { prepareTeamPhoto, uploadTeamPhoto } = await import("@/components/main-wam/peserta/kelompok/fotoUnggah");
    try {
      const blob = await prepareTeamPhoto(file);
      return await uploadTeamPhoto(blob,
        async size => (await adminRequest<{ key: string; uploadUrl: string; token: string }>(mainWamAdminApi.groupPhotoStart(groupId), { method: "POST", body: JSON.stringify({ size }) })).data!,
        async body => (await adminRequest<{ photos: TeamPhotos }>(mainWamAdminApi.groupPhoto(groupId), { method: "PUT", body: JSON.stringify(body) })).data!.photos);
    } catch (error) { throw asAdminError(error); }
  },
  async photoReset(groupId) {
    return (await adminRequest<{ photos: TeamPhotos }>(mainWamAdminApi.groupPhoto(groupId), { method: "PATCH", body: JSON.stringify({ reset: true }) })).data!.photos;
  },
  async photoRemove(groupId) {
    return (await adminRequest<{ photos: TeamPhotos }>(mainWamAdminApi.groupPhoto(groupId), { method: "DELETE" })).data!.photos;
  },
};

/** The same rules on a copy in memory. `fail` makes the next call refuse with that message (to show a failed save). */
export function localApi(start: readonly MwGroup[], options: { fail?: string; delayMs?: number; photos?: TeamPhotos } = {}): KelompokApi {
  let groups = start.map(group => ({ ...group, members: group.members.map(member => ({ ...member })) }));
  let photos: TeamPhotos = { ...(options.photos ?? {}) };
  const photoOf = (groupId: string): TeamPhotoView => photos[groupId] ?? { url: null, changes: 0, left: changesLeft(0), ready: true };
  const setPhoto = (groupId: string, change: Partial<TeamPhotoView>) => {
    const next = { ...photoOf(groupId), ...change };
    photos = { ...photos, [groupId]: { ...next, left: changesLeft(next.changes) } };
    return { ...photos };
  };
  const wait = () => new Promise<void>(resolve => setTimeout(resolve, options.delayMs ?? 0));
  const refuse = () => { if (options.fail) throw new AdminApiError(options.fail); };
  const copy = () => groups.map(group => ({ ...group, members: group.members.map(member => ({ ...member })) }));
  const withMembers = (id: string, members: MwGroup["members"]) => { groups = groups.map(group => (group.id === id ? { ...group, members } : group)); };
  return {
    async reload() { await wait(); return copy(); },
    async move(moves) {
      await wait(); refuse();
      const result = applyMoves(groups, moves);
      if (!result.ok) throw new AdminApiError(result.error, undefined, 404);
      for (const group of result.plan.changed) withMembers(group.id, group.members);
      return { groups: copy(), moved: result.plan.moves.length, lostCoordinators: result.plan.lostCoordinators.length };
    },
    async coordinator(groupId, employeeId) {
      await wait(); refuse();
      const group = groups.find(item => item.id === groupId);
      if (!group) throw new AdminApiError("Kelompok tidak ditemukan. Muat ulang halaman.", undefined, 404);
      if (employeeId && !group.members.some(member => member.employeeId === employeeId)) throw new AdminApiError("Koordinator harus anggota kelompok ini.", undefined, 422);
      withMembers(groupId, group.members.map(member => ({ ...member, coordinator: member.employeeId === employeeId })));
      return copy();
    },
    async importGroups(pasted) {
      await wait(); refuse();
      const shared = sharedNames(groups, pasted);
      if (shared.length) throw new AdminApiError(`Nama kelompok kembar: ${shared.join(" ")} Ganti salah satunya.`, undefined, 409);
      const placed = new Set(pasted.flatMap(group => group.employeeIds));
      const next = groups.map(group => ({ ...group, members: group.members.filter(member => !placed.has(member.employeeId)) }));
      for (const item of pasted) {
        const members = item.employeeIds.map(employeeId => ({ employeeId, coordinator: employeeId === item.coordinatorId }));
        const index = next.findIndex(group => group.number === item.number);
        if (index >= 0) next[index] = { ...next[index], name: item.name, members };
        else next.push({ id: `local-${item.number}`, number: item.number, name: item.name, sort: item.number, members });
      }
      groups = next.sort((a, b) => a.number - b.number);
      return copy();
    },
    // Before migration 202612230002 a kelompok has no identity fields at all (undefined): refused like the server does.
    async identity(groupId, input) {
      await wait(); refuse();
      const group = groups.find(item => item.id === groupId);
      if (!group) throw new AdminApiError("Kelompok tidak ditemukan. Muat ulang halaman.", undefined, 404);
      if (group.tagline === undefined) throw new AdminApiError(GROUP_IDENTITY_WAITING, undefined, 503);
      groups = groups.map(item => (item.id === groupId ? { ...item, tagline: input.tagline.trim(), specialization: input.specialization.trim(), motto: input.motto.trim() } : item));
      return copy();
    },
    async role(groupId, employeeId, role) {
      await wait(); refuse();
      const group = groups.find(item => item.id === groupId);
      if (!group) throw new AdminApiError("Kelompok tidak ditemukan. Muat ulang halaman.", undefined, 404);
      if (group.tagline === undefined) throw new AdminApiError(GROUP_IDENTITY_WAITING, undefined, 503);
      if (!group.members.some(member => member.employeeId === employeeId)) throw new AdminApiError("Orang ini bukan anggota kelompok ini. Muat ulang halaman.", undefined, 404);
      withMembers(groupId, group.members.map(member => (member.employeeId === employeeId ? { ...member, teamRole: role } : member)));
      return copy();
    },
    async photoUpload(groupId, file) {
      await wait(); refuse();
      const url = typeof URL.createObjectURL === "function" ? URL.createObjectURL(file) : `local-foto-${groupId}`;
      return setPhoto(groupId, { url });
    },
    async photoReset(groupId) { await wait(); refuse(); return setPhoto(groupId, { changes: 0 }); },
    async photoRemove(groupId) { await wait(); refuse(); return setPhoto(groupId, { url: null }); },
  };
}
