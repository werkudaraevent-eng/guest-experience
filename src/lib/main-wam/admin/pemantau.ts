import { z } from "zod";
import type { ConsoleTone } from "@/components/console/types";
import { FREE_MAX, FREE_POINTS } from "../foto-bebas";
import { effectiveVerdict, isHeldVerdict, POST_DECISIONS, type PostCheck, type PostDecision, type PostVerdict } from "../kualitas";
import { MODERATION_NOTE_MAX } from "../panitia/schemas";
import type { PersonPoints } from "../poin-hitung";

/*
 * Admin WAM 2026 → Pemantau (owner, 31 Dec 2026: watch all content and points, and each peserta's points in detail, as
 * tables; later that day: see the post itself and hide it). Two tables: the points per person, and everything people sent.
 * It changes whether a post or comment is shown (decisionSchema) and whether a post is spam, AI-made or fine
 * (judgementSchema), which decides if it earns points. Pure: shared by the server, the
 * page and the tests.
 *   - Personal points are countPoints' (poin-hitung.ts), the same number as Rincian poin on the phone.
 *   - What a kelompok earns together (Misi kelompok, BNS, Jatim Park) is marked "tim": it is not in a person's total.
 *   - Votes, scores and Silent Meeting's answers are secret and are never read here.
 */

/** Where a person's points come from, in the order of the columns; together they are the total. */
export const POINT_PARTS = [
  { key: "misi", label: "Misi mandiri" },
  { key: "share", label: "Misi kelompok" },
  { key: "momen", label: "Timeline" },
  { key: "gratitude", label: "Syukur" },
  { key: "instan", label: "Instan" },
  { key: "interaksi", label: "Reaksi, komentar" },
  { key: "karbon", label: "Jejak karbon" },
  { key: "manual", label: "Dari panitia" },
] as const;
export type PointPart = (typeof POINT_PARTS)[number]["key"];
export type PartPoints = Record<PointPart, number>;

export function partsOf(sum: PersonPoints | undefined): PartPoints {
  return Object.fromEntries(POINT_PARTS.map(({ key }) => [key, (key === "share" ? sum?.groupShare : sum?.kinds[key]) ?? 0])) as PartPoints;
}

export type PersonRow = {
  id: string; name: string; department: string; groupId: string | null; group: string | null;
  total: number; parts: PartPoints;
  /** How many things they sent (rows of the other table). */
  content: number;
  /** When they last sent something or got points; null: never. */
  lastAt: string | null;
};

export const CONTENT_KINDS = ["timeline", "instan", "komentar", "misi", "bns", "jatim"] as const;
export type ContentKind = (typeof CONTENT_KINDS)[number];
export const contentKindLabels: Record<ContentKind, string> = { timeline: "Timeline", instan: "Instan", komentar: "Komentar", misi: "Bukti misi", bns: "BNS", jatim: "Jatim Park" };

export const CONTENT_STATES = ["tampil", "menunggu", "ditolak", "disembunyikan", "dihapus"] as const;
export type ContentState = (typeof CONTENT_STATES)[number];
export const contentStateLabels: Record<ContentState, string> = { tampil: "Tampil atau sah", menunggu: "Menunggu ditinjau", ditolak: "Ditolak", disembunyikan: "Disembunyikan", dihapus: "Dihapus panitia" };

export type ContentRow = {
  /** Where it is stored and its id: "foto:<uuid>". Also what its picture is asked for with. */
  key: string;
  kind: ContentKind; personId: string; person: string; groupId: string | null; group: string | null;
  /** The mission, the ride or the square; empty for a post. */
  title: string;
  /** What the person wrote. */
  text: string;
  at: string; state: ContentState; photo: boolean;
  /** null: a comment, whose points are counted per day. */
  points: number | null;
  /** How much of `points` is the gratitude bonus. */
  bonus?: number;
  /** For the kelompok, not in the person's own total. */
  team?: boolean;
  /** Sent while the game was in practice: it counts for nothing. */
  practice?: boolean;
  /** A comment: the key of the post it is on. */
  on?: string;
  /** While hidden: who hid it (null: the super admin, or the third report), when, and why. */
  hidden?: { by: string | null; at: string | null; reason: string };
  /** A post the AI judged, or the panitia did. */
  check?: PostCheck;
  /** Points it earned that are held because it is spam or AI-made (positive; not in `points`). */
  held?: number;
};

/* ── Hiding and deleting ──────────────────────────────────────────────────────────────────────── */

export const HIDE_REASONS = ["tidak_pantas", "data_pribadi", "keberatan", "spam"] as const;
export type HideReason = (typeof HIDE_REASONS)[number];
/** What a kind of content can be given as the reason (the panitia's own lists: panitia/schemas.ts). */
export const hideReasonsOf = (kind: ContentKind): HideReason[] => (kind === "komentar" ? ["tidak_pantas", "data_pribadi", "spam"] : ["tidak_pantas", "data_pribadi", "keberatan"]);

/**
 * What can be done with a row here: a post or comment is hidden, shown again or deleted. A proof (Misi, BNS, Jatim Park) is not:
 * its status decides its points, so it is judged on its own page.
 */
export function decisionsFor(row: Pick<ContentRow, "kind" | "state">): Decision["action"][] {
  if (row.kind !== "timeline" && row.kind !== "instan" && row.kind !== "komentar") return [];
  if (row.state === "disembunyikan") return ["tampilkan", "hapus"];
  return row.state === "tampil" || (row.state === "menunggu" && row.kind !== "komentar") ? ["sembunyikan", "hapus"] : [];
}

/** The content after a decision: a deleted photo is gone with its comments, a deleted comment stays as a record. */
export function applyDecision(content: readonly ContentRow[], { key, action }: Pick<DecisionRequest, "key" | "action">): ContentRow[] {
  if (action === "hapus" && key.startsWith("foto:")) return content.filter(row => row.key !== key && row.on !== key);
  const state = action === "sembunyikan" ? "disembunyikan" : action === "hapus" ? "dihapus" : "tampil";
  return content.map(row => (row.key === key ? { ...row, state, hidden: undefined } : row));
}

const DECIDABLE = /^(foto|komentar):[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** POST mainWamAdminApi.monitor: `from` is the state the admin saw, so a decision someone else made first is not undone. */
export const decisionSchema = z.object({
  key: z.string().regex(DECIDABLE, "Konten ini tidak bisa diubah dari sini."),
  action: z.enum(["sembunyikan", "tampilkan", "hapus"]),
  from: z.enum(["tampil", "menunggu", "disembunyikan"]),
  reason: z.enum(HIDE_REASONS).nullable().default(null),
  note: z.string().trim().max(MODERATION_NOTE_MAX, `Catatan paling panjang ${MODERATION_NOTE_MAX} karakter.`).default(""),
});
export type Decision = z.infer<typeof decisionSchema>;
export type DecisionRequest = z.input<typeof decisionSchema>;

/* ── What a post is ───────────────────────────────────────────────────────────────────────────── */

/** What panitia can call this post: only what changes something, and only while it is shown (hidden, it earns nothing anyway). */
export function judgementsFor(row: Pick<ContentRow, "kind" | "state" | "check">): PostDecision[] {
  if ((row.kind !== "timeline" && row.kind !== "instan") || row.state !== "tampil") return [];
  const now = effectiveVerdict(row.check);
  return POST_DECISIONS.filter(as => (as === "wajar" ? now === "ragu" || isHeldVerdict(now) : now !== as));
}

/** POST mainWamAdminApi.monitorJudge. */
export const judgementSchema = z.object({
  key: z.string().regex(/^foto:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, "Konten ini tidak bisa dinilai dari sini."),
  as: z.enum(POST_DECISIONS),
});
export type Judgement = z.infer<typeof judgementSchema>;

/** Which picture a key stands for. */
export const PHOTO_SOURCES = ["foto", "misi", "bns", "jatim", "bebas"] as const;
export type PhotoSource = (typeof PHOTO_SOURCES)[number];
const KEY = /^(foto|misi|bns|jatim|bebas):([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;
export function parsePhotoKey(key: string): { source: PhotoSource; id: string } | null {
  const match = KEY.exec(key);
  return match ? { source: match[1] as PhotoSource, id: match[2].toLowerCase() } : null;
}

export type PemantauData = {
  at: string;
  people: PersonRow[];
  content: ContentRow[];
  groups: { id: string; name: string }[];
  /** What could not be read just now, in words; the rest is complete. */
  missing: string[];
};

/** One line of a person's points. `at` null: worked out, not an entry of its own (the share of Misi kelompok). */
export type PointLine = { id: string; at: string | null; source: string; detail: string; points: number; photoKey: string | null };
/** A level of a game in the train: for the kelompok, as the average of its members. */
export type GameLine = { id: string; at: string; game: string; detail: string; points: number; practice: boolean };
export type PersonDetail = { lines: PointLine[]; total: number; games: GameLine[] };

/* ── What a piece of content is worth ─────────────────────────────────────────────────────────── */

type TeamItem = { key: string; group: string | null; /** The square, ride or mission. */ of: string; points: number; sah: boolean; at: string };
/**
 * Points for a kelompok, per item: once per square, ride or mission, to the best (then the first) of its approved ones, as
 * the Klasemen counts them. Everything else is 0.
 */
export function onceEach(items: readonly TeamItem[]): Map<string, number> {
  const best = new Map<string, TeamItem>();
  for (const item of items) {
    if (!item.sah || !item.group) continue;
    const slot = `${item.group}|${item.of}`;
    const kept = best.get(slot);
    if (!kept || item.points > kept.points || (item.points === kept.points && item.at < kept.at)) best.set(slot, item);
  }
  return new Map([...best.values()].map(item => [item.key, item.points]));
}

/** Rides outside the list: FREE_POINTS each, at most FREE_MAX per kelompok and place (freePoints), the earliest first. */
export function freeEach(items: readonly { key: string; group: string; venue: string; ride: string; sah: boolean; at: string }[]): Map<string, number> {
  const seen = new Map<string, Set<string>>();
  const out = new Map<string, number>();
  for (const item of [...items].sort((a, b) => a.at.localeCompare(b.at))) {
    if (!item.sah) continue;
    const slot = `${item.group}|${item.venue}`;
    const rides = seen.get(slot) ?? new Set<string>();
    if (rides.has(item.ride) || rides.size >= FREE_MAX) continue;
    seen.set(slot, rides.add(item.ride));
    out.set(item.key, FREE_POINTS);
  }
  return out;
}

/* ── Filtering and sorting ────────────────────────────────────────────────────────────────────── */

/** Every word of the search is somewhere in the texts. */
export function matches(query: string, ...texts: (string | null)[]): boolean {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const all = texts.join(" ").toLowerCase();
  return words.every(word => all.includes(word));
}

/** "semua", "tanpa" (no kelompok), or a kelompok's id. */
export const inGroup = (choice: string, groupId: string | null) => choice === "semua" || (choice === "tanpa" ? !groupId : groupId === choice);

export type PersonSort = "nama" | "kelompok" | "total" | "konten" | "terakhir" | PointPart;
export type Direction = "naik" | "turun";
/** Names start at A, numbers and times at the highest. */
export const firstDirection = (key: PersonSort): Direction => (key === "nama" || key === "kelompok" ? "naik" : "turun");

export function sortPeople(rows: readonly PersonRow[], key: PersonSort, direction: Direction): PersonRow[] {
  const sign = direction === "naik" ? 1 : -1;
  const byName = (a: PersonRow, b: PersonRow) => a.name.localeCompare(b.name, "id");
  const compare = (a: PersonRow, b: PersonRow): number => {
    switch (key) {
      case "nama": return sign * byName(a, b);
      // Without a kelompok always last.
      case "kelompok": return a.group && b.group ? sign * a.group.localeCompare(b.group, "id", { numeric: true }) : Number(!a.group) - Number(!b.group);
      case "terakhir": return sign * (a.lastAt ?? "").localeCompare(b.lastAt ?? "");
      case "konten": return sign * (a.content - b.content);
      case "total": return sign * (a.total - b.total);
      default: return sign * (a.parts[key] - b.parts[key]);
    }
  };
  return [...rows].sort((a, b) => compare(a, b) || byName(a, b));
}

/** "belum": a Timeline post that was never judged. */
export type QualityFilter = PostVerdict | "belum" | "semua";
export const hasQuality = (row: ContentRow, quality: QualityFilter): boolean => {
  if (quality === "semua") return true;
  const verdict = effectiveVerdict(row.check);
  return quality === "belum" ? row.kind === "timeline" && !verdict : verdict === quality;
};
export type ContentFilter = { kind: ContentKind | "semua"; state: ContentState | "semua"; group: string; query: string; quality?: QualityFilter };
export const filterContent = (rows: readonly ContentRow[], filter: ContentFilter): ContentRow[] => rows.filter(row =>
  (filter.kind === "semua" || row.kind === filter.kind) && (filter.state === "semua" || row.state === filter.state)
  && inGroup(filter.group, row.groupId) && hasQuality(row, filter.quality ?? "semua") && matches(filter.query, row.person, row.title, row.text));

export const verdictTones: Record<PostVerdict, ConsoleTone> = { berkualitas: "ok", ragu: "warn", spam: "bad", ai: "bad" };

/** The status in a cell, with the word its own screen uses. */
export function stateCell(row: Pick<ContentRow, "kind" | "state">): { label: string; tone: ConsoleTone } {
  if (row.state === "menunggu") return { label: "Menunggu", tone: "warn" };
  if (row.state === "disembunyikan") return { label: "Disembunyikan", tone: "bad" };
  if (row.state === "dihapus") return { label: "Dihapus", tone: "bad" };
  if (row.state === "ditolak") return { label: "Ditolak", tone: "bad" };
  return { label: row.kind === "misi" ? "Disetujui" : row.kind === "bns" || row.kind === "jatim" ? "Sah" : "Tampil", tone: "ok" };
}

export const pointText = (points: number) => `${points > 0 ? "+" : ""}${points.toLocaleString("id-ID")}`;
