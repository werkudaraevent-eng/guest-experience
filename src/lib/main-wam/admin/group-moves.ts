import { z } from "zod";
import type { MwGroup } from "../types";
import { groupByPerson, groupInputSchema, groupLabel, ungrouped, type GroupPaste } from "./groups";
import type { AdminPerson } from "./people";
import { fold } from "./tsv";

/*
 * Admin and Panitia → Kelompok (KONTRAK 49): renaming a kelompok and moving people between kelompok, one
 * person or many, or a swap of two. Pure: the page shows what a move does before it is saved (sizes
 * before and after, a koordinator who leaves), and the server applies the same function to the kelompok
 * it reads fresh, so the screen and the database never disagree about what a move means.
 */

/** WAM 2026's size of a kelompok (6 kelompok x 10 orang, toleransi 9 sampai 11). Outside it is a warning, never a block. */
export const GROUP_SIZE = { min: 9, max: 11 } as const;
export type SizeState = "kurang" | "pas" | "lebih";

export function sizeState(size: number): SizeState {
  return size < GROUP_SIZE.min ? "kurang" : size > GROUP_SIZE.max ? "lebih" : "pas";
}
/** "Di bawah 9" or "Di atas 11" for a size outside the range, else null. */
export function sizeNote(size: number): string | null {
  const state = sizeState(size);
  return state === "kurang" ? `Di bawah ${GROUP_SIZE.min}` : state === "lebih" ? `Di atas ${GROUP_SIZE.max}` : null;
}
/** "Kelompok 3 · CARBON jadi 8 orang, di bawah 9." when a size leaves the range, else null. */
export function sizeWarning(group: Pick<MwGroup, "number" | "name">, size: number): string | null {
  const state = sizeState(size);
  if (state === "pas") return null;
  return `${groupLabel(group)} jadi ${size} orang, ${state === "kurang" ? `di bawah ${GROUP_SIZE.min}` : `di atas ${GROUP_SIZE.max}`}.`;
}

/* ── Requests ─────────────────────────────────────────────────────────────────────────────────── */

export const MAX_MOVES = 100;
export const moveSchema = z.object({ employeeId: z.uuid(), toGroupId: z.uuid() });
export type Move = z.infer<typeof moveSchema>;

/** POST mainWamAdminApi.groupMove: these people go to these kelompok, all or nothing. */
export const groupMovesSchema = z.object({
  moves: z.array(moveSchema).min(1, "Pilih orang yang akan dipindahkan.").max(MAX_MOVES, `Paling banyak ${MAX_MOVES} orang sekali pindah.`),
}).superRefine((value, ctx) => {
  if (new Set(value.moves.map(move => move.employeeId)).size !== value.moves.length) ctx.addIssue({ code: "custom", path: ["moves"], message: "Ada orang yang dipindahkan dua kali." });
});
export type GroupMovesInput = z.infer<typeof groupMovesSchema>;

/** PUT mainWamAdminApi.groupCoordinator(id): this member leads the kelompok; null clears it. */
export const groupCoordinatorSchema = z.object({ employeeId: z.uuid().nullable() });
export type GroupCoordinatorInput = z.infer<typeof groupCoordinatorSchema>;

/** The panitia's rename: the name only (the number stays). */
export const groupRenameSchema = z.object({ name: groupInputSchema.shape.name });

/**
 * Panitia's one PATCH on a kelompok: who leads it. `name` is still read so that a rename is refused in words
 * (GROUP_NAME_FIXED, 409) rather than dropped without a word.
 */
export const groupPatchSchema = z.object({ name: groupInputSchema.shape.name.optional(), coordinatorId: z.uuid().nullable().optional() })
  .refine(value => value.name !== undefined || value.coordinatorId !== undefined, "Pilih koordinator.");
export type GroupPatchInput = z.infer<typeof groupPatchSchema>;

/** WAM 2026's kelompok names are fixed (OPUS, HAIKU, CARBON, NEON, ASTRA, LUNA): nobody renames a kelompok, Admin or panitia. */
export const GROUP_NAME_FIXED = "Nama kelompok tetap dan tidak bisa diganti.";

/* ── Names ────────────────────────────────────────────────────────────────────────────────────── */

/**
 * Why a kelompok may not have this name, in words, or null: 1 to 40 characters, and not the name
 * of another kelompok (any case, accents and spacing ignored).
 */
export function groupNameProblem(name: string, groups: readonly Pick<MwGroup, "id" | "number" | "name">[], exceptId?: string): string | null {
  const checked = groupInputSchema.shape.name.safeParse(name);
  if (!checked.success) return checked.error.issues[0].message;
  const clash = groups.find(group => group.id !== exceptId && fold(group.name) === fold(checked.data));
  return clash ? `Nama ini sudah dipakai ${groupLabel(clash)}. Pakai nama lain.` : null;
}

/**
 * What an import would leave as names (the kelompok it does not list keep theirs): the names two kelompok
 * would share, each said once, e.g. `"CARBON" dipakai Kelompok 3 dan Kelompok 10.`
 */
export function sharedNames(existing: readonly Pick<MwGroup, "number" | "name">[], pasted: readonly Pick<MwGroup, "number" | "name">[]): string[] {
  const final = new Map(existing.map(group => [group.number, group.name]));
  for (const group of pasted) final.set(group.number, group.name);
  const byName = new Map<string, { name: string; numbers: number[] }>();
  for (const [number, name] of final) {
    const key = fold(name);
    const entry = byName.get(key) ?? { name, numbers: [] };
    entry.numbers.push(number);
    byName.set(key, entry);
  }
  return [...byName.values()].filter(entry => entry.numbers.length > 1)
    .map(entry => `"${entry.name}" dipakai ${entry.numbers.sort((a, b) => a - b).map(number => `Kelompok ${number}`).join(" dan ")}.`);
}

/* ── Moves ────────────────────────────────────────────────────────────────────────────────────── */

export type SizeChange = { group: MwGroup; before: number; after: number; state: SizeState; warning: string | null };
export type MovePlan = {
  /** The moves that change something (someone already there stays out of it). */
  moves: Move[];
  /** Every kelompok after the moves. */
  groups: MwGroup[];
  /** Only the kelompok that gain or lose someone, by number. */
  changed: MwGroup[];
  /** Koordinator who leave their kelompok (it has none until one is chosen). */
  lostCoordinators: { groupId: string; employeeId: string }[];
  /** Size of each kelompok that changes. */
  sizes: SizeChange[];
  /** Every warning of `sizes`, in words. */
  warnings: string[];
};
export type MoveResult = { ok: true; plan: MovePlan } | { ok: false; error: string };

/**
 * What these moves do to the kelompok. A person in no kelompok simply joins; someone moved out of a
 * kelompok that they led leaves it without a koordinator, and someone who arrives never leads (as
 * the database's own function does). A target that is not there refuses the whole thing.
 */
export function applyMoves(groups: readonly MwGroup[], moves: readonly Move[]): MoveResult {
  const byId = new Map(groups.map(group => [group.id, group]));
  const where = groupByPerson(groups);
  const effective: Move[] = [];
  for (const move of moves) {
    if (!byId.has(move.toGroupId)) return { ok: false, error: "Kelompok tujuan tidak ditemukan. Muat ulang halaman." };
    if (where.get(move.employeeId)?.id === move.toGroupId) continue;
    effective.push(move);
  }
  if (new Set(effective.map(move => move.employeeId)).size !== effective.length) return { ok: false, error: "Ada orang yang dipindahkan dua kali." };
  const leaving = new Set(effective.map(move => move.employeeId));
  const lostCoordinators = effective.flatMap(move => {
    const from = where.get(move.employeeId);
    return from?.members.some(member => member.employeeId === move.employeeId && member.coordinator) ? [{ groupId: from.id, employeeId: move.employeeId }] : [];
  });
  const after = groups.map(group => ({
    ...group,
    members: [
      ...group.members.filter(member => !leaving.has(member.employeeId)),
      ...effective.filter(move => move.toGroupId === group.id).map(move => ({ employeeId: move.employeeId, coordinator: false })),
    ],
  }));
  const touched = new Set(effective.flatMap(move => [move.toGroupId, where.get(move.employeeId)?.id ?? ""]));
  const changed = after.filter(group => touched.has(group.id)).sort((a, b) => a.number - b.number);
  const sizes = changed.map(group => {
    const before = byId.get(group.id)!.members.length;
    const size = group.members.length;
    return { group, before, after: size, state: sizeState(size), warning: sizeWarning(group, size) };
  });
  return { ok: true, plan: { moves: effective, groups: after, changed, lostCoordinators, sizes, warnings: sizes.flatMap(item => (item.warning ? [item.warning] : [])) } };
}

/**
 * The moves that put a move back: each person to the kelompok they left (Batalkan). Null when any of them had
 * none, because nobody can be taken out of a kelompok, so that move cannot be undone.
 */
export function reverseMoves(before: readonly MwGroup[], moves: readonly Move[]): Move[] | null {
  const where = groupByPerson(before);
  const back: Move[] = [];
  for (const move of moves) {
    const from = where.get(move.employeeId);
    if (!from) return null;
    back.push({ employeeId: move.employeeId, toGroupId: from.id });
  }
  return back;
}

/** "Ukuran 6 atau 7", "Ukuran 6", or "Ukuran 4 sampai 8": the sizes the kelompok have now. Null with no kelompok. */
export function sizeSummary(groups: readonly Pick<MwGroup, "members">[]): string | null {
  const sizes = [...new Set(groups.map(group => group.members.length))].sort((a, b) => a - b);
  if (!sizes.length) return null;
  if (sizes.length === 1) return `Ukuran ${sizes[0]}`;
  return sizes.length === 2 ? `Ukuran ${sizes[0]} atau ${sizes[1]}` : `Ukuran ${sizes[0]} sampai ${sizes[sizes.length - 1]}`;
}

/** The two moves of a swap: each goes to the other's kelompok. Null when they share one, or either has none. */
export function swapMoves(groups: readonly MwGroup[], a: string, b: string): Move[] | null {
  const where = groupByPerson(groups);
  const from = where.get(a), to = where.get(b);
  if (!from || !to || from.id === to.id) return null;
  return [{ employeeId: a, toGroupId: to.id }, { employeeId: b, toGroupId: from.id }];
}

/**
 * The line that says what a move does: "Budi dari Kelompok 3 · LUNA ke Kelompok 4 · NEON",
 * or "Budi masuk ke Kelompok 4 · NEON" for someone with no kelompok. Several people: "5 orang ke ...".
 */
export function moveLine(groups: readonly MwGroup[], moves: readonly Move[], nameOf: (employeeId: string) => string): string {
  const byId = new Map(groups.map(group => [group.id, group]));
  const where = groupByPerson(groups);
  const targets = [...new Set(moves.map(move => move.toGroupId))];
  if (moves.length === 1) {
    const [move] = moves;
    const from = where.get(move.employeeId);
    const to = byId.get(move.toGroupId);
    const name = nameOf(move.employeeId);
    if (!to) return name;
    return from ? `${name} dari ${groupLabel(from)} ke ${groupLabel(to)}` : `${name} masuk ke ${groupLabel(to)}`;
  }
  if (targets.length === 1 && byId.has(targets[0])) return `${moves.length} orang ke ${groupLabel(byId.get(targets[0])!)}`;
  return `${moves.length} orang pindah kelompok`;
}

/* ── The page's numbers ───────────────────────────────────────────────────────────────────────── */

/** The few facts the page opens with. */
export function groupStats(groups: readonly MwGroup[], people: readonly AdminPerson[]) {
  const placed = groups.reduce((sum, group) => sum + group.members.length, 0);
  return {
    groups: groups.length,
    placed,
    withoutGroup: ungrouped(people, groups).length,
    outOfRange: groups.filter(group => sizeState(group.members.length) !== "pas").length,
    withoutCoordinator: groups.filter(group => !group.members.some(member => member.coordinator)).length,
  };
}

/** The koordinator's id, or null. */
export const coordinatorOf = (group: Pick<MwGroup, "members">): string | null => group.members.find(member => member.coordinator)?.employeeId ?? null;

export type GroupPersonRow = { person: AdminPerson; group: MwGroup | null };
/** People matching a name (full name, nama panggilan or department), each with the kelompok they are in. */
export function findPeopleWithGroup(people: readonly AdminPerson[], groups: readonly MwGroup[], query: string, limit = 30): GroupPersonRow[] {
  const words = fold(query).split(" ").filter(Boolean);
  if (!words.length) return [];
  const where = groupByPerson(groups);
  return people
    .filter(person => {
      const haystack = fold(`${person.fullName} ${person.name} ${person.department}`);
      return words.every(word => haystack.includes(word));
    })
    .slice(0, limit)
    .map(person => ({ person, group: where.get(person.id) ?? null }));
}

/* ── Import ───────────────────────────────────────────────────────────────────────────────────── */

export type ImportSize = { number: number; name: string; before: number; after: number; isNew: boolean; warning: string | null };

/**
 * What a checked paste leaves (the import's own rule): each listed kelompok ends with exactly its rows,
 * the ones it does not list keep their people minus anyone who moved into a listed one. Only the
 * kelompok that change are listed, by number, with each size before and after and the warning when it
 * leaves 9 to 11; `moved` counts people who change kelompok.
 */
export function importPlan(existing: readonly MwGroup[], pasted: readonly { number: number; name: string; employeeIds: readonly string[] }[]): { sizes: ImportSize[]; moved: number } {
  const listed = new Set(pasted.map(group => group.number));
  const placed = new Set(pasted.flatMap(group => group.employeeIds));
  const where = groupByPerson(existing);
  const moved = [...placed].filter(id => { const now = where.get(id); return !!now && !pasted.some(group => group.number === now.number && group.employeeIds.includes(id)); }).length;
  const sizes: ImportSize[] = [];
  for (const group of pasted) {
    const now = existing.find(item => item.number === group.number);
    const before = now?.members.length ?? 0;
    const after = group.employeeIds.length;
    const same = !!now && now.name === group.name && now.members.length === after && now.members.every(member => group.employeeIds.includes(member.employeeId));
    if (!same) sizes.push({ number: group.number, name: group.name, before, after, isNew: !now, warning: sizeWarning(group, after) });
  }
  for (const group of existing) {
    if (listed.has(group.number)) continue;
    const after = group.members.filter(member => !placed.has(member.employeeId)).length;
    if (after !== group.members.length) sizes.push({ number: group.number, name: group.name, before: group.members.length, after, isNew: false, warning: sizeWarning(group, after) });
  }
  return { sizes: sizes.sort((a, b) => a.number - b.number), moved };
}

/**
 * A checked paste where a name that another kelompok would also have is refused on its own rows
 * ("Nama "CARBON" juga dipakai Kelompok 10."), so the preview says where to fix it and nothing is saved.
 */
export function refuseSharedNames(paste: GroupPaste, existing: readonly Pick<MwGroup, "number" | "name">[]): GroupPaste {
  const final = new Map(existing.map(group => [group.number, group.name]));
  for (const group of paste.groups) final.set(group.number, group.name);
  const byName = new Map<string, number[]>();
  for (const [number, name] of final) byName.set(fold(name), [...(byName.get(fold(name)) ?? []), number]);
  const clash = (number: number) => {
    const name = final.get(number);
    return name === undefined ? [] : (byName.get(fold(name)) ?? []).filter(other => other !== number).sort((a, b) => a - b);
  };
  const rows = paste.rows.map(row => {
    if (!row.input) return row;
    const others = clash(row.input.number);
    if (!others.length) return row;
    const name = final.get(row.input.number)!;
    return { ...row, input: null, errors: [...row.errors, `Nama "${name}" juga dipakai ${others.map(number => `Kelompok ${number}`).join(" dan ")}.`] };
  });
  return { ...paste, rows };
}
