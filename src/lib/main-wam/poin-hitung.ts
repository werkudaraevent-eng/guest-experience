import { groupShares } from "./misi/missions";

/*
 * The one count of personal points from the ledger (mw_point_entries): Misi, Saya, the Peringkat, Rincian poin and
 * Admin's Pemantau all use it, so they show the same number. Pure.
 */

export type LedgerEntry = { employeeId: string; points: number; kind: string; missionId: string | null };

/** One person's points: all personal points, missions done, the points of those Misi mandiri, and what each kind of entry gave. */
export type PersonPoints = { points: number; missions: number; misiPoints: number; groupShare: number; kinds: Partial<Record<string, number>> };

/**
 * Personal points per person: the ledger's sum without the Misi kelompok rows, plus the person's even share of their
 * kelompok's Misi kelompok points (groupShares). The groupmate who sent the proof gets the same share as everyone else.
 */
export function countPoints(entries: readonly LedgerEntry[], sharedMissions: ReadonlySet<string>, members: readonly { employeeId: string; groupId: string }[]): Map<string, PersonPoints> {
  const out = new Map<string, PersonPoints>();
  const of = (id: string) => {
    const sum = out.get(id) ?? { points: 0, missions: 0, misiPoints: 0, groupShare: 0, kinds: {} };
    out.set(id, sum);
    return sum;
  };
  const shared: LedgerEntry[] = [];
  for (const entry of entries) {
    if (entry.missionId && sharedMissions.has(entry.missionId)) { shared.push(entry); continue; }
    const sum = of(entry.employeeId);
    sum.points += entry.points;
    sum.kinds[entry.kind] = (sum.kinds[entry.kind] ?? 0) + entry.points;
    if (entry.kind === "misi") { sum.missions += 1; sum.misiPoints += entry.points; }
  }
  for (const [id, share] of groupShares(shared, sharedMissions, members)) {
    const sum = of(id);
    sum.points += share;
    sum.groupShare += share;
  }
  return out;
}
