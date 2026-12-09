/*
 * Hosting (8 Dec 2026): what Journey Admin shows about visits, in one place so the pages stay thin:
 * a visit's status word and colour, searching and filtering the list, and the history of a person
 * or company (every visit they were a guest of). The words and tones are fixed, as the Admin
 * standard asks (docs/standar-admin.md).
 */
import { guestKey, type KnownGuest } from "./directory";
import { guestCounts, isDone, type Visit } from "./visit";

export type AdminTone = "ok" | "warn" | "bad" | "blue" | "neutral";
export type AdminStatus = { word: string; tone: AdminTone };

/** Days from `today` to `date` (negative when it is past). Dates are "2026-12-08"; noon UTC keeps summer time out of it. */
export function daysFrom(today: string, date: string): number {
  return Math.round((Date.parse(`${date}T12:00:00Z`) - Date.parse(`${today}T12:00:00Z`)) / 86_400_000);
}

/** The date `count` days after `date`, as "2026-12-08". */
export function addDays(date: string, count: number): string {
  return new Date(Date.parse(`${date}T12:00:00Z`) + count * 86_400_000).toISOString().slice(0, 10);
}

const MONTH_NAME = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

/** "2026-12" → "Desember 2026". */
export function monthLabel(month: string): string {
  const [year, number] = month.split("-").map(Number);
  return `${MONTH_NAME[(number || 1) - 1]} ${year}`;
}

/** The month `count` months after `month` ("2026-12"), across a year end. */
export function addMonths(month: string, count: number): string {
  const [year, number] = month.split("-").map(Number);
  const at = year * 12 + (number - 1) + count;
  return `${Math.floor(at / 12)}-${String((at % 12) + 1).padStart(2, "0")}`;
}

/** The weeks a calendar draws for a month ("2026-12"): Monday first, whole weeks, so it starts and ends outside the month where it must. */
export function monthGrid(month: string): string[][] {
  const first = `${month}-01`;
  const lead = (new Date(`${first}T12:00:00Z`).getUTCDay() + 6) % 7;
  const days = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).getUTCDate();
  const weeks = Math.ceil((lead + days) / 7);
  return Array.from({ length: weeks }, (_, week) => Array.from({ length: 7 }, (_, day) => addDays(first, week * 7 + day - lead)));
}

/** How far off a visit is, in the words people say: "Hari ini", "Besok", "H-3". */
export function countdown(today: string, date: string): string {
  const days = daysFrom(today, date);
  return days === 0 ? "Hari ini" : days === 1 ? "Besok" : days > 1 ? `H-${days}` : "Lewat";
}

/**
 * One word for where a visit stands. A finished visit says how many guests came; one without
 * guests is not ready; a visit within a week whose GA has not been told is the one to chase.
 */
export function adminStatus(visit: Visit, today: string): AdminStatus {
  const { total, present } = guestCounts(visit);
  if (isDone(visit, today)) return { word: total === 0 ? "Selesai, tanpa tamu" : `Selesai, ${present} dari ${total} hadir`, tone: "neutral" };
  if (total === 0) return { word: "Belum ada tamu", tone: "warn" };
  if (!visit.gaSent && daysFrom(today, visit.date) <= 7) return { word: "GA belum diberi tahu", tone: "warn" };
  if (visit.date === today) return { word: "Hari ini", tone: "blue" };
  return { word: "Siap", tone: "ok" };
}

export type VisitFilter = "semua" | "akan" | "perhatian" | "selesai";
export const VISIT_FILTER_WORD: Record<VisitFilter, string> = { semua: "Semua", akan: "Akan datang", perhatian: "Perlu perhatian", selesai: "Selesai" };

/** True when someone should do something about this visit (no guests, or GA not told while it is close). */
export const needsAttention = (visit: Visit, today: string) => !isDone(visit, today) && adminStatus(visit, today).tone === "warn";

const text = (visit: Visit) => [visit.title, visit.owner, visit.pic, visit.company, visit.place, ...visit.guests.flatMap(guest => [guest.name, guest.position ?? "", guest.contact ?? ""])].join(" ").toLowerCase();

/** The list the table shows: filtered, searched (title, who hosts, company, guests), upcoming soonest first and finished latest first. */
export function filterVisits(visits: Visit[], today: string, filter: VisitFilter, query: string): Visit[] {
  const needle = query.trim().toLowerCase();
  const byDate = (a: Visit, b: Visit) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`);
  const shown = visits.filter(visit => {
    if (needle && !text(visit).includes(needle)) return false;
    if (filter === "akan") return !isDone(visit, today);
    if (filter === "selesai") return isDone(visit, today);
    if (filter === "perhatian") return needsAttention(visit, today);
    return true;
  });
  const upcoming = shown.filter(visit => !isDone(visit, today)).sort(byDate);
  const finished = shown.filter(visit => isDone(visit, today)).sort((a, b) => byDate(b, a));
  return [...upcoming, ...finished];
}

export function visitFilterCounts(visits: Visit[], today: string): Record<VisitFilter, number> {
  return {
    semua: visits.length,
    akan: visits.filter(visit => !isDone(visit, today)).length,
    perhatian: visits.filter(visit => needsAttention(visit, today)).length,
    selesai: visits.filter(visit => isDone(visit, today)).length,
  };
}

/** Every visit this person or company is a guest of, newest first. */
export function visitsOfGuest(visits: Visit[], known: KnownGuest): Visit[] {
  return visits.filter(visit => visit.guests.some(guest => guestKey(visit.mode, guest.phone, guest.name) === known.key))
    .sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`));
}

/** Other known people from the same company as this guest (a company itself has none). */
export function sameCompany(known: KnownGuest[], guest: KnownGuest): KnownGuest[] {
  if (guest.mode === "perusahaan" || !guest.company) return [];
  const company = guest.company.trim().toLowerCase();
  return known.filter(other => other.key !== guest.key && other.mode === "orang" && other.company.trim().toLowerCase() === company);
}

/** Search by name, company or position; the people first and the companies after, each by the latest visit. */
export function filterKnown(known: KnownGuest[], query: string, mode: "semua" | "orang" | "perusahaan"): KnownGuest[] {
  const needle = query.trim().toLowerCase();
  return known.filter(guest => (mode === "semua" || guest.mode === mode)
    && (!needle || [guest.name, guest.company, guest.position, guest.contact].join(" ").toLowerCase().includes(needle)));
}
