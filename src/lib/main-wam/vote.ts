import { z } from "zod";

/*
 * Vote umum (FigCraft 21b): shapes and pure rules, shared by the screens and the server
 * (src/lib/server/main-wam/vote.ts). A ballot gives every option a score of 1 to 5; one ballot per
 * person per session (a later one replaces it while the session is open). The viewer's own kelompok
 * is never on their ballot. Results show only how many voted and the three winners, never a score.
 */

export const VOTE_STATUSES = ["menunggu", "dibuka", "selesai"] as const;
export type VoteStatus = (typeof VOTE_STATUSES)[number];

export type VoteOptionView = { id: string; label: string };

/** The session a participant sees: the open one, else the next one. */
export type VoteView = {
  id: string;
  title: string;
  description: string;
  status: VoteStatus;
  durationMin: number;
  closesAt: string | null;
  /** The options on my ballot (my own kelompok left out). */
  options: VoteOptionView[];
  /** My own kelompok was left out of the ballot. */
  ownLeftOut: boolean;
  /** My scores, by option id; null before I voted. */
  mine: Record<string, number> | null;
};
export type VoteForMe = { vote: VoteView | null; migrated: boolean; demo: boolean };

/** A session as the panitia sees it: counts, never scores; the winners once it is closed. */
export type VoteBoardSession = {
  id: string;
  title: string;
  status: VoteStatus;
  durationMin: number;
  closesAt: string | null;
  voters: number;
  /** Option labels, Juara 1, 2, 3 (empty until the session is closed). */
  winners: string[];
  /** The panitia showed the winners on the big screen and in Lihat live. */
  shown: boolean;
};
export type VoteBoard = { sessions: VoteBoardSession[]; totalVoters: number; migrated: boolean; demo: boolean };

export const ballotSchema = z.object({
  sessionId: z.uuid("Sesi vote tidak dikenali."),
  scores: z.array(z.object({
    optionId: z.uuid("Pilihan tidak dikenali."),
    score: z.int("Nilai harus angka 1 sampai 5.").min(1, "Nilai harus angka 1 sampai 5.").max(5, "Nilai harus angka 1 sampai 5."),
  })).min(1, "Beri nilai untuk setiap pilihan.").max(30, "Terlalu banyak pilihan."),
});
export type BallotInput = z.infer<typeof ballotSchema>;

export const voteControlSchema = z.object({
  id: z.uuid("Sesi vote tidak dikenali."),
  action: z.enum(["buka", "tutup", "tampilkan", "sembunyikan"], "Aksi tidak dikenali."),
});
export type VoteControlInput = z.infer<typeof voteControlSchema>;

type SessionLike = { status: VoteStatus; closesAt: string | null };

/** The status that counts now: an open session past its closing time is closed. */
export function effectiveStatus(session: SessionLike, now: Date): VoteStatus {
  if (session.status === "dibuka" && session.closesAt && Date.parse(session.closesAt) < now.getTime()) return "selesai";
  return session.status;
}

/** The session a participant sees: the open one, else the first waiting one, else none. */
export function pickSession<T extends SessionLike>(sessions: readonly T[], now: Date): T | null {
  return sessions.find(session => effectiveStatus(session, now) === "dibuka")
    ?? sessions.find(session => effectiveStatus(session, now) === "menunggu")
    ?? null;
}

const bare = (value: string) => value.trim().toLowerCase().replace(/\s+/g, " ").replace(/^(tim|kelompok)\s+/, "");

/** Is this option the viewer's own kelompok? Options are labelled with kelompok names ("OPUS", "Tim OPUS", "Kelompok 1"). */
export function isOwnOption(label: string, group: { number: number; name: string } | null | undefined): boolean {
  if (!group) return false;
  const name = bare(label);
  return (!!group.name && name === bare(group.name)) || name === String(group.number);
}

/** Why this ballot cannot be saved now, or null. `options` are the ones on the viewer's ballot. */
export function ballotProblem(session: SessionLike, options: readonly VoteOptionView[], ownIds: readonly string[], input: BallotInput["scores"], now: Date): string | null {
  const status = effectiveStatus(session, now);
  if (status === "menunggu") return "Vote ini belum dibuka.";
  if (status === "selesai") return "Vote ini sudah ditutup.";
  if (input.some(item => ownIds.includes(item.optionId))) return "Kelompokmu sendiri tidak bisa dinilai.";
  const known = new Set(options.map(option => option.id));
  if (input.some(item => !known.has(item.optionId))) return "Pilihan tidak dikenali. Muat ulang halaman.";
  const given = new Set(input.map(item => item.optionId));
  if (given.size !== input.length) return "Setiap pilihan hanya dinilai sekali.";
  if (given.size !== known.size) return "Beri nilai untuk setiap pilihan.";
  return null;
}

/** The three winners by average score (ties: more scores, then the option's order); only options someone scored. */
export function topThree(options: readonly (VoteOptionView & { sort: number })[], ballots: readonly { optionId: string; score: number }[]): string[] {
  const sum = new Map<string, { total: number; count: number }>();
  for (const ballot of ballots) {
    const entry = sum.get(ballot.optionId) ?? { total: 0, count: 0 };
    entry.total += ballot.score;
    entry.count += 1;
    sum.set(ballot.optionId, entry);
  }
  return options
    .filter(option => (sum.get(option.id)?.count ?? 0) > 0)
    .map(option => {
      const entry = sum.get(option.id)!;
      return { option, average: entry.total / entry.count, count: entry.count };
    })
    .sort((a, b) => b.average - a.average || b.count - a.count || a.option.sort - b.option.sort)
    .slice(0, 3)
    .map(item => item.option.label);
}
