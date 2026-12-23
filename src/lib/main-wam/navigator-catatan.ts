import { z } from "zod";

/*
 * Navigator WAM, Catatanku (owner, 23 Dec 2026): a private note per session, seen only by the Navigator who wrote
 * it. Shared by the server (notes.ts, the API) and the card on Detail sesi.
 */

/** The longest note, in characters (the table's check says the same). */
export const NAVIGATOR_NOTE_MAX = 1000;

/** PUT {body}: the whole note as it stands; empty clears it. */
export const navigatorNoteInputSchema = z.object({
  body: z.string().max(NAVIGATOR_NOTE_MAX, `Catatan paling banyak ${NAVIGATOR_NOTE_MAX.toLocaleString("id-ID")} karakter.`),
}).strict();

export type NavigatorNoteInput = z.infer<typeof navigatorNoteInputSchema>;

/**
 * The note as the card starts with it. `ready`: the field (body may be empty); `waiting`: the table is not there yet
 * (before the migration), so a short line stands in for the field; `failed`: the note could not be read, so no field
 * (typing into an empty one would overwrite a note that is there).
 */
export type NavigatorNoteState = { state: "ready"; body: string; updatedAt: string | null } | { state: "waiting" } | { state: "failed" };
