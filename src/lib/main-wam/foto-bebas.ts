import { z } from "zod";
import { bingoShownHours, type BingoHours } from "./bingo";
import { isListed, noPoints, rideKey } from "./wahana-lain";

/*
 * Wahana di luar daftar (owner, 29 Dec 2026): at BNS and Jatim Park 1 a kelompok also sends photos of rides and games
 * that are not in the app, and gets points for them. Pure rules here, shared by the server
 * (src/lib/server/main-wam/foto-bebas.ts), the screens and the tests.
 *   - A member picks a ride (wahana-lain.ts) or types its name, and sends one photo. It waits for the panitia, who make it "sah" or "ditolak".
 *   - One photo per ride per kelompok; at most FREE_MAX photos per place that are waiting or sah. A rejected one
 *     frees its place. A ride that is on the app's own list is sent there, where it is worth more.
 *   - Photos are taken from the start of the place's session until its end at BNS, an hour after it at Jatim Park 1; mode uji leaves it open.
 *   - The Klasemen adds FREE_POINTS per sah ride to that game's points, in full, once per kelompok.
 */

export const FREE_VENUES = ["bns", "jtp1"] as const;
export type FreeVenue = (typeof FREE_VENUES)[number];
export const isFreeVenue = (value: string): value is FreeVenue => (FREE_VENUES as readonly string[]).includes(value);
export const FREE_PLACE: Record<FreeVenue, string> = { bns: "BNS", jtp1: "Jatim Park 1" };

export const FREE_POINTS = 50;
export const FREE_MAX = 5;
/** How long after the session a photo may still be sent. BNS closes with its board (owner, 30 Dec 2026). */
export const FREE_GRACE_MINUTES: Record<FreeVenue, number> = { bns: 0, jtp1: 60 };
export const FREE_NAME_MAX = 60;
export const FREE_PHOTO_BYTES = 900 * 1024;

export type FreeStatus = "ditinjau" | "sah" | "ditolak";

export { rideKey };

/** A kelompok's points for one place, from the rides of its sah photos. */
export const freePoints = (rides: Iterable<string>): number => Math.min(new Set(rides).size, FREE_MAX) * FREE_POINTS;

/** When photos may be sent; null: always (no session in the rundown, or mode uji). */
export function freeWindow(venue: FreeVenue, hours: BingoHours | null, trial: boolean): { startsAt: string; endsAt: string } | null {
  // BNS has a button too: closed is closed, also in mode uji.
  if (hours?.gate) return bingoShownHours(hours);
  if (!hours || trial) return null;
  return { startsAt: hours.startsAt, endsAt: new Date(Date.parse(hours.endsAt) + FREE_GRACE_MINUTES[venue] * 60_000).toISOString() };
}
export function freeClosed(open: { startsAt: string; endsAt: string } | null, now: number): "belum" | "selesai" | null {
  if (!open) return null;
  return now < Date.parse(open.startsAt) ? "belum" : now >= Date.parse(open.endsAt) ? "selesai" : null;
}

/** Why this ride cannot be sent, in words, or null. `listed`: the names on the app's own list for this place. */
export function freeBlock(venue: FreeVenue, name: string, listed: readonly string[], sent: readonly { rideKey: string; status: FreeStatus }[]): string | null {
  const key = rideKey(name);
  const live = sent.filter(photo => photo.status !== "ditolak");
  const no = noPoints(venue, name);
  if (no) return no;
  if (isListed(venue, name, listed)) return `${name} sudah ada di daftar aplikasi. Kirim fotonya dari sana, poinnya lebih besar.`;
  if (live.some(photo => photo.rideKey === key)) return `Kelompokmu sudah mengirim foto ${name}. Pilih wahana lain.`;
  if (live.length >= FREE_MAX) return `Kelompokmu sudah mengirim ${FREE_MAX} foto. Jumlahnya sudah penuh.`;
  return null;
}

/** Where a photo lives in private storage (always named by the server). */
export const freePhotoKey = (venue: FreeVenue, groupId: string, id: string) => `main-wam/foto-bebas/${venue}/${groupId}/${id}.jpg`;
const KEY = /^main-wam\/foto-bebas\/([a-z0-9]+)\/([0-9a-f-]{36})\/[0-9a-f-]{36}\.jpg$/;
export function isFreePhotoKeyOf(key: string, venue: FreeVenue, groupId: string): boolean {
  const match = KEY.exec(key);
  return !!match && match[1] === venue && match[2] === groupId;
}

export type FreePhoto = { id: string; name: string; sender: string; status: FreeStatus; note: string; at: string };
export type FreeView = {
  venue: FreeVenue;
  /** Mode demo and the previews: nothing is sent. */
  sample: boolean;
  /** Storage is set up. */
  ready: boolean;
  open: { startsAt: string; endsAt: string } | null;
  points: number;
  photos: FreePhoto[];
};
export type FreeQueueItem = { id: string; name: string; groupLabel: string; sender: string; at: string; photoUrl: string | null };
export type FreeQueue = { venue: FreeVenue; items: FreeQueueItem[] };

const name = z.string().transform(value => value.replace(/\s+/g, " ").trim())
  .pipe(z.string().max(FREE_NAME_MAX, "Nama wahana terlalu panjang.").refine(value => rideKey(value).length >= 3, "Tulis nama wahananya."));
export const freePhotoStartSchema = z.object({
  name,
  size: z.number().int().min(1, "Berkas kosong.").max(FREE_PHOTO_BYTES, "Foto lebih dari 900 KB."),
}).strict();
export type FreePhotoStart = z.infer<typeof freePhotoStartSchema>;
export const freePhotoConfirmSchema = freePhotoStartSchema.extend({
  key: z.string().min(1).max(240),
  token: z.string().regex(/^\d{10,13}\.[0-9a-f]{64}$/, "Unggahan tidak dikenali. Ulangi dari awal."),
}).strict();
export type FreePhotoConfirm = z.infer<typeof freePhotoConfirmSchema>;

export const FREE_REJECT_REASONS = [
  "Wahananya tidak terlihat di foto.",
  "Anggota kelompok tidak terlihat di foto.",
  "Wahana ini sudah ada di daftar aplikasi.",
  "Wahana ini sudah pernah dikirim kelompokmu.",
  "Foto buram atau gelap. Ambil ulang.",
  "Foto tidak pantas. Kirim foto lain.",
] as const;
/** `status` "ditinjau" takes an approval back: the photo waits again, without points (owner, 31 Dec 2026). */
export const freeReviewSchema = z.object({
  id: z.uuid("Foto tidak dikenali."),
  status: z.enum(["sah", "ditolak", "ditinjau"]),
  note: z.string().trim().max(200, "Alasan terlalu panjang.").optional(),
}).strict().refine(value => value.status !== "ditolak" || !!value.note, { message: "Pilih alasan.", path: ["note"] });
export type FreeReviewInput = z.infer<typeof freeReviewSchema>;

export const sampleFreeView = (venue: FreeVenue): FreeView => ({
  venue, sample: true, ready: true, open: null, points: FREE_POINTS,
  photos: [
    { id: "contoh-2", name: venue === "bns" ? "Witch Castle" : "Sky Ride", sender: "Bestari", status: "ditinjau", note: "", at: "2027-01-06T18:20:00+07:00" },
    { id: "contoh-1", name: venue === "bns" ? "Air Bus" : "Indonesia Heritage Museum", sender: "Arunika", status: "sah", note: "", at: "2027-01-06T17:50:00+07:00" },
  ],
});
