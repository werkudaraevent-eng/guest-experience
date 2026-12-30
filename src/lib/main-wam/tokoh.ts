import type { CardSummary } from "@/lib/pra-wam/card-face";

/*
 * Tokoh teman (owner, 30 Dec 2026: "buatkan menu list nya seperti di prawam mereka bisa liat tokoh teman nya semua",
 * "di ikuti dengan mbti dan peran nya di team"): Pra WAM's card gallery inside WAM 2026. Pure.
 */

export type TokohEntry = {
  id: string; name: string; department: string; photo: string | null; me: boolean;
  mbti: string | null;
  /** Peran di tim (peran-tim.ts), as Kelompokku shows it; null without one, or before the kelompok are published. */
  role: string | null;
  card: CardSummary;
};

/** The types in the list ("Garda Depan") with how many have each, the most common first. */
export function tokohKinds(entries: readonly TokohEntry[]): { kind: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const { card } of entries) if (card.kind) counts.set(card.kind, (counts.get(card.kind) ?? 0) + 1);
  return [...counts].map(([kind, count]) => ({ kind, count })).sort((a, b) => b.count - a.count || a.kind.localeCompare(b.kind, "id"));
}

/** Every word somewhere in what the tile or the profile's head says. */
export function searchTokoh(entries: readonly TokohEntry[], query: string, kind: string | null): TokohEntry[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return entries.filter(entry => {
    if (kind && entry.card.kind !== kind) return false;
    const text = [entry.name, entry.department, entry.mbti, entry.role, entry.card.name, entry.card.kind, entry.card.tier].join(" ").toLowerCase();
    return words.every(word => text.includes(word));
  });
}
