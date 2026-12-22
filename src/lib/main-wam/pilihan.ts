import { z } from "zod";

/*
 * Pilihan peserta (FigCraft halaman 21c, 22 Des 2026): a choice that rides on a panitia's Pengumuman.
 * The panitia write an announcement and, when it needs an answer, add options: pick one or pick a
 * few, each option with or without a stock, and a closing time. The people the announcement reached
 * answer it in the app (Beranda's card → Pilihan screen) and may change their answer until it
 * closes. An option with a stock that is used up can no longer be picked; the database holds the
 * stock under a lock (mw_choice_answer), so two people never take the last place.
 *
 * This file is the shared contract: the words the screens show, the limits both sides check, the
 * shapes the API sends, and the pure rules. The server lives in src/lib/server/main-wam/pilihan.ts.
 */

const id = z.uuid("Data tidak dikenali. Muat ulang halaman.");
const instant = z.iso.datetime({ offset: true, message: "Jam tidak dikenali." });

export const CHOICE_OPTIONS_MIN = 2;
export const CHOICE_OPTIONS_MAX = 12;
export const CHOICE_LABEL_MAX = 60;
export const CHOICE_DETAIL_MAX = 100;
export const CHOICE_STOCK_MAX = 999;
/** How far ahead a choice may close: 7 days. */
export const CHOICE_OPEN_MAX_MS = 7 * 86_400_000;

/** "satu": one option (radio). "beberapa": up to maxPicks options (checkbox). */
export const CHOICE_MODES = ["satu", "beberapa"] as const;
export type ChoiceMode = (typeof CHOICE_MODES)[number];

export const choiceOptionInputSchema = z.object({
  label: z.string().trim().min(1, "Tulis nama pilihan.").max(CHOICE_LABEL_MAX, `Nama pilihan paling panjang ${CHOICE_LABEL_MAX} karakter.`),
  detail: z.string().trim().max(CHOICE_DETAIL_MAX, `Keterangan paling panjang ${CHOICE_DETAIL_MAX} karakter.`).default(""),
  /** null = tanpa batas. */
  stock: z.number().int("Stok harus bilangan bulat.").min(1, "Stok paling sedikit 1.").max(CHOICE_STOCK_MAX, `Stok paling banyak ${CHOICE_STOCK_MAX}.`).nullable().default(null),
});
export type ChoiceOptionInput = z.infer<typeof choiceOptionInputSchema>;

/** The choice part of POST mainWamApi.announcements (optional: an announcement without it is a plain one). */
export const choiceInputSchema = z.object({
  mode: z.enum(CHOICE_MODES, { message: "Pilih jenis jawaban." }),
  /** "satu": always 1. "beberapa": 2 up to the number of options. */
  maxPicks: z.number().int().min(1).max(CHOICE_OPTIONS_MAX).default(1),
  closesAt: instant,
  options: z.array(choiceOptionInputSchema).min(CHOICE_OPTIONS_MIN, `Tambahkan minimal ${CHOICE_OPTIONS_MIN} pilihan.`).max(CHOICE_OPTIONS_MAX, `Paling banyak ${CHOICE_OPTIONS_MAX} pilihan.`),
}).superRefine((value, ctx) => {
  const seen = new Set<string>();
  value.options.forEach((option, index) => {
    const key = option.label.toLocaleLowerCase("id");
    if (seen.has(key)) ctx.addIssue({ code: "custom", path: ["options", index, "label"], message: "Nama pilihan sudah ada." });
    seen.add(key);
  });
  if (value.mode === "beberapa" && (value.maxPicks < 2 || value.maxPicks > value.options.length)) {
    ctx.addIssue({ code: "custom", path: ["maxPicks"], message: `Boleh pilih 2 sampai ${value.options.length}.` });
  }
}).transform(value => ({ ...value, maxPicks: value.mode === "satu" ? 1 : value.maxPicks }));
export type ChoiceInput = z.infer<typeof choiceInputSchema>;

/** POST mainWamApi.choiceAnswer(id): my answer, replacing an earlier one. */
export const choiceAnswerSchema = z.object({
  optionIds: z.array(id).min(1, "Pilih dulu.").max(CHOICE_OPTIONS_MAX).transform(ids => [...new Set(ids)]),
});
export type ChoiceAnswerInput = z.infer<typeof choiceAnswerSchema>;

/** PATCH mainWamApi.choiceManage(id): close it now. */
export const choiceManagePatchSchema = z.object({ action: z.literal("tutup") });

/* ── What the API sends ──────────────────────────────────────────────────────────────────────── */

export type ChoiceOptionView = {
  id: string;
  label: string;
  detail: string;
  /** null = tanpa batas. */
  stock: number | null;
  /** How many picked it (everyone, me included). */
  taken: number;
  /** Places left; null without a stock. */
  left: number | null;
  /** A stock that is used up by others: I cannot pick it (my own pick keeps its place). */
  full: boolean;
  mine: boolean;
};

/** One choice as a peserta sees it (GET mainWamApi.choice(id), and the list). */
export type ChoiceView = {
  /** The announcement's id: one choice per announcement. */
  id: string;
  title: string;
  body: string;
  mode: ChoiceMode;
  maxPicks: number;
  closesAt: string;
  /** Closed by the panitia or past closesAt. */
  closed: boolean;
  options: ChoiceOptionView[];
  /** When I last saved my answer; null = not answered yet. */
  answeredAt: string | null;
  /** How many of the people it reached have answered, and how many it reached. */
  answered: number;
  reached: number;
};

/** One choice as the panitia see it (GET mainWamApi.choicesManage, mainWamApi.choiceManage(id)). */
export type ChoiceResult = {
  id: string;
  title: string;
  mode: ChoiceMode;
  maxPicks: number;
  closesAt: string;
  closed: boolean;
  createdAt: string;
  /** "dikirim Dimas" */
  by: string | null;
  audience: string;
  options: (ChoiceOptionView & { mine: false; people: { id: string; name: string; department: string }[] })[];
  answered: number;
  reached: number;
  /** Who it reached and has not answered (for Ingatkan). */
  waiting: { id: string; name: string; department: string }[];
};

/* ── Pure rules (both sides) ─────────────────────────────────────────────────────────────────── */

/** Closed by the panitia, or its time has passed. */
export function choiceClosed(choice: { closesAt: string; closedAt?: string | null }, now: Date): boolean {
  return !!choice.closedAt || Date.parse(choice.closesAt) <= now.getTime();
}

/** One option's numbers for a person: places left, and whether it is full for them. */
export function optionView(option: { id: string; label: string; detail: string; stock: number | null }, takenBy: readonly string[], me: string | null): ChoiceOptionView {
  const mine = me !== null && takenBy.includes(me);
  const taken = takenBy.length;
  const left = option.stock === null ? null : Math.max(0, option.stock - taken);
  return { id: option.id, label: option.label, detail: option.detail, stock: option.stock, taken, left, full: left === 0 && !mine, mine };
}

/**
 * Why a new answer is refused before it reaches the server, or null when it can be sent. The server
 * checks the same again under the lock (and says when someone took the last place in between).
 */
export function answerProblem(choice: Pick<ChoiceView, "mode" | "maxPicks" | "closed" | "options">, optionIds: readonly string[]): string | null {
  if (choice.closed) return "Pilihan sudah ditutup.";
  if (!optionIds.length) return "Pilih dulu.";
  if (choice.mode === "satu" && optionIds.length > 1) return "Pilih satu saja.";
  if (optionIds.length > choice.maxPicks) return `Pilih paling banyak ${choice.maxPicks}.`;
  const known = new Map(choice.options.map(option => [option.id, option]));
  for (const optionId of optionIds) {
    const option = known.get(optionId);
    if (!option) return "Pilihan tidak dikenali. Muat ulang halaman.";
    if (option.full) return `${option.label} sudah penuh. Pilih yang lain.`;
  }
  return null;
}

/** The closing time must be after now and within 7 days. */
export function closesAtProblem(closesAt: string, now: Date): string | null {
  const at = Date.parse(closesAt);
  if (!Number.isFinite(at)) return "Jam tidak dikenali.";
  if (at <= now.getTime()) return "Pilih jam setelah sekarang.";
  if (at - now.getTime() > CHOICE_OPEN_MAX_MS) return "Paling lama 7 hari dari sekarang.";
  return null;
}

/** "Ayam 19 · Sapi 23 · belum memilih 15" */
export function resultLine(result: Pick<ChoiceResult, "options" | "reached" | "answered">): string {
  const parts = result.options.map(option => `${option.label} ${option.stock === null ? option.taken : `${option.taken}/${option.stock}`}${option.stock !== null && option.taken >= option.stock ? " penuh" : ""}`);
  const waiting = result.reached - result.answered;
  if (waiting > 0) parts.push(`belum memilih ${waiting}`);
  return parts.join("  ·  ");
}
