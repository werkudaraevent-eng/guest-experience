import { z } from "zod";
import type { BingoHours } from "./bingo";
import { SAMPLE_WAHANA_RIDES } from "./sample-v2";

/*
 * Wahana Jatim Park 1 (game 4, migrations 202612190003 and 0005): a kelompok claims rides and sends one photo taken
 * on each ride. Pure rules here (shared by the server, the screens and the tests); the database and storage are in
 * src/lib/server/main-wam/wahana.ts.
 *   - A slot is a member's claim on a ride (mw_wahana_slots). It is live while not released and not past expires_at
 *     (45 minutes). A person holds one live slot at a time: taking another ride releases the one before.
 *   - A ride's slots for a kelompok (slots_per_group) are used by its members with a live slot there and its members
 *     with a sent photo there that was not rejected.
 *   - Slots are taken only during the session in the rundown (wahanaClosed); mode uji leaves them open for the testers,
 *     and without a session in the rundown nothing is closed. A photo for a slot already held may still be sent after it.
 *   - A person rides at most 3 different rides (the same two kinds of use).
 *   - A photo (mw_wahana_submissions) is of the rider, who holds a live slot on that ride; the sender is the
 *     photographer (often a teammate outside the fence). Sending it releases the rider's slot, so they may take
 *     the next ride. It waits for the panitia ("ditinjau"), who make it "sah" or "ditolak".
 *   - The Klasemen counts each ride once per kelompok, for its "sah" photos (src/lib/server/main-wam/klasemen.ts).
 */

export const WAHANA_HOLD_MINUTES = 45;
export const WAHANA_RIDES_PER_PERSON = 3;
export const WAHANA_TIERS = ["Ekstrem", "Adrenalin", "Seru", "Santai"] as const;
export type WahanaTierName = (typeof WAHANA_TIERS)[number];
export const WAHANA_STATUSES = ["sah", "ditinjau", "ditolak"] as const;
export type WahanaStatus = (typeof WAHANA_STATUSES)[number];

/** What the browser tries, widest first, each at these qualities, until the photo is within `bytes`. */
export const WAHANA_PHOTO_RULE = { sides: [1600, 1280], qualities: [0.82, 0.72, 0.62], bytes: 600 * 1024 } as const;
/** What the server accepts at most. */
export const WAHANA_PHOTO_BYTES = 900 * 1024;

/** Where a ride photo lives in private storage (always named by the server). */
export const wahanaPhotoKey = (groupId: string, id: string) => `main-wam/wahana/${groupId}/${id}.jpg`;
const KEY = /^main-wam\/wahana\/([0-9a-f-]{36})\/[0-9a-f-]{36}\.jpg$/;
/** The key is in this kelompok's folder: nobody confirms an upload into another kelompok's. */
export const isWahanaPhotoKeyOf = (key: string, groupId: string): boolean => KEY.exec(key)?.[1] === groupId;

/* ── Counting ─────────────────────────────────────────────────────────────────────────────────── */

export type WahanaSlotRow = { id: string; ride_id: string; employee_id: string; claimed_at: string; expires_at: string; released_at: string | null };
export type WahanaSubmissionRow = { id: string; ride_id: string; employee_id: string; photographer_id: string | null; status: string; review_note: string | null; created_at: string };

export const isLiveSlot = (slot: Pick<WahanaSlotRow, "expires_at" | "released_at">, now: number): boolean =>
  !slot.released_at && Date.parse(slot.expires_at) > now;
const counts = (submission: Pick<WahanaSubmissionRow, "status">) => submission.status !== "ditolak";

/** The members using a ride's slots: a live slot there, or a sent photo there that was not rejected. */
export function rideUsers(rideId: string, slots: readonly WahanaSlotRow[], submissions: readonly WahanaSubmissionRow[], now: number): Set<string> {
  const users = new Set<string>();
  for (const slot of slots) if (slot.ride_id === rideId && isLiveSlot(slot, now)) users.add(slot.employee_id);
  for (const submission of submissions) if (submission.ride_id === rideId && counts(submission)) users.add(submission.employee_id);
  return users;
}

/** The rides a person has used: their sent photos that were not rejected, and (unless left out) their live slot. */
export function personRides(employeeId: string, slots: readonly WahanaSlotRow[], submissions: readonly WahanaSubmissionRow[], now: number, withLive = true): Set<string> {
  const rides = new Set<string>();
  for (const submission of submissions) if (submission.employee_id === employeeId && counts(submission)) rides.add(submission.ride_id);
  if (withLive) for (const slot of slots) if (slot.employee_id === employeeId && isLiveSlot(slot, now)) rides.add(slot.ride_id);
  return rides;
}

/** A kelompok's best answer for a ride: sah, then ditinjau, then ditolak; null without a photo. */
export function bestStatus(statuses: readonly string[]): WahanaStatus | null {
  for (const status of WAHANA_STATUSES) if (statuses.includes(status)) return status;
  return null;
}

/** Why no slot may be taken now: the session has not started, or it is over. Null while it runs, without hours, and in a trial. The panitia's Buka or Kunci comes first. */
export function wahanaClosed(hours: BingoHours | null, now: number, trial = false): "belum" | "selesai" | null {
  if (hours?.gate) return hours.gate.state === "buka" ? null : "selesai";
  if (!hours || trial) return null;
  return now < Date.parse(hours.startsAt) ? "belum" : now >= Date.parse(hours.endsAt) ? "selesai" : null;
}

/* ── What the screens get ─────────────────────────────────────────────────────────────────────── */

export type WahanaPerson = { id: string; name: string; me: boolean };
export type WahanaRideView = {
  id: string;
  name: string;
  tier: WahanaTierName;
  points: number;
  heightReq: string;
  /** What the ride is, in one sentence. */
  about?: string;
  photoRule: string;
  active: boolean;
  imageUrl: string | null;
  slotsTotal: number;
  slotsTaken: number;
  /** I hold a live slot here (until myExpiresAt). */
  mine: boolean;
  myExpiresAt: string | null;
  /** Members of my kelompok with a live slot here: whom "Kamera untuk teman" can photograph. */
  holders: WahanaPerson[];
  /** My kelompok's best photo answer for this ride. */
  groupStatus: WahanaStatus | null;
};
export type WahanaSubmissionView = { id: string; rideId: string; rideName: string; riderName: string; status: WahanaStatus; note: string; at: string };
export type WahanaView = {
  /** The Wahana session's hours in the published rundown; null when the rundown has none (the screen then shows no hours). */
  hours: BingoHours | null;
  /** Mode uji: the testers may take a slot outside the session's hours too. */
  trial: boolean;
  /** Mode demo's sample: the screen acts locally, nothing is sent. */
  sample: boolean;
  /** The tables are there and storage is set up (a photo can be sent). */
  ready: boolean;
  group: { id: string; number: number; name: string } | null;
  /** My kelompok's Wahana points, as the Klasemen counts them. */
  points: number;
  members: { id: string; name: string; count: number }[];
  rides: WahanaRideView[];
  submissions: WahanaSubmissionView[];
};

/** The screen after a photo was sent, with what became of that photo. */
export type WahanaSent = WahanaView & { sent: { status: WahanaStatus; note: string } };

export type WahanaQueueItem = { id: string; rideName: string; points: number; groupLabel: string; riderName: string; photographerName: string; at: string; photoUrl: string | null; /** Why the AI left it to a person ("AI ragu: …"), or "". */ note: string };
export type WahanaControlView = {
  sample: boolean;
  ready: boolean;
  rides: { id: string; name: string; tier: WahanaTierName; points: number; active: boolean; reserve: boolean }[];
  queue: WahanaQueueItem[];
};

/* ── Input ────────────────────────────────────────────────────────────────────────────────────── */

export const wahanaPhotoStartSchema = z.object({
  size: z.number().int().min(1, "Berkas kosong.").max(WAHANA_PHOTO_BYTES, "Foto lebih dari 900 KB."),
  riderId: z.uuid("Peserta tidak dikenali.").optional(),
});
export type WahanaPhotoStart = z.infer<typeof wahanaPhotoStartSchema>;
export const wahanaPhotoConfirmSchema = wahanaPhotoStartSchema.extend({
  key: z.string().min(1).max(200),
  token: z.string().regex(/^\d{10,13}\.[0-9a-f]{64}$/, "Unggahan tidak dikenali. Ulangi dari awal."),
});
export type WahanaPhotoConfirm = z.infer<typeof wahanaPhotoConfirmSchema>;

/** Why a ride photo is refused: the rider reads the sentence (the note of the review). */
export const WAHANA_REJECT_REASONS = [
  "Foto kurang jelas. Ambil ulang di tempat terang.",
  "Orangnya tidak terlihat di foto.",
  "Wahananya tidak terlihat di foto.",
  "Foto bukan di wahana ini.",
  "Foto tidak pantas. Kirim foto lain.",
] as const;

export const wahanaControlSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("tinjau"),
    submissionId: z.uuid("Foto tidak dikenali."),
    status: z.enum(["sah", "ditolak"]),
    note: z.string().trim().max(200, "Catatan maksimal 200 karakter.").optional(),
  }).strict(),
  // An approved photo back to the queue: its points and its place on the TV go at once (owner, 31 Dec 2026).
  z.object({ action: z.literal("batal"), submissionId: z.uuid("Foto tidak dikenali.") }).strict(),
  z.object({ action: z.literal("aktif"), rideId: z.uuid("Wahana tidak dikenali."), active: z.boolean() }).strict(),
]);
export type WahanaControlInput = z.infer<typeof wahanaControlSchema>;

/** What the sender reads about the photo just sent (the server's answer and the toast). */
export const wahanaSentText = ({ status, note }: WahanaSent["sent"]): string =>
  status === "sah" ? "Foto disetujui."
    : status === "ditolak" ? `Foto belum sesuai. ${note || "Ambil ulang fotonya."}`
      : "Foto terkirim. Panitia akan meninjau.";

/* ── Mode demo ────────────────────────────────────────────────────────────────────────────────── */

const SAMPLE_PROGRESS = [
  { name: "Rani", count: 2 }, { name: "Bima", count: 3 }, { name: "Dimas", count: 2 },
  { name: "Sari", count: 1 }, { name: "Nanda", count: 2 }, { name: "Raka", count: 2 },
];

/** The sample the participant screen showed before the wiring (Mode demo only). */
export function sampleWahanaView(): WahanaView {
  return {
    hours: { startsAt: "2027-01-07T09:00:00+07:00", endsAt: "2027-01-07T12:30:00+07:00" },
    trial: false, sample: true, ready: false,
    group: { id: "sample-1", number: 1, name: "OPUS" },
    points: 655,
    members: SAMPLE_PROGRESS.map((member, index) => ({ id: `sample-m-${index + 1}`, ...member })),
    rides: SAMPLE_WAHANA_RIDES.filter(ride => !ride.reserve).map(ride => ({
      id: ride.id, name: ride.name, tier: ride.tier, points: ride.points, heightReq: ride.heightReq, photoRule: "", active: ride.active,
      imageUrl: null, slotsTotal: ride.slotsTotal, slotsTaken: ride.slotsTaken, mine: false, myExpiresAt: null, holders: [], groupStatus: null,
    })),
    submissions: [],
  };
}

/** The sample the panitia screen showed before the wiring (Mode demo only). */
export function sampleWahanaControlView(): WahanaControlView {
  return {
    sample: true, ready: false,
    rides: SAMPLE_WAHANA_RIDES.map(ride => ({ id: ride.id, name: ride.name, tier: ride.tier, points: ride.points, active: ride.active, reserve: !!ride.reserve })),
    queue: [],
  };
}
