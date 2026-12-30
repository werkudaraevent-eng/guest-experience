import { z } from "zod";
import { idAiLab } from "./i18n/id/ai-lab";

/*
 * AI Lab (owner, 30 Dec 2026: no worksheet in the app, a short description and the kelompok's files, such as its PPT, which
 * Admin collects and opens and closes by the clock). docs/main-wam/KONTRAK.md, "AI Lab". Pure: shared by the screens, the APIs
 * and the tests.
 */

/** Files a kelompok may have at once, and the size of one. The words in i18n name both. */
export const LAB_MAX_FILES = 5;
export const LAB_MAX_MB = 100;
export const LAB_MAX_BYTES = LAB_MAX_MB * 1024 * 1024;

const starts = (...magic: number[]) => (bytes: Uint8Array) => magic.every((byte, index) => bytes[index] === byte);
const ZIP = starts(0x50, 0x4b, 0x03, 0x04), OLE = starts(0xd0, 0xcf, 0x11, 0xe0);
/** MP4 and MOV name a box at byte 4: ftyp, or in older MOV files moov, mdat, wide, free or skip. */
const MOVIE = (bytes: Uint8Array) => ["ftyp", "moov", "mdat", "wide", "free", "skip"].includes(String.fromCharCode(...bytes.slice(4, 8)));

/** By the name's ending, never the browser's word: phones leave the type of a .key or .ppt empty. `is` checks the first bytes. */
export const LAB_TYPES = {
  pptx: { mime: "application/vnd.openxmlformats-officedocument.presentationml.presentation", is: ZIP },
  ppt: { mime: "application/vnd.ms-powerpoint", is: OLE },
  key: { mime: "application/vnd.apple.keynote", is: ZIP },
  pdf: { mime: "application/pdf", is: starts(0x25, 0x50, 0x44, 0x46) },
  docx: { mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", is: ZIP },
  jpg: { mime: "image/jpeg", is: starts(0xff, 0xd8, 0xff) },
  jpeg: { mime: "image/jpeg", is: starts(0xff, 0xd8, 0xff) },
  png: { mime: "image/png", is: starts(0x89, 0x50, 0x4e, 0x47) },
  mp4: { mime: "video/mp4", is: MOVIE },
  mov: { mime: "video/quicktime", is: MOVIE },
} as const;
export type LabExt = keyof typeof LAB_TYPES;
export const LAB_ACCEPT = [...new Set(Object.entries(LAB_TYPES).flatMap(([ext, { mime }]) => [`.${ext}`, mime]))].join(",");

export function labExt(filename: string): LabExt | null {
  const ext = /\.([a-z0-9]+)$/i.exec(filename.trim())?.[1].toLowerCase();
  return ext && Object.hasOwn(LAB_TYPES, ext) ? ext as LabExt : null;
}

export const labStartSchema = z.object({
  name: z.string().trim().min(1, idAiLab["srv.lab.type"]).max(180, idAiLab["srv.lab.name"]).refine(name => labExt(name) !== null, idAiLab["srv.lab.type"]),
  size: z.number().int().min(1, idAiLab["srv.lab.empty"]).max(LAB_MAX_BYTES, idAiLab["srv.lab.big"]),
});
export type LabStart = z.infer<typeof labStartSchema>;
export const labConfirmSchema = labStartSchema.extend({ key: z.string().max(200), token: z.string().max(120) });
export type LabConfirm = z.infer<typeof labConfirmSchema>;
export const labRemoveSchema = z.object({ id: z.uuid() });

/** One file as the screens show it. `by`: the name of who uploaded it. */
export type LabFile = { id: string; name: string; size: number; by: string; at: string };
/** As kept in pw_settings; `key` is its place in private storage and never leaves the server. */
export type LabStored = LabFile & { key: string };

/* ── Where it is kept ─────────────────────────────────────────────────────────────────────────── */

const SLOTS = Array.from({ length: LAB_MAX_FILES }, (_, index) => index + 1);
/** A kelompok's rows, one per file, beside its worksheet's (`mwp_`, so "Reset hasil uji" clears both). */
export const labRowKeys = (groupId: string): string[] => SLOTS.map(slot => `mwp_${groupId.replace(/-/g, "").toLowerCase()}_f${slot}`);
export const LAB_HOURS_KEY = "mwl_atur";

export function parseLabFile(value: unknown): LabStored | null {
  const file = value as Partial<LabStored> | null;
  return file && typeof file === "object" && [file.id, file.name, file.by, file.at, file.key].every(item => typeof item === "string") && typeof file.size === "number"
    ? { id: file.id!, name: file.name!, size: file.size, by: file.by!, at: file.at!, key: file.key! } : null;
}

/* ── Opening hours ────────────────────────────────────────────────────────────────────────────── */

/** `close` null: open until Admin closes it. */
export type LabHours = { open: string; close: string | null };
export type LabPhase = "belum" | "buka" | "tutup";
/** Until Admin sets them: from the free time after the market to the start of the session (Agenda, 6 Jan 2027). */
export const LAB_HOURS: LabHours = { open: "2027-01-06T02:30:00.000Z", close: "2027-01-06T07:00:00.000Z" };

const instant = z.iso.datetime({ offset: true, message: "Isi tanggal dan jamnya." }).transform(value => new Date(value).toISOString());
export const labHoursSchema = z.object({ open: instant, close: instant.nullable() })
  .refine(({ open, close }) => close === null || open < close, { path: ["close"], message: "Jam tutup harus sesudah jam buka." });

export function parseLabHours(value: unknown): LabHours {
  const parsed = labHoursSchema.safeParse(value);
  return parsed.success ? parsed.data : LAB_HOURS;
}

export function labPhase({ open, close }: LabHours, now: number): LabPhase {
  if (now < Date.parse(open)) return "belum";
  return close !== null && now >= Date.parse(close) ? "tutup" : "buka";
}

/** "Buka sekarang": from now; a closing time already behind it is dropped. "Tutup sekarang": until now. */
export const labOpenNow = ({ close }: LabHours, now: Date): LabHours => ({ open: now.toISOString(), close: close !== null && Date.parse(close) > now.getTime() ? close : null });
export const labCloseNow = ({ open }: LabHours, now: Date): LabHours => ({ open: Date.parse(open) < now.getTime() ? open : new Date(now.getTime() - 1000).toISOString(), close: now.toISOString() });

/* ── What the screens get ─────────────────────────────────────────────────────────────────────── */

/** For a member; `mine` null: only the description (CoE, or no kelompok). `phase` is the server's clock, not the phone's. */
export type LabView = { hours: LabHours; phase: LabPhase; storage: boolean; mine: { team: string; files: LabFile[] } | null };
export type LabTicket = { key: string; uploadUrl: string; token: string };
/** For Admin. */
export type LabBoard = { hours: LabHours; phase: LabPhase; storage: boolean; groups: { id: string; number: number; name: string; files: LabFile[] }[] };

/** The session whose Detail sesi opens it, by its names so far. */
export const isLabSession = (title: string): boolean => /\bai lab\b|\bworkshop\b|\bgelar karya\b/i.test(title);

/** "Kelompok-1_Presentasi.pptx": the collected files say whose they are. */
export const labDownloadName = (groupNumber: number, name: string): string => `Kelompok-${groupNumber}_${name}`;
