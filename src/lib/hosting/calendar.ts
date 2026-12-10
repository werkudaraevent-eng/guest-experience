import { sayDay, type Visit } from "./visit";

/*
 * Hosting's home calendar (10 Dec 2026): a month of days, Monday first, each with whether the person
 * has a visit that day and whether others do; and the visits as groups by day (Hari ini, Besok,
 * then "Sen, 15 Des"). Pure, on "YYYY-MM-DD" strings read as UTC days, so it does not move with the phone's clock.
 */

export const WEEKDAYS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"] as const;
const LONG_MONTHS = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

const two = (n: number) => String(n).padStart(2, "0");
const parts = (month: string) => { const [year = 1970, number = 1] = month.split("-").map(Number); return { year, number }; };

/** "2026-12-10" → "2026-12". */
export const monthOf = (date: string) => date.slice(0, 7);
/** "2026-12", 1 → "2027-01". */
export function shiftMonth(month: string, by: number): string {
  const { year, number } = parts(month);
  const at = new Date(Date.UTC(year, number - 1 + by, 1));
  return `${at.getUTCFullYear()}-${two(at.getUTCMonth() + 1)}`;
}
/** "2026-12" → "Desember 2026". */
export const sayMonth = (month: string) => { const { year, number } = parts(month); return `${LONG_MONTHS[number - 1] ?? ""} ${year}`; };
/** "2026-12-31", 1 → "2027-01-01". */
export function addDays(date: string, days: number): string {
  const at = new Date(`${date}T00:00:00Z`);
  at.setUTCDate(at.getUTCDate() + days);
  return at.toISOString().slice(0, 10);
}

/** The weeks of a month, Monday first: each a row of seven days ("2026-12-01"), null where the day belongs to the month before or after. */
export function monthWeeks(month: string): (string | null)[][] {
  const { year, number } = parts(month);
  const lead = (new Date(Date.UTC(year, number - 1, 1)).getUTCDay() + 6) % 7;
  const length = new Date(Date.UTC(year, number, 0)).getUTCDate();
  const cells: (string | null)[] = [...Array<null>(lead).fill(null), ...Array.from({ length }, (_, index) => `${month}-${two(index + 1)}`)];
  while (cells.length % 7) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, week) => cells.slice(week * 7, week * 7 + 7));
}

/** The heading of a day in a list: "Hari ini", "Besok", else "Sen, 15 Des". */
export const dayHeading = (date: string, today: string) => date === today ? "Hari ini" : date === addDays(today, 1) ? "Besok" : sayDay(date);

/** Visits as groups by their day, in the order given (sort them by date and time first). */
export function byDay(visits: readonly Visit[]): { date: string; visits: Visit[] }[] {
  const groups: { date: string; visits: Visit[] }[] = [];
  for (const visit of visits) {
    const last = groups.at(-1);
    if (last?.date === visit.date) last.visits.push(visit);
    else groups.push({ date: visit.date, visits: [visit] });
  }
  return groups;
}

/** Per day: how many visits are the person's own and how many are someone else's. */
export function dayMarks(visits: readonly Visit[], me: string): Map<string, { mine: number; others: number }> {
  const marks = new Map<string, { mine: number; others: number }>();
  for (const visit of visits) {
    const mark = marks.get(visit.date) ?? { mine: 0, others: 0 };
    if (visit.owner === me) mark.mine += 1; else mark.others += 1;
    marks.set(visit.date, mark);
  }
  return marks;
}

/** A day of the calendar said in words, for a screen reader: "Kam, 10 Des: 1 kunjunganmu, 2 kunjungan orang lain". */
export function dayWords(date: string, mark: { mine: number; others: number } | undefined): string {
  const said = [mark?.mine ? `${mark.mine} kunjunganmu` : "", mark?.others ? `${mark.others} kunjungan orang lain` : ""].filter(Boolean);
  return `${sayDay(date)}: ${said.length ? said.join(", ") : "tidak ada kunjungan"}`;
}
