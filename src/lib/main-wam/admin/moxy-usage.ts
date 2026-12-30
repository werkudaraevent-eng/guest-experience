import { costOf, type AiTokens } from "@/lib/ai/prices";

/*
 * "Pemakaian Moxy" in Admin WAM 2026, Verifikasi AI (owner, 30 Dec 2026): questions, people, unanswered questions and the
 * estimated cost per day. Counts only: no question, no answer, no name is ever stored (migration 202612300020). Pure.
 */

export const MOXY_USAGE_DAYS = 30;

type ModelTokens = AiTokens & { model: string };
export type MoxyDay = { day: string; questions: number; people: number; failed: number; cost: number; unpriced: boolean };
export type MoxyUsage = {
  migrated: boolean;
  /** Different people over the whole period (someone who asks on two days counts once). */
  people: number;
  questions: number;
  failed: number;
  cost: number;
  /** Models without a known price: what they used is not in the cost. */
  unpriced: string[];
  days: MoxyDay[];
};

export const NO_MOXY_USAGE: MoxyUsage = { migrated: true, people: 0, questions: 0, failed: 0, cost: 0, unpriced: [], days: [] };

const number = (value: unknown) => { const read = Number(value); return Number.isFinite(read) ? read : 0; };
const list = (value: unknown) => (Array.isArray(value) ? value : []) as Record<string, unknown>[];
const used = (item: AiTokens) => item.input + item.cacheRead + item.cacheWrite + item.output > 0;

/** The database's summary as the card shows it, with the cost worked out per model. */
export function moxyUsageOf(data: unknown): MoxyUsage {
  const row = (data ?? {}) as { people?: unknown; days?: unknown };
  const unpriced = new Set<string>();
  const days = list(row.days).map((item): MoxyDay => {
    let cost = 0, missing = false;
    for (const part of list(item.models)) {
      const tokens: ModelTokens = { model: String(part.model ?? ""), input: number(part.input), cacheRead: number(part.cacheRead), cacheWrite: number(part.cacheWrite), output: number(part.output) };
      if (!used(tokens)) continue;
      const spent = costOf(tokens.model, tokens);
      if (spent === null) { unpriced.add(tokens.model); missing = true; } else cost += spent;
    }
    return { day: String(item.day ?? ""), questions: number(item.questions), people: number(item.people), failed: number(item.failed), cost, unpriced: missing };
  });
  const sum = (key: "questions" | "failed" | "cost") => days.reduce((total, item) => total + item[key], 0);
  return { migrated: true, people: number(row.people), questions: sum("questions"), failed: sum("failed"), cost: sum("cost"), unpriced: [...unpriced].sort(), days };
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
