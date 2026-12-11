import { z } from "zod";
import { uploadRequestSchema } from "@/lib/gallery";

/*
 * Unggah foto (/up), 10 Dec 2026: one place for every photo upload from the field. An album has a short address the admin
 * sets (/up/ctl), is open to anyone holding it or asks for a PIN, and takes photos only or a wish with an optional photo
 * (Wishing Corner, with its live Wishing Wall at /up/<album>/wall). Pure, so the rules are tested.
 */

export const UP_ALBUMS_MIGRATION = "202612100002_up_albums.sql";
export const WISH_MESSAGE_MOST = 140;
export const WISH_NAME_MOST = 40;
/** The most an album's word limit may be (a wish album may cap a wish at 1 to 30 words, 10 Dec 2026). */
export const WISH_WORDS_MOST = 30;

/** How many words a text has (runs of non-space). */
export const wordCount = (text: string) => text.trim().split(/\s+/).filter(Boolean).length;
/** The text cut after its `most`-th word (as typed: a space after the last word stays, so the next word can be started and is then cut). */
export function capWords(text: string, most: number): string {
  if (wordCount(text) <= most) return text;
  const words = text.trimStart().split(/(\s+)/);
  return words.slice(0, most * 2 - 1).join("");
}
/** Why a wish has too many words for its album, or null. */
export function wordsProblem(message: string, most: number | null | undefined): string | null {
  return most && wordCount(message) > most ? `Harapan paling banyak ${most} kata.` : null;
}
/** What the wall reads at most: the newest. */
export const WALL_MOST = 200;

export const albumModes = ["wish", "photo"] as const;
export type AlbumMode = (typeof albumModes)[number];
export const albumModeLabels: Record<AlbumMode, string> = { wish: "Harapan dan foto (Wishing Corner)", photo: "Foto saja" };
/** What a Wishing Wall plays (11 Dec 2026): the cards then the word cloud, the cards only, or the cloud only. */
export const wallShows = ["auto", "cards", "words", "video"] as const;
export type WallShow = (typeof wallShows)[number];
export const wallShowLabels: Record<WallShow, string> = { auto: "Otomatis: kartu harapan, awan kata, lalu video", cards: "Kartu harapan saja", words: "Awan kata saja", video: "Video saja" };
export const albumNames = ["choice", "always", "never"] as const;
export type AlbumNames = (typeof albumNames)[number];
export const albumNameLabels: Record<AlbumNames, string> = { choice: "Pengirim memilih", always: "Selalu tampil", never: "Tidak pernah tampil" };

/**
 * The address after /up/: 2 to 32 lowercase letters, digits and dashes, not starting or ending with a dash. Never in the shape of
 * a Hosting visit's code (word, four digits, dash, eight characters) or a gallery link (43 characters), which share /up/.
 */
export const ALBUM_SLUG = /^[a-z0-9][a-z0-9-]{0,30}[a-z0-9]$/;
const VISIT_SHAPE = /^[a-z]{2,6}\d{4}-[a-z0-9]{8}$/;
const RESERVED = new Set(["admin", "api", "wall", "new", "baru", "up"]);
export function slugProblem(slug: string): string | null {
  if (!ALBUM_SLUG.test(slug)) return "Alamat 2 sampai 32 karakter: huruf kecil, angka, dan tanda minus (tidak di awal atau akhir).";
  if (VISIT_SHAPE.test(slug) || RESERVED.has(slug)) return "Alamat ini dipakai sistem. Pilih alamat lain.";
  return null;
}
export const isAlbumSlug = (value: string) => slugProblem(value) === null;

export const PIN = /^\d{4,8}$/;

const text = (most: number) => z.string().trim().max(most);
/** The fields of an album, without defaults: a change touches only what it names. */
const albumFields = z.object({
  slug: z.string().trim().toLowerCase().refine(isAlbumSlug, { message: "Alamat 2 sampai 32 karakter: huruf kecil, angka, dan tanda minus." }),
  title: text(80).min(1, "Isi judul album."),
  tagline: text(80),
  mode: z.enum(albumModes),
  active: z.boolean(),
  /** A new PIN; "" removes it (open to anyone). Left out: unchanged. */
  pin: z.union([z.literal(""), z.string().regex(PIN, "PIN 4 sampai 8 angka.")]).optional(),
  toTv: z.boolean(),
  signTitle: text(40),
  signLine: text(40),
  names: z.enum(albumNames),
  maxItems: z.number().int().min(1).max(5000),
  closesAt: z.iso.datetime({ offset: true }).nullable(),
  /** A wish album's wall shows wishes from this moment; before it, the photos of `wallAlbumId` (10 Dec 2026). Null: wishes at once. */
  wishesAt: z.iso.datetime({ offset: true }).nullable(),
  /** The photo album whose photos the wall plays until `wishesAt` (e.g. the field photographers' /up/ctl-foto). */
  wallAlbumId: z.uuid().nullable(),
  /** A wish album's word limit (1 to 30); null: none, only the 140 characters. */
  wishWords: z.number().int().min(1).max(WISH_WORDS_MOST).nullable(),
  /** What the wall plays (11 Dec 2026). */
  wallShow: z.enum(wallShows),
});
/** A new album: what is left out gets its default. */
export const albumInputSchema = albumFields.extend({
  tagline: albumFields.shape.tagline.default(""),
  mode: albumFields.shape.mode.default("wish"),
  active: albumFields.shape.active.default(true),
  toTv: albumFields.shape.toTv.default(false),
  signTitle: albumFields.shape.signTitle.default(""),
  signLine: albumFields.shape.signLine.default(""),
  names: albumFields.shape.names.default("choice"),
  maxItems: albumFields.shape.maxItems.default(2000),
  closesAt: albumFields.shape.closesAt.default(null),
  wishesAt: albumFields.shape.wishesAt.default(null),
  wallAlbumId: albumFields.shape.wallAlbumId.default(null),
  wishWords: albumFields.shape.wishWords.default(null),
  wallShow: albumFields.shape.wallShow.default("auto"),
});
export type AlbumInput = z.infer<typeof albumInputSchema>;
export const albumPatchSchema = albumFields.partial().refine(patch => Object.keys(patch).length > 0, { message: "Tidak ada perubahan." });
export type AlbumPatch = z.infer<typeof albumPatchSchema>;

/*
 * Two optional questions under a wish (11 Dec 2026, the panitia's list cut to what it needs): how glad the sender was, 1 to 5,
 * answered with a face, and one line on what stayed with them or could be better. Seen only in the admin, never on the wall.
 */
export const FEEDBACK_NOTE_MOST = 200;
export const feedbackScales = [
  { key: "senang", question: "Seberapa senang kamu mengikuti kegiatan ini?", labels: ["Tidak senang", "Kurang senang", "Biasa saja", "Senang", "Sangat senang"] },
] as const;
export const feedbackOpen = [
  { key: "kesan", question: "Apa yang paling berkesan, atau yang bisa lebih baik?" },
] as const;
/** The faces of 1 to 5, saddest first. */
export const FEEDBACK_FACES = ["😢", "🙁", "😐", "😊", "😍"] as const;
const scale = z.number().int().min(1).max(5).nullable().default(null);
export const feedbackSchema = z.object({
  senang: scale,
  kesan: text(FEEDBACK_NOTE_MOST).default(""),
});
export type Feedback = z.infer<typeof feedbackSchema>;
export const emptyFeedback = (): Feedback => ({ senang: null, kesan: "" });
/** Whether any question was answered. */
export const answered = (feedback: Partial<Feedback> | null | undefined): boolean => !!feedback
  && (feedbackScales.some(({ key }) => !!feedback[key]) || feedbackOpen.some(({ key }) => !!feedback[key]?.trim()));

export const wishSchema = z.object({
  message: text(WISH_MESSAGE_MOST),
  name: text(WISH_NAME_MOST).default(""),
  showName: z.boolean().default(true),
  feedback: feedbackSchema.optional(),
});
export type WishInput = z.infer<typeof wishSchema>;
/** A wish on its own: it needs words. */
export const wishOnlySchema = wishSchema.extend({ message: text(WISH_MESSAGE_MOST).min(1, "Tulis harapanmu dulu.") });
/** A photo, with the wish that goes with it in a wish album (empty in a photo album). */
export const albumUploadSchema = uploadRequestSchema.extend({ wish: wishSchema.optional() });
export type AlbumUpload = z.infer<typeof albumUploadSchema>;

export const itemPatchSchema = z.object({ hidden: z.boolean().optional(), onTv: z.boolean().optional() })
  .refine(patch => Object.keys(patch).length > 0, { message: "Tidak ada perubahan." });

/** An album as the admin sees it. */
export type Album = {
  id: string; slug: string; title: string; tagline: string; mode: AlbumMode; active: boolean; hasPin: boolean; toTv: boolean;
  signTitle: string; signLine: string; names: AlbumNames; maxItems: number; closesAt: string | null; createdAt: string;
  /** Items in it (photos and wishes), hidden ones too. */
  used: number;
  /** Its newest shown photo, small (the admin list only). */
  cover?: string | null;
  /** The wall's plan (a wish album): wishes from `wishesAt`, the photos of `wallAlbumId` before it. Null before the migration. */
  wishesAt?: string | null;
  wallAlbumId?: string | null;
  /** The word limit of a wish (null: none). Null before its migration. */
  wishWords?: number | null;
  /** What the wall plays; "auto" before its migration. */
  wallShow?: WallShow;
  /** Whether the album has a video for its wall (11 Dec 2026). */
  wallVideo?: boolean;
};
/** What a phone sent to a wish album (one wish per phone), for the phone to show and change. */
export type MyWish = { id: string; message: string; name: string; showName: boolean; photo: string | null };
/** What the public pages may know of an album. */
export type PublicAlbum = {
  slug: string; title: string; tagline: string; mode: AlbumMode; names: AlbumNames; hasPin: boolean; wishWords?: number | null;
  /** Whether the album asks the feedback questions under a wish. */
  feedback?: boolean;
};

/** Why an album takes nothing now, or null. */
export function albumProblem(album: { active: boolean; closesAt: string | null; maxItems: number }, used: number, now = Date.now()): string | null {
  if (!album.active) return "Album ini sudah ditutup.";
  if (album.closesAt && Date.parse(album.closesAt) <= now) return "Album ini sudah ditutup.";
  if (used >= album.maxItems) return `Batas ${album.maxItems} kiriman untuk album ini sudah tercapai.`;
  return null;
}

/** Whether a sender's name shows under their wish, by the album's rule. */
export function nameShows(names: AlbumNames, showName: boolean): boolean {
  return names === "always" || (names === "choice" && showName);
}

/** The signature an album's photos carry on the TV, or null when it has none. */
export function signOf(album: { signTitle: string; signLine: string }): { title: string; line: string } | null {
  return album.signTitle.trim() ? { title: album.signTitle.trim(), line: album.signLine.trim() } : null;
}

/** Where an item's three files live in storage, under the album's own folder. */
export const itemFolder = (albumId: string, itemId: string) => `up/${albumId}/${itemId}`;

/** The name a downloaded original gets: the album, a piece of the item's id. */
export function itemFileName(slug: string, itemId: string, extension: string): string {
  return `${slug}-${itemId.slice(0, 8)}.${extension}`;
}

/** One wish or photo as the wall shows it. */
export type WallItem = {
  id: string; message: string; at: string;
  /** Null when the name does not show (the sender's choice or the album's rule). */
  name: string | null;
  /** Stable addresses (they redirect to storage), so a poll does not reload the pictures. */
  photo: { large: string; thumb: string } | null;
};
export type WallFeed = {
  album: PublicAlbum; items: WallItem[]; total: number;
  /** "photos" until the album's wishes time: the wall plays `photos` (with `sign`) and keeps the wishes for later. */
  phase?: "photos" | "wishes";
  /** What the wall plays (11 Dec 2026). */
  show?: WallShow;
  /** The wall's video, when the album has one: its address on this site (11 Dec 2026). */
  video?: string | null;
  wishesAt?: string | null;
  photos?: { id: string; large: string }[];
  sign?: { title: string; line: string } | null;
  /** A photo album's own wall (11 Dec 2026): its photos one by one, always, with the QR to send one more. */
  gallery?: boolean;
  /** Where the field photos are sent (the photo album's address, /up/ctl-foto), for the small QR on the photos (11 Dec 2026). */
  photoUpload?: string | null;
};

/** Whether a wall still plays photos (its wishes time not yet come) or shows the wishes. */
export function wallPhase(wishesAt: string | null | undefined, now = Date.now()): "photos" | "wishes" {
  return wishesAt && now < Date.parse(wishesAt) ? "photos" : "wishes";
}
