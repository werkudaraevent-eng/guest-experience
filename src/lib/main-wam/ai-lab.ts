import { z } from "zod";
import { idAiLab } from "./i18n/id/ai-lab";

/*
 * AI Lab (owner, 30 Dec 2026: no worksheet in the app, a short description and the kelompok's files, such as its PPT, which
 * Admin collects and opens and closes by the clock). docs/main-wam/KONTRAK.md, "AI Lab". Pure: shared by the screens, the APIs
 * and the tests.
 */

/**
 * Any kind of file (owner, 30 Dec 2026: "bisa upload apa saja jadi tidak membatasi"). What is left is technical: storage takes
 * 5 GB in one upload, and a kelompok's row names (40 characters) leave room for 99 files.
 */
export const LAB_MAX_FILES = 99;
export const LAB_MAX_GB = 5;
export const LAB_MAX_BYTES = LAB_MAX_GB * 1000 ** 3;
/** One type for every file, so storage never shows one as a page: it is always downloaded. */
export const LAB_MIME = "application/octet-stream";

export const labStartSchema = z.object({
  name: z.string().trim().min(1, idAiLab["srv.lab.name"]).max(180, idAiLab["srv.lab.name"]),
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
/** The same rows as a LIKE pattern: 99 names each would make the address too long. No id: every kelompok. */
export const labRowPattern = (groupId?: string): string => `mwp_${groupId ? groupId.replace(/-/g, "").toLowerCase() : "%"}_f%`;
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

/** The one button, in Admin and on the phone of who runs the event. */
export const labSwitchSchema = z.object({ now: z.enum(["buka", "tutup"]) });
export type LabSwitch = z.infer<typeof labSwitchSchema>["now"];

/* ── What the screens get ─────────────────────────────────────────────────────────────────────── */

/** For a member; `mine` null: only the description (CoE, or no kelompok). `phase` is the server's clock, not the phone's. */
export type LabView = { hours: LabHours; phase: LabPhase; storage: boolean; mine: { team: string; files: LabFile[] } | null };
export type LabTicket = { key: string; uploadUrl: string; token: string };
/** For Admin. */
export type LabBoard = { hours: LabHours; phase: LabPhase; storage: boolean; groups: { id: string; number: number; name: string; files: LabFile[] }[] };

/** For who runs the event (Lapangan and Monitoring). `hidden`: the spill is still closed, so no participant sees AI Lab. `vote`: the jury's, null when there is none. */
export type LabControl = { /** The server's clock. */ now: string; board: LabBoard; hidden: boolean; vote: { id: string; title: string; status: "menunggu" | "dibuka" | "selesai"; voters: number } | null };

/** How many kelompok handed something in. */
export const labSent = ({ groups }: Pick<LabBoard, "groups">): number => groups.filter(group => group.files.length > 0).length;

/** The session whose Detail sesi opens it, by its names so far. */
export const isLabSession = (title: string): boolean => /\bai lab\b|\bworkshop\b|\bgelar karya\b/i.test(title);

/** "Kelompok-1_Presentasi.pptx": the collected files say whose they are. */
export const labDownloadName = (groupNumber: number, name: string): string => `Kelompok-${groupNumber}_${name}`;
