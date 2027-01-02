import "server-only";
import { sourceOf } from "@/lib/main-wam/fotografer/album";
import type { PhotographerNews } from "@/lib/main-wam/fotografer/types";
import { sharedRead } from "../../shared-read";
import { fileAddress, storageReady } from "./storage";
import { albumsOf, latestPhotoRows } from "./store";

/*
 * "24 foto baru dari fotografer" in the Momen card on Beranda (owner, 2 Jan 2027). The newest photos are one answer for everyone, read at most every
 * 15 seconds; what is new to a person is counted against the mark their phone keeps (lib/main-wam/fotografer/seen.ts). Only what the
 * Fotografer tab shows: nothing of the team's, no hidden photo or album.
 */

const COUNTED = 99;
const THUMBS = 3;

const latest = sharedRead(async () => {
  const { data } = await albumsOf(null);
  if (!data.some(album => !album.hiddenAt && sourceOf(album.photographerId) === "fotografer")) return [];
  const out = data.filter(album => album.hiddenAt || sourceOf(album.photographerId) !== "fotografer").map(album => album.id);
  return latestPhotoRows(out, COUNTED + 1);
}, 15_000);

/** What came after `seenAt` (ms, 0: never looked), or null when nothing did. */
export async function photographerNews(seenAt: number, now = Date.now()): Promise<PhotographerNews | null> {
  const fresh = (await latest()).filter(photo => Date.parse(photo.createdAt) > seenAt);
  if (!fresh.length) return null;
  const thumbs = storageReady() ? await Promise.all(fresh.slice(0, THUMBS).map(photo => fileAddress(photo.thumbKey, "kecil", undefined, now))) : [];
  return { count: Math.min(fresh.length, COUNTED), more: fresh.length > COUNTED, thumbs: thumbs.filter((thumb): thumb is string => !!thumb), newest: fresh[0].createdAt };
}
