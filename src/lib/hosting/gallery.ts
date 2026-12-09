import { z } from "zod";
import { dayCode, nameStem, randomCode } from "./code";

/*
 * Photos of a visit (10 Dec 2026): uploaded on the day through one link per visit, by whoever holds it (a photographer, the team),
 * without signing in. They go straight to storage in three sizes made on the phone, like the event gallery: the original (up to
 * 25 MB, HEIC turned into JPEG on the phone), a display size and a thumbnail. Pure, so the rules are tested.
 */

/** At most this many photos in one visit. */
export const VISIT_PHOTOS_MOST = 500;
export const HOSTING_PHOTOS_MIGRATION = "202612100001_hosting_photos.sql";

export type HostingPhoto = {
  id: string; width: number | null; height: number | null; createdAt: string; onTv: boolean;
  /** Short-lived addresses of the thumbnail and the display size. */
  thumb: string; large: string;
};
export type HostingPhotoLink = { token: string; active: boolean; toTv: boolean; lastUsedAt: string | null };
/** What the app shows of a visit's photos: the link (none until someone makes it), the photos, newest first. */
export type VisitPhotos = { link: HostingPhotoLink | null; photos: HostingPhoto[]; most: number };

export const photoLinkPatchSchema = z.object({
  active: z.boolean().optional(),
  toTv: z.boolean().optional(),
  /** A new address; the old one stops working at once. */
  renew: z.literal(true).optional(),
}).refine(patch => Object.keys(patch).length > 0, { message: "Tidak ada perubahan." });
export type PhotoLinkPatch = z.infer<typeof photoLinkPatchSchema>;
export const photoPatchSchema = z.object({ onTv: z.boolean() });

/**
 * The visit's upload address, short and readable like a guest's (/up/jcwf1112-k7q2mx9a): the first word of the visit, day and
 * month, then eight random characters, which are the key (31^8, about 850 billion). Name and day are not secret.
 */
export const VISIT_PHOTO_CODE = /^[a-z]{2,6}\d{4}-[a-hj-km-np-z2-9]{8}$/;
export const makePhotoCode = (title: string, date: string) => `${nameStem(title)}${dayCode(date)}-${randomCode(8)}`;

/** Why a link cannot take a photo now, or null. */
export function photoLinkProblem(link: { active: boolean } | null, visit: { status: string } | null, used: number): string | null {
  if (!link || !visit || visit.status !== "aktif") return "Tautan tidak berlaku.";
  if (!link.active) return "Tautan ini sudah dimatikan.";
  if (used >= VISIT_PHOTOS_MOST) return `Batas ${VISIT_PHOTOS_MOST} foto untuk kunjungan ini sudah tercapai.`;
  return null;
}

/** Where the three files of a photo live in storage, under the visit's own folder. */
export const visitPhotoFolder = (visitId: string, photoId: string) => `hosting/${visitId}/photos/${photoId}`;

/** The name a downloaded original gets: the visit's title, the day, and a piece of the photo's id. */
export function photoFileName(title: string, date: string, photoId: string, extension: string): string {
  const base = title.normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/\s+/g, "-").toLowerCase().slice(0, 40) || "kunjungan";
  return `${base}-${date}-${photoId.slice(0, 8)}.${extension}`;
}
