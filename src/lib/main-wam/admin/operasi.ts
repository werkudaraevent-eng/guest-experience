import { z } from "zod";
import type { ModerationCard } from "@/lib/main-wam/panitia/moderation";
import { moderateSchema } from "@/lib/main-wam/panitia/schemas";

/*
 * Admin WAM → Moderasi & Acara: what the page shows (OperasiData) and what it may change (operasiInputSchema).
 * Momen photos go through the panitia's decision (mw_moderate_photo); comments are hidden and shown again on
 * mw_photo_comments; Klasemen sits in mw_settings.module_config.klasemenTampil; Award Night and WAM Wrapped
 * in mw_award_night_state; the spill of Gelar Karya in module_config.spill (../spill.ts); Kru Intern in mw_intern_tasks. Jejak karbon has its own page (admin/karbon.ts).
 */

export const EVENT_DAYS = [1, 2, 3, 4] as const;
export type EventDay = (typeof EVENT_DAYS)[number];
/** The first day when pw_events has none (WAM 2026: 5 to 8 Januari 2027). */
export const FALLBACK_FIRST_DAY = "2027-01-05";
/** Award Night's big screen: 0 = nothing shown yet, then the four stages in order. */
export const REVEAL_STAGES = [
  "Pengantar dan rekap foto",
  "Pengumuman juara favorit",
  "Podium klasemen 6 sampai 1",
  "Grand Reveal skor final",
] as const;

export type AdminComment = {
  id: string;
  photoId: string;
  author: string;
  body: string;
  createdAt: string;
  status: "tampil" | "disembunyikan";
  reports: number;
  hiddenReason: string;
};

export type InternPerson = { id: string; name: string };

export type InternTask = {
  id: string;
  title: string;
  day: EventDay;
  startsAt: string;
  assigneeId: string | null;
  assignee: string | null;
  done: boolean;
};

/** Spill Gelar Karya: closed or open, and the sessions it covers as participants read them now (none: no Gelar Karya in the rundown). */
export type SpillState = { closed: boolean; sessions: { id: string; title: string; description: string }[] };

export type OperasiData = {
  photos: { reported: ModerationCard[]; hidden: ModerationCard[] };
  comments: AdminComment[];
  acara: { klasemenTampil: boolean; wrappedOpen: boolean; revealStage: number; spill: SpillState };
  interns: InternPerson[];
  tasks: InternTask[];
  /** False before the Main WAM tables exist: the page says it waits for the update. */
  migrated: boolean;
};

const id = z.string().uuid("Data tidak dikenali. Muat ulang halaman.");

export const operasiInputSchema = z.discriminatedUnion("section", [
  z.object({ section: z.literal("photo"), photoId: id }).extend(moderateSchema.shape),
  z.object({
    section: z.literal("comment"),
    commentId: id,
    hidden: z.boolean(),
    reason: z.string().trim().max(200, "Alasan paling panjang 200 karakter.").default(""),
  }),
  z.object({
    section: z.literal("acara"),
    klasemenTampil: z.boolean().optional(),
    spillClosed: z.boolean().optional(),
    wrappedOpen: z.boolean().optional(),
    revealStage: z.number().int().min(0).max(REVEAL_STAGES.length).optional(),
  }),
  z.object({
    section: z.literal("task_add"),
    title: z.string().trim().min(1, "Tulis tugasnya.").max(160, "Tugas paling panjang 160 karakter."),
    assigneeId: id.nullable(),
    day: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]),
  }),
  z.object({ section: z.literal("task_done"), id, done: z.boolean() }),
  z.object({ section: z.literal("task_delete"), id }),
]);
export type OperasiInput = z.infer<typeof operasiInputSchema>;
export type OperasiRequest = z.input<typeof operasiInputSchema>;

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 24 * 60 * 60 * 1000;

/** 08.00 WIB on the given day of the event. */
export function dayStart(firstDay: string, day: EventDay): string {
  const first = ISO_DATE.test(firstDay) ? firstDay : FALLBACK_FIRST_DAY;
  const at = new Date(Date.parse(`${first}T08:00:00+07:00`) + (day - 1) * DAY_MS);
  return at.toISOString();
}

/** Which day of the event a time falls on (WIB), kept between Hari 1 and Hari 4. */
export function dayOf(firstDay: string, startsAt: string): EventDay {
  const first = ISO_DATE.test(firstDay) ? firstDay : FALLBACK_FIRST_DAY;
  const offset = Math.floor((Date.parse(startsAt) - Date.parse(`${first}T00:00:00+07:00`)) / DAY_MS);
  return Math.min(4, Math.max(1, offset + 1)) as EventDay;
}
