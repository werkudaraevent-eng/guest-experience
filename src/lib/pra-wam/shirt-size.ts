import { z } from "zod";
import { SHIRT_CHART } from "@/lib/shirt-size";

/*
 * Ukuran kaos in Pra WAM (17 Des 2026): each person picks a size on Beranda, it is kept in
 * pw_shirt_sizes (migration 202612170001), and Admin WAM → Ukuran kaos counts them for the order.
 * The chart and the drawing are src/lib/shirt-size.ts.
 */

const sizes = SHIRT_CHART.map(row => row.size) as [string, ...string[]];
export const shirtSaveSchema = z.object({ size: z.enum(sizes, { message: "Pilih salah satu ukuran dari bagan." }) }).strict();
export type ShirtSave = z.infer<typeof shirtSaveSchema>;

export type ShirtPerson = { id: string; name: string; department: string; size: string | null };
export type ShirtTally = { size: string; count: number };
export type ShirtOverview = {
  /** False before migration 202612170001: nobody can choose yet and the list is empty. */
  migrated: boolean;
  people: ShirtPerson[];
  /** Every size of the chart in order, with how many chose it (zero included, so the order sheet has every row). */
  tally: ShirtTally[];
  total: number;
  chosen: number;
};

/** The overview from the people and what they chose: chosen first by size order, then by name; those who have not chosen last. */
export function buildShirtOverview(people: readonly ShirtPerson[], migrated: boolean): ShirtOverview {
  const order = new Map(SHIRT_CHART.map((row, index) => [row.size, index] as const));
  const sorted = [...people].sort((a, b) => {
    const left = a.size === null ? Infinity : order.get(a.size) ?? Infinity;
    const right = b.size === null ? Infinity : order.get(b.size) ?? Infinity;
    return left - right || a.name.localeCompare(b.name, "id");
  });
  const tally = SHIRT_CHART.map(row => ({ size: row.size, count: sorted.filter(person => person.size === row.size).length }));
  return { migrated, people: sorted, tally, total: sorted.length, chosen: tally.reduce((sum, row) => sum + row.count, 0) };
}

/*
 * When people may choose (17 Des 2026, set in Admin WAM → Ukuran kaos): a switch plus an optional
 * start and an optional end. It is open when the switch is on, the start (if any) has come and the
 * end (if any) has not. Kept as one row of pw_settings, so it needs no migration of its own.
 */
export const SHIRT_WINDOW_KEY = "kaos_jendela";

export type ShirtWindow = { enabled: boolean; opensAt: string | null; closesAt: string | null };
export const CLOSED_SHIRT_WINDOW: ShirtWindow = { enabled: false, opensAt: null, closesAt: null };

const moment = z.string().refine(value => !Number.isNaN(Date.parse(value)), "Tanggal dan jam tidak dikenali.").nullable();
export const shirtWindowSchema = z.object({ enabled: z.boolean(), opensAt: moment, closesAt: moment }).strict()
  .refine(value => !value.opensAt || !value.closesAt || Date.parse(value.closesAt) > Date.parse(value.opensAt), { message: "Waktu tutup harus setelah waktu buka.", path: ["closesAt"] });

/** A stored value read back; anything that does not fit means closed. */
export function asShirtWindow(value: unknown): ShirtWindow {
  const parsed = shirtWindowSchema.safeParse(value);
  return parsed.success ? { enabled: parsed.data.enabled, opensAt: parsed.data.opensAt, closesAt: parsed.data.closesAt } : CLOSED_SHIRT_WINDOW;
}

/**
 * "mati": the switch is off. "belum": on, but the start has not come. "buka": people may choose.
 * "tutup": the end has passed.
 */
export type ShirtState = "mati" | "belum" | "buka" | "tutup";
export function shirtState(window: ShirtWindow, now: Date): ShirtState {
  if (!window.enabled) return "mati";
  if (window.opensAt && now.getTime() < Date.parse(window.opensAt)) return "belum";
  if (window.closesAt && now.getTime() >= Date.parse(window.closesAt)) return "tutup";
  return "buka";
}
export const shirtOpen = (window: ShirtWindow, now: Date) => shirtState(window, now) === "buka";

const when = (iso: string) => new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }).format(new Date(iso)).replace(".", ":") + " WIB";
/** One line for the admin: what the window is doing now and what comes next. */
export function shirtStateLine(window: ShirtWindow, now: Date): string {
  switch (shirtState(window, now)) {
    case "mati": return "Dimatikan. Peserta belum bisa memilih.";
    case "belum": return `Dibuka ${when(window.opensAt!)}.`;
    case "buka": return window.closesAt ? `Sedang buka, tutup ${when(window.closesAt)}.` : "Sedang buka, tanpa batas waktu.";
    case "tutup": return `Sudah ditutup ${when(window.closesAt!)}.`;
  }
}

/** What a participant is told while the window is not open, with their size when they have one. */
export function shirtClosedNote(state: ShirtState, size: string | null): string {
  const base = state === "tutup" ? "Pemilihan ukuran kaos sudah ditutup." : "Pemilihan ukuran kaos sedang tidak dibuka.";
  return size ? `${base} Ukuranmu ${size}.` : `${base}${state === "tutup" ? " Kalau kamu belum memilih, hubungi panitia." : ""}`;
}
