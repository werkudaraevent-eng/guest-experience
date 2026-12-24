import { z } from "zod";

/*
 * Foto kelompok (owner, 24 Dec 2026): one photo per kelompok, set from Kelompokku by any member. "Maksimal 2x" is
 * read as at most 2 uploads in total per kelompok (the first one counts): after that only Admin WAM 2026 changes
 * it, and the admin can reset the count to 0. The browser writes one JPEG (3:2, at most 1280 px wide); the server
 * names its key, signs its size, checks its first bytes, and counts the change in one compare-and-set write.
 * Pure rules here (shared by the server, the screen and the tests); storage and the database are in
 * src/lib/server/main-wam/kelompok-foto.ts. Migration 202612240001.
 */

export const TEAM_PHOTO_MIGRATION = "202612240001_main_wam_foto_kelompok.sql";
/** Uploads a kelompok's members may make in total (the first one counts). */
export const TEAM_PHOTO_MAX_CHANGES = 2;
/** The photo's shape on the team card. */
export const TEAM_PHOTO_ASPECT = 3 / 2;
/** What the browser tries, widest first, each at these qualities, until the file is within `bytes`. */
export const TEAM_PHOTO_RULE = { sides: [1280, 960], qualities: [0.82, 0.72, 0.62], bytes: 450 * 1024 } as const;
/** What the server accepts at most (the rule's target with room). */
export const TEAM_PHOTO_BYTES = 600 * 1024;

/** How many uploads the members still have (never below 0). */
export const changesLeft = (changes: number): number => Math.max(0, TEAM_PHOTO_MAX_CHANGES - Math.max(0, Math.floor(changes || 0)));
/** Whether the members may upload once more. */
export const canChange = (changes: number): boolean => changesLeft(changes) > 0;

/** Where a kelompok's photo lives in private storage (always chosen by the server). */
export const teamPhotoKey = (groupId: string, id: string) => `main-wam/kelompok/${groupId}/${id}.jpg`;
const KEY = /^main-wam\/kelompok\/([0-9a-f-]{36})\/[0-9a-f-]{36}\.jpg$/;
/** The key is a photo of this kelompok: nobody confirms an upload into another kelompok's folder. */
export const isTeamPhotoKeyOf = (key: string, groupId: string): boolean => KEY.exec(key)?.[1] === groupId;

/** The cache version of a photo: its last change as a number ("1" without one). */
export const teamPhotoVersion = (updatedAt: string | null | undefined): string => {
  const at = updatedAt ? Date.parse(updatedAt) : NaN;
  return Number.isFinite(at) ? String(at) : "1";
};

/** What a screen knows of a kelompok's photo. `ready`: the migration ran and storage is set up (an upload can work). */
export type TeamPhotoView = { url: string | null; changes: number; left: number; ready: boolean };

/** The state of the change button: may still upload, used up, or the feature waits. */
export type TeamPhotoState = { kind: "waiting" } | { kind: "open"; left: number } | { kind: "used" };
export function teamPhotoState(view: Pick<TeamPhotoView, "ready" | "changes">): TeamPhotoState {
  if (!view.ready) return { kind: "waiting" };
  const left = changesLeft(view.changes);
  return left > 0 ? { kind: "open", left } : { kind: "used" };
}

export const teamPhotoStartSchema = z.object({
  size: z.number().int().min(1, "Berkas kosong.").max(TEAM_PHOTO_BYTES, "Foto lebih dari 600 KB."),
});
export type TeamPhotoStart = z.infer<typeof teamPhotoStartSchema>;
export const teamPhotoConfirmSchema = teamPhotoStartSchema.extend({
  key: z.string().min(1).max(200),
  token: z.string().regex(/^\d{10,13}\.[0-9a-f]{64}$/, "Unggahan tidak dikenali. Ulangi dari awal."),
});
export type TeamPhotoConfirm = z.infer<typeof teamPhotoConfirmSchema>;

/** Admin: reset the members' count to 0 (the photo stays). */
export const teamPhotoAdminPatchSchema = z.object({ reset: z.literal(true) }).strict();
