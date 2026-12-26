import "server-only";
import { createHash } from "node:crypto";
import { mainWamCan } from "@/lib/main-wam/access";
import { dayKey } from "@/lib/main-wam/fotografer/album";
import type { UploadConfirm, UploadStart } from "@/lib/main-wam/fotografer/schema";
import type { AlbumChoice } from "@/lib/main-wam/fotografer/types";
import { wibDate } from "@/lib/main-wam/rundown";
import type { MainWamViewer } from "@/lib/main-wam/types";
import { ServiceError } from "../../config";
import { confirmPortalUpload, deleteOwnPhoto, ownPhotos, portalState, startPortalUpload, type OwnPage, type PortalUploadDone, type PortalUploadStart } from "./portal";
import { ensureTeamEntry, photoById, photographerById, type PhotographerRow } from "./store";

/*
 * Lapangan → Unggah ke Galeri (owner, 26 Dec 2026: the interns upload photos participants can see). The team is one entry
 * among the photographers, "Tim WAM", so its photos use the same albums, the same Galeri tab and the same Admin screen
 * (hide, delete, and "Cabut tautan" there stops the team's uploads). Nobody holds a link for it: the way in is the sign-in.
 * Who sent a photo is kept as a mark at the front of its client id, so a Navigator sees and deletes their own only, and
 * Panitia WAM everyone's.
 */

export const TEAM_ID = "7ea30000-2027-4105-8108-000000000001";
export const TEAM_NAME = "Tim WAM";

type Who = Pick<MainWamViewer, "id" | "roles" | "position">;

/** 16 hex characters for one sender. */
export const senderMark = (employeeId: string) => createHash("sha256").update(`mw-galeri-tim\0${employeeId}`).digest("hex").slice(0, 16);
const seesAll = (who: Who) => mainWamCan(who, "kelola");
/** The mark, then the browser's id of the file (32 characters; the column takes 64 in all). */
const marked = <T extends UploadStart>(who: Who, input: T): T => ({ ...input, clientId: `${senderMark(who.id)}${input.clientId.toLowerCase().slice(0, 48)}` });

/** Before the first photo there is no row yet: the screen then shows an empty team. */
const notYet: PhotographerRow = { id: TEAM_ID, name: TEAM_NAME, studio: null, tokenHint: "", tokenMadeAt: "", expiresAt: null, revokedAt: null, createdBy: "", lastUploadAt: null, createdAt: "" };

async function openTeam(): Promise<PhotographerRow> {
  const team = await ensureTeamEntry(TEAM_ID, TEAM_NAME);
  if (team.revokedAt) throw new ServiceError(409, "Unggah foto tim sedang dimatikan di Admin WAM.");
  return team;
}

export type TeamGalleryData = {
  /** For what this phone remembers of its own uploads. */
  person: string;
  /** The photos listed are everyone's (Panitia WAM), not only one's own. */
  all: boolean;
  choices: AlbumChoice[];
  /** The session running now, else today, else Umum. */
  suggested: string;
  storageReady: boolean;
  /** Admin has not stopped the team's uploads. */
  open: boolean;
  photos: OwnPage;
};

export async function teamGallery(who: Who, now = new Date()): Promise<TeamGalleryData> {
  const team = (await photographerById(TEAM_ID)) ?? notYet;
  const [state, photos] = await Promise.all([portalState(team, "id", now), teamPhotos(who, null, now)]);
  const today = dayKey(wibDate(now.toISOString()));
  const suggested = state.suggested === "umum" && state.choices.some(choice => choice.key === today) ? today : state.suggested;
  return { person: who.id, all: seesAll(who), choices: state.choices, suggested, storageReady: state.storageReady, open: !team.revokedAt, photos };
}

export const teamPhotos = (who: Who, before: string | null, now = new Date()): Promise<OwnPage> =>
  ownPhotos(notYet, { before, sender: seesAll(who) ? undefined : senderMark(who.id) }, now.getTime());

export async function startTeamUpload(who: Who, input: UploadStart, now = new Date()): Promise<PortalUploadStart> {
  return startPortalUpload(await openTeam(), marked(who, input), now, who.id);
}

export async function confirmTeamUpload(who: Who, input: UploadConfirm, now = new Date()): Promise<PortalUploadDone> {
  return confirmPortalUpload(await openTeam(), marked(who, input), now);
}

/** One's own photo, or anyone's for Panitia WAM; another person's is a 404 like an unknown one. */
export async function deleteTeamPhoto(who: Who, id: string): Promise<void> {
  const photo = await photoById(id);
  if (photo && !seesAll(who) && !photo.clientId.startsWith(senderMark(who.id))) throw new ServiceError(404, "Foto tidak ditemukan.");
  await deleteOwnPhoto(notYet, id);
}
