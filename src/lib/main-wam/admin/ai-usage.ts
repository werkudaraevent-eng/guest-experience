import { costOf, type AiTokens } from "@/lib/ai/prices";
import { aiTaskLabel } from "@/lib/ai/tasks";

/*
 * "Pemakaian AI" in Admin WAM 2026, Verifikasi AI (owner, 30 and 31 Dec 2026): calls, unanswered calls and the estimated
 * cost, per task and per day. Counts only: no question, answer, photo, caption or name is ever stored. Pure.
 */

export const AI_USAGE_DAYS = 30;

export type AiUsageCount = { calls: number; failed: number; cost: number; unpriced: boolean };
export type AiUsageTask = AiUsageCount & { task: string; label: string };
export type AiUsageDay = AiUsageCount & { day: string };
export type AiUsage = AiUsageCount & {
  migrated: boolean;
  /** Different people who asked Moxy over the whole period; the other tasks keep no asker. */
  people: number;
  /** Models without a known price: what they used is not in the cost. */
  models: string[];
  /** The most expensive first. */
  tasks: AiUsageTask[];
  days: AiUsageDay[];
};

export const NO_AI_USAGE: AiUsage = { migrated: true, people: 0, calls: 0, failed: 0, cost: 0, unpriced: false, models: [], tasks: [], days: [] };

const number = (value: unknown) => { const read = Number(value); return Number.isFinite(read) ? read : 0; };
const list = (value: unknown) => (Array.isArray(value) ? value : []) as Record<string, unknown>[];
const used = (item: AiTokens) => item.input + item.cacheRead + item.cacheWrite + item.output > 0;

/** The database's summary as the card shows it, with the cost worked out per model. */
export function aiUsageOf(data: unknown): AiUsage {
  const row = (data ?? {}) as { people?: unknown; tasks?: unknown; days?: unknown };
  const unpriced = new Set<string>();
  const countOf = (item: Record<string, unknown>): AiUsageCount => {
    let cost = 0, missing = false;
    for (const part of list(item.models)) {
      const model = String(part.model ?? "");
      const tokens: AiTokens = { input: number(part.input), cacheRead: number(part.cacheRead), cacheWrite: number(part.cacheWrite), output: number(part.output) };
      if (!used(tokens)) continue;
      const spent = costOf(model, tokens);
      if (spent === null) { unpriced.add(model); missing = true; } else cost += spent;
    }
    return { calls: number(item.calls), failed: number(item.failed), cost, unpriced: missing };
  };
  const tasks = list(row.tasks).map((item): AiUsageTask => { const task = String(item.task ?? ""); return { task, label: aiTaskLabel(task), ...countOf(item) }; })
    .sort((a, b) => b.cost - a.cost || b.calls - a.calls || a.label.localeCompare(b.label, "id"));
  const days = list(row.days).map((item): AiUsageDay => ({ day: String(item.day ?? ""), ...countOf(item) }));
  const sum = (key: "calls" | "failed" | "cost") => days.reduce((total, item) => total + item[key], 0);
  return { migrated: true, people: number(row.people), calls: sum("calls"), failed: sum("failed"), cost: sum("cost"), unpriced: unpriced.size > 0, models: [...unpriced].sort(), tasks, days };
}

const dollars = new Intl.NumberFormat("id-ID", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** "US$1,25"; a cost below one cent is said as such; "belum diketahui" when nothing used has a known price. */
export function costText(cost: number, unpriced: boolean): string {
  if (cost === 0) return unpriced ? "Belum diketahui" : "US$0,00";
  return cost < 0.01 ? "< US$0,01" : `US$${dollars.format(cost)}`;
}

/** "Rab, 30 Des" from the database's date (already WIB). */
export const usageDayText = (day: string) =>
  new Intl.DateTimeFormat("id-ID", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${day}T00:00:00Z`));
