import { z } from "zod";
import { mainWamApi } from "@/lib/routes";
import { sortStandings, standingTotal, type GroupStanding } from "./klasemen";

/*
 * WAM 2026 Wrapped v2 (owner, 23 Dec 2026: built as designed, revised later): the person's four days from what is
 * saved. Every part stands alone and is null when there is nothing to tell: the screen then says so plainly and never
 * shows a made-up number. src/lib/server/main-wam/wrapped.ts reads the tables; the pure steps are here (tested).
 */

export type WrappedAttendance = {
  /** Sessions with Absen the person checked in to, of `total` (published sessions that use Absen). */
  attended: number;
  total: number;
  first: string | null;
  /** The attended session with the most Momen photos; null when none of them has a photo. */
  lively: string | null;
  last: string | null;
};

export type WrappedMomen = {
  /** Photos the person posted that are shown in Momen. */
  uploaded: number;
  /** Photos of others that tag the person. */
  tagged: number;
  /** The person's photo with the most reactions from others; null when no photo has a reaction yet. */
  top: { src: string | null; reactions: number; session: string | null } | null;
};

export type WrappedTeam = {
  /** The kelompok's name; null when the person is in none. */
  name: string | null;
  /** 1 = first in the Klasemen; null while nothing is scored or the person has no kelompok. */
  rank: number | null;
  /** How many others are in the kelompok. */
  mates: number;
  /** Personal points and Misi done (Riwayat poin); null when the ledger cannot be read. */
  points: number | null;
  missions: number | null;
  /** The person's own Jejak karbon and the average of everyone, kg CO2e; null when not counted yet. */
  carbonKg: number | null;
  carbonAverageKg: number | null;
};

export type WrappedVideo = { src: string; poster: string | null };

export type WrappedData = {
  name: string;
  attendance: WrappedAttendance | null;
  momen: WrappedMomen | null;
  team: WrappedTeam | null;
  /** The BOD's video; null until it is uploaded (the closing slide then says it is coming). */
  video: WrappedVideo | null;
};

/**
 * The fallback for the BOD's closing video ("Someone wants to say hi") when none is uploaded in Admin WAM 2026 →
 * Kiriman spesial (see "Video penutup BOD" below): null, so the closing slide says it is coming.
 */
export const WRAPPED_BOD_VIDEO: WrappedVideo | null = null;

/*
 * Video penutup BOD (owner, 24 Dec 2026: "wrap video juga belum ada tempat upload nya"): Admin WAM 2026 → Kiriman
 * spesial → the Wrapped card uploads one video (MP4 or WebM, at most 300 MB) and an optional cover image. Like the
 * theme's KV images: the server names the key and signs the type, size and name; the browser puts the file in
 * private storage; the server checks the first bytes and keeps it. What is kept is a small JSON in storage
 * (WRAPPED_VIDEO_MANIFEST_KEY, no database migration); participants play it through this site
 * (mainWamApi.wrappedVideo), a short-lived signed address for whom Main WAM is on for. Pure: shared by the admin
 * card, the API and the server.
 */

export const WRAPPED_VIDEO_PARTS = ["video", "poster"] as const;
export type WrappedVideoPart = (typeof WRAPPED_VIDEO_PARTS)[number];
export const WRAPPED_VIDEO_TYPES = { "video/mp4": "mp4", "video/webm": "webm" } as const;
export const WRAPPED_POSTER_TYPES = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" } as const;
export type WrappedVideoMime = keyof typeof WRAPPED_VIDEO_TYPES;
export type WrappedPosterMime = keyof typeof WRAPPED_POSTER_TYPES;
/** 300 MB: a few minutes of 1080p H.264 fits; anything larger should be compressed before upload. */
export const WRAPPED_VIDEO_BYTES = 300 * 1024 * 1024;
/** 4 MB, as a KV image. */
export const WRAPPED_POSTER_BYTES = 4 * 1024 * 1024;
export const WRAPPED_VIDEO_MANIFEST_KEY = "main-wam/wrapped/video.json";

const EXTENSIONS: Record<string, string> = { ...WRAPPED_VIDEO_TYPES, ...WRAPPED_POSTER_TYPES };
export const wrappedVideoKey = (part: WrappedVideoPart, id: string, mime: string) => `main-wam/wrapped/${part}-${id}.${EXTENSIONS[mime] ?? "bin"}`;
export const isWrappedVideoKey = (key: string, part: WrappedVideoPart) =>
  new RegExp(`^main-wam/wrapped/${part}-[0-9a-f-]{36}\\.(${part === "video" ? "mp4|webm" : "jpg|png|webp"})$`).test(key);

const fileName = z.string().trim().min(1, "Nama berkas kosong.").max(160, "Nama berkas terlalu panjang.")
  .regex(/^[^\u0000-\u001f\u007f]+$/, "Nama berkas tidak terbaca.");
const videoStart = z.object({
  part: z.literal("video"),
  mime: z.enum(Object.keys(WRAPPED_VIDEO_TYPES) as [WrappedVideoMime, ...WrappedVideoMime[]], { message: "Pilih video MP4 atau WebM." }),
  size: z.number().int().min(1, "Berkas kosong.").max(WRAPPED_VIDEO_BYTES, "Video lebih dari 300 MB. Perkecil dulu, lalu unggah lagi."),
  name: fileName,
});
const posterStart = z.object({
  part: z.literal("poster"),
  mime: z.enum(Object.keys(WRAPPED_POSTER_TYPES) as [WrappedPosterMime, ...WrappedPosterMime[]], { message: "Pilih gambar JPG, PNG, atau WebP." }),
  size: z.number().int().min(1, "Berkas kosong.").max(WRAPPED_POSTER_BYTES, "Gambar lebih dari 4 MB."),
  name: fileName,
});
const confirmed = { key: z.string().min(1).max(200), token: z.string().regex(/^\d{10,13}\.[0-9a-f]{64}$/, "Unggahan tidak dikenali. Ulangi dari awal.") };
export const wrappedVideoStartSchema = z.discriminatedUnion("part", [videoStart, posterStart]);
export type WrappedVideoStart = z.infer<typeof wrappedVideoStartSchema>;
export const wrappedVideoConfirmSchema = z.discriminatedUnion("part", [videoStart.extend(confirmed), posterStart.extend(confirmed)]);
export type WrappedVideoConfirm = z.infer<typeof wrappedVideoConfirmSchema>;

/** What a kept file is: its key in storage, type, size, the name it was uploaded with, a version for the address. */
export type WrappedMediaFile = { key: string; mime: string; size: number; name: string; version: string; uploadedAt: string };
export type WrappedVideoManifest = { video: WrappedMediaFile | null; poster: WrappedMediaFile | null };
export const EMPTY_WRAPPED_VIDEO: WrappedVideoManifest = { video: null, poster: null };

/** The admin card's view: never the storage key, only what to show and the address to preview it. */
export type WrappedMediaView = Omit<WrappedMediaFile, "key"> & { src: string };
export type WrappedVideoAdmin = { storage: boolean; video: WrappedMediaView | null; poster: WrappedMediaView | null };

const isObject = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object" && !Array.isArray(value);

function parseFile(value: unknown, part: WrappedVideoPart): WrappedMediaFile | null {
  if (!isObject(value)) return null;
  const { key, mime, size, name, version, uploadedAt } = value;
  const types: Record<string, string> = part === "video" ? WRAPPED_VIDEO_TYPES : WRAPPED_POSTER_TYPES;
  if (typeof key !== "string" || !isWrappedVideoKey(key, part)) return null;
  if (typeof mime !== "string" || !(mime in types)) return null;
  if (typeof size !== "number" || !Number.isInteger(size) || size < 1) return null;
  if (typeof version !== "string" || !/^[\w-]{1,40}$/.test(version)) return null;
  const shownName = typeof name === "string" && fileName.safeParse(name).success ? name.trim() : `${part}.${types[mime]}`;
  return { key, mime, size, name: shownName, version, uploadedAt: typeof uploadedAt === "string" && !Number.isNaN(Date.parse(uploadedAt)) ? uploadedAt : new Date(0).toISOString() };
}

/** The kept JSON as it is read back; anything unreadable is left out (a cover without a video counts as none). */
export function parseWrappedVideoManifest(value: unknown): WrappedVideoManifest {
  const raw = isObject(value) ? value : {};
  const video = parseFile(raw.video, "video");
  return { video, poster: video ? parseFile(raw.poster, "poster") : null };
}

/** What Wrapped's closing slide plays: addresses on this site, the version in them so a new upload is fetched fresh. */
export function wrappedVideoOf(manifest: WrappedVideoManifest): WrappedVideo | null {
  if (!manifest.video) return null;
  return {
    src: mainWamApi.wrappedVideo("video", manifest.video.version),
    poster: manifest.poster ? mainWamApi.wrappedVideo("poster", manifest.poster.version) : null,
  };
}

export function wrappedVideoAdminOf(manifest: WrappedVideoManifest, storage: boolean): WrappedVideoAdmin {
  const view = (file: WrappedMediaFile | null, part: WrappedVideoPart): WrappedMediaView | null => {
    if (!file) return null;
    const { key: _key, ...rest } = file;
    void _key;
    return { ...rest, src: mainWamApi.wrappedVideo(part, file.version) };
  };
  return { storage, video: view(manifest.video, "video"), poster: view(manifest.poster, "poster") };
}

/** The kind of video from its first bytes: MP4 has "ftyp" at byte 4, WebM starts with the EBML mark. */
export function sniffVideo(bytes: Uint8Array): "mp4" | "webm" | null {
  if (bytes.length >= 8 && bytes[4] === 0x66 && bytes[5] === 0x74 && bytes[6] === 0x79 && bytes[7] === 0x70) return "mp4";
  if (bytes.length >= 4 && bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) return "webm";
  return null;
}

/** "128,4 MB", "820 KB": a file's size for the admin card. */
export function fileSizeLabel(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toLocaleString("id-ID", { maximumFractionDigits: 1 })} MB`;
  return `${Math.max(1, Math.round(bytes / 1024)).toLocaleString("id-ID")} KB`;
}

export type WrappedSessionRow = { id: string; title: string; startsAt: string; status: string; usesAttendance: boolean };

/**
 * Kehadiran: sessions with Absen attended of those published, the first and last attended, and the most lively one
 * (the most Momen photos). Null when the event has no session with Absen or the person has no check-in.
 */
export function summarizeAttendance(sessions: readonly WrappedSessionRow[], attendedIds: readonly string[], photoSessionIds: readonly (string | null)[]): WrappedAttendance | null {
  const counted = sessions.filter(session => session.status === "terbit" && session.usesAttendance);
  if (!counted.length) return null;
  const mine = new Set(attendedIds);
  const attended = counted.filter(session => mine.has(session.id)).sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
  if (!attended.length) return null;
  const photos = new Map<string, number>();
  for (const id of photoSessionIds) if (id) photos.set(id, (photos.get(id) ?? 0) + 1);
  let lively: WrappedSessionRow | null = null;
  for (const session of attended) if ((photos.get(session.id) ?? 0) > (lively ? photos.get(lively.id) ?? 0 : 0)) lively = session;
  return { attended: attended.length, total: counted.length, first: attended[0].title, lively: lively?.title ?? null, last: attended[attended.length - 1].title };
}

/** The photo with the most reactions (the earlier one on a tie); null when none has a reaction. */
export function topPhoto<T extends { id: string; takenAt: string }>(photos: readonly T[], reactions: ReadonlyMap<string, number>): (T & { reactions: number }) | null {
  let best: (T & { reactions: number }) | null = null;
  for (const photo of photos) {
    const count = reactions.get(photo.id) ?? 0;
    if (count <= 0) continue;
    if (!best || count > best.reactions || (count === best.reactions && Date.parse(photo.takenAt) < Date.parse(best.takenAt))) best = { ...photo, reactions: count };
  }
  return best;
}

/**
 * The person's kelompok in the Klasemen: its name, its place (kelompok with the same total share a place) and how many
 * others are in it. No place while nothing is scored yet. Null name when the person is in no kelompok.
 */
export function teamPlace(standings: readonly GroupStanding[], personId: string): Pick<WrappedTeam, "name" | "rank" | "mates"> {
  const own = standings.find(group => group.members.some(member => member.id === personId));
  if (!own) return { name: null, rank: null, mates: 0 };
  const sorted = sortStandings(standings);
  const total = standingTotal(own);
  const scored = sorted.some(group => standingTotal(group) > 0);
  return { name: own.name, rank: scored ? 1 + sorted.filter(group => standingTotal(group) > total).length : null, mates: Math.max(0, own.members.length - 1) };
}

/** 3400 → "3.400" (id-ID). */
export const wrappedNumber = (value: number): string => Math.round(value).toLocaleString("id-ID");

/** 12.43 → "12,4 kg"; 15 → "15 kg". */
export const wrappedKg = (value: number): string => `${value.toLocaleString("id-ID", { maximumFractionDigits: 1 })} kg`;

/** The lines of the share card, only those with data (a card never shows a made-up number). */
export function shareLines(data: WrappedData): { label: string; value: string }[] {
  const lines: { label: string; value: string }[] = [];
  if (data.attendance) lines.push({ label: "Sesi hadir", value: `${data.attendance.attended}/${data.attendance.total}` });
  if (data.momen) lines.push({ label: "Foto", value: wrappedNumber(data.momen.uploaded) });
  if (data.team?.points != null) lines.push({ label: "Poin", value: wrappedNumber(data.team.points) });
  if (data.team?.name) lines.push({ label: "Tim", value: data.team.rank ? `#${data.team.rank} ${data.team.name}` : data.team.name });
  return lines;
}

/** "Rani · OPUS", or the name alone. */
export const shareTitle = (data: WrappedData): string => (data.team?.name ? `${data.name} · ${data.team.name}` : data.name);
