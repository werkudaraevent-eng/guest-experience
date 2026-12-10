import type { HostingOptions } from "@/lib/hosting/fields";
import type { RoomsAnswer } from "@/lib/hosting/rooms";
import type { PatchVisitInput } from "@/lib/hosting/schemas";
import type { Draft, Visit } from "@/lib/hosting/visit";
import type { PhotosApi } from "./VisitPhotos";

/**
 * What the real Hosting app (/hosting) lets HostingApp do with the server (8 Dec 2026). The
 * prototype passes none and keeps made-up visits in memory. HostingApp shows each change at once
 * and asks the server in the background; a refusal puts the visit back and says why.
 */
/** Sends a fitted photo to the server and answers the address the TV loads it from, and whether it is small for a TV. */
export type PhotoUpload = (blob: Blob) => Promise<{ src: string; soft: boolean }>;

export type HostingSync = {
  /** A photo for the lobby TV of a visit, kept on the server. */
  uploadPhoto(visitId: string, blob: Blob): Promise<{ src: string; soft: boolean }>;
  /** Photos chosen and not kept: the server removes the ones nothing uses. Never fails the person's own work. */
  discardPhotos(visitId: string, srcs: string[]): Promise<void>;
  create(draft: Draft): Promise<Visit>;
  /** One change; the answer is the visit as the server now has it (a cancelled one is just gone from the list). */
  change(id: string, patch: PatchVisitInput): Promise<Visit>;
  saveOptions(options: HostingOptions): Promise<HostingOptions>;
  /** The office floor plan's rooms; with a visit's hours, also what is booked then (10 Dec 2026). */
  rooms(slot?: { date: string; time: string; endTime: string }): Promise<RoomsAnswer>;
  signOut(): Promise<void>;
  /** Foto kunjungan: the upload link and the photos of a visit. */
  photos?: PhotosApi;
};
