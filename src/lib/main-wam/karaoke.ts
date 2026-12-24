import { z } from "zod";
import { SAMPLE_GROUPS_V2, SAMPLE_KARAOKE_BATTLES, type KaraokeScreenMode } from "./sample-v2";

/*
 * Karaoke Battle as the screens see it (final design 9aj, KARAOKE-BATTLE-FINAL.md), from the tables of
 * migration 202612190003: mw_karaoke_battles (pairs, time, status), mw_karaoke_state (the one live row:
 * screen mode, active battle, which team is being scored, BOD weight) and mw_karaoke_votes (one row per
 * person per performance, three scores 0 to 100, is_bod for the jury). The server reads and writes them
 * (src/lib/server/main-wam/karaoke.ts); this file is what both sides share: the shapes, the bodies the
 * APIs take, the panitia's steps (the server applies them to what is saved; Mode demo's sample applies
 * them on the phone, nothing is saved), the vote rules and the points for the Klasemen.
 * Scores are never shown, on a phone or the big screen: only how many votes came in.
 */

export type KaraokeStatus = "menunggu" | "berlangsung" | "selesai";
export type KaraokeTeamSide = "a" | "b";
export const KARAOKE_SCREEN_MODES = ["tim", "jadwal", "vs", "vote", "selesai", "jeda"] as const satisfies readonly KaraokeScreenMode[];
export type { KaraokeScreenMode };

export type KaraokeBattle = {
  id: string;
  /** 1, 2, 3 in schedule order. */
  order: number;
  time: string;
  status: KaraokeStatus;
  groupAId: string | null;
  groupBId: string | null;
  groupA: string;
  groupB: string;
};
export type KaraokeLive = { screenMode: KaraokeScreenMode; activeBattleId: string | null; votingTeam: KaraokeTeamSide | null };
export type KaraokeCounts = { audience: number; audienceTotal: number; bod: number; bodTotal: number };
export type KaraokeScores = { vocal: number; stage: number; teamwork: number };
export type KaraokeGroup = { id: string; name: string };

export type KaraokeView = {
  /** Mode demo's sample: steps and votes stay on the phone. */
  demo: boolean;
  /** false before migration 202612190003. */
  migrated: boolean;
  battles: KaraokeBattle[];
  live: KaraokeLive;
  /** For the performance now (or just) scored: votes in and who may vote. */
  counts: KaraokeCounts;
  groups: KaraokeGroup[];
  bodWeight: number;
  /** The participant's side only. */
  me?: { groupId: string | null; groupName: string; isBod: boolean; mine: KaraokeScores | null };
};

export const UNSET_GROUP = "Belum diatur";
export const EMPTY_COUNTS: KaraokeCounts = { audience: 0, audienceTotal: 0, bod: 0, bodTotal: 0 };

const score = z.number().int().min(0).max(100);
/** POST /karaoke: my three scores for the kelompok on stage (replacing mine while the vote is open). */
export const karaokeVoteSchema = z.object({
  battleId: z.string().min(1).max(64),
  team: z.enum(["a", "b"]),
  vocal: score,
  stage: score,
  teamwork: score,
}).strict();
export type KaraokeVoteInput = z.infer<typeof karaokeVoteSchema>;

const uuid = z.uuid();
const time = z.string().trim().regex(/^([01]\d|2[0-3])[.:][0-5]\d$/, "Tulis jam seperti 19.30.");
/** POST /kelola/karaoke: one step of the panitia. */
export const karaokeControlSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("vote_open"), team: z.enum(["a", "b"]) }).strict(),
  z.object({ action: z.literal("finish") }).strict(),
  z.object({ action: z.literal("next") }).strict(),
  z.object({ action: z.literal("pause") }).strict(),
  z.object({ action: z.literal("screen"), mode: z.enum(KARAOKE_SCREEN_MODES) }).strict(),
  z.object({ action: z.literal("shuffle") }).strict(),
  z.object({ action: z.literal("battle_save"), id: z.string().min(1).max(64).optional(), groupAId: uuid, groupBId: uuid, time }).strict(),
  z.object({ action: z.literal("battle_delete"), id: z.string().min(1).max(64) }).strict(),
]);
export type KaraokeControlInput = z.infer<typeof karaokeControlSchema>;

/** A step the state does not allow; the message is what the panitia reads. */
export class KaraokeRefusal extends Error {
  constructor(message: string) { super(message); this.name = "KaraokeRefusal"; }
}

/** The battle on the control card: the one set live, else the first not finished, else the last. */
export function activeBattle(battles: readonly KaraokeBattle[], live: KaraokeLive): KaraokeBattle | null {
  return battles.find(b => b.id === live.activeBattleId) ?? battles.find(b => b.status !== "selesai") ?? battles[battles.length - 1] ?? null;
}

export type KaraokeStep = "idle" | "voteA" | "voteB" | "done";
/** Where the one big button stands. A vote closed without going on ("Tutup vote tanpa lanjut") is idle again. */
export function stepOf(battle: KaraokeBattle | null, live: KaraokeLive): KaraokeStep {
  if (!battle) return "idle";
  if (battle.id === live.activeBattleId && live.votingTeam) return live.votingTeam === "a" ? "voteA" : "voteB";
  return battle.status === "selesai" ? "done" : "idle";
}

/** Which team's votes the counts are about: the one being scored, or B once the battle is over. */
export function countedTeam(battle: KaraokeBattle | null, live: KaraokeLive): KaraokeTeamSide | null {
  if (!battle) return null;
  if (battle.id === live.activeBattleId && live.votingTeam) return live.votingTeam;
  return battle.status === "selesai" ? "b" : null;
}

export const performerId = (battle: KaraokeBattle, team: KaraokeTeamSide) => (team === "a" ? battle.groupAId : battle.groupBId);
export const performerName = (battle: KaraokeBattle, team: KaraokeTeamSide) => (team === "a" ? battle.groupA : battle.groupB);

type State = { battles: KaraokeBattle[]; live: KaraokeLive };
type StepContext = { groups: readonly KaraokeGroup[]; random?: () => number; newId?: () => string };
const SHUFFLE_TIMES = ["19.30", "19.50", "20.10", "20.30", "20.50", "21.10"];
const renumber = (battles: KaraokeBattle[]) => battles.map((b, i) => ({ ...b, order: i + 1 }));
const nameOf = (groups: readonly KaraokeGroup[], id: string | null) => groups.find(g => g.id === id)?.name ?? UNSET_GROUP;

/** One step of the panitia on the live state; throws KaraokeRefusal when the state does not allow it. */
export function applyKaraokeStep(state: State, input: KaraokeControlInput, context: StepContext): State {
  const { battles, live } = state;
  const voting = live.votingTeam !== null;
  const active = activeBattle(battles, live);
  switch (input.action) {
    case "vote_open": {
      if (!active) throw new KaraokeRefusal("Belum ada battle di jadwal.");
      if (active.status === "selesai") throw new KaraokeRefusal("Battle ini sudah selesai. Siapkan battle berikutnya.");
      if (!performerId(active, input.team)) throw new KaraokeRefusal("Atur kedua kelompok battle ini dulu.");
      return {
        battles: battles.map(b => (b.id === active.id ? { ...b, status: "berlangsung" } : b)),
        live: { screenMode: "vote", activeBattleId: active.id, votingTeam: input.team },
      };
    }
    case "finish": {
      if (!active || active.status !== "berlangsung") throw new KaraokeRefusal("Belum ada battle yang berlangsung.");
      return {
        battles: battles.map(b => (b.id === active.id ? { ...b, status: "selesai" } : b)),
        live: { screenMode: "selesai", activeBattleId: active.id, votingTeam: null },
      };
    }
    case "next": {
      if (voting) throw new KaraokeRefusal("Tutup vote dulu sebelum pindah battle.");
      const from = active ? battles.findIndex(b => b.id === active.id) : -1;
      const next = battles.slice(from + 1).find(b => b.status === "menunggu") ?? battles.find(b => b.status === "menunggu" && b.id !== active?.id);
      if (!next) throw new KaraokeRefusal("Semua battle sudah selesai.");
      return { battles, live: { screenMode: "vs", activeBattleId: next.id, votingTeam: null } };
    }
    case "pause":
      return { battles, live: { ...live, screenMode: "jeda", votingTeam: null } };
    case "screen":
      if (input.mode === "vote" && !voting) throw new KaraokeRefusal("Layar Vote hanya saat vote dibuka.");
      return { battles, live: { ...live, screenMode: input.mode } };
    case "shuffle": {
      if (battles.some(b => b.status !== "menunggu")) throw new KaraokeRefusal("Pasangan terkunci setelah battle 1 mulai.");
      if (context.groups.length < 2) throw new KaraokeRefusal("Butuh paling sedikit dua kelompok.");
      const random = context.random ?? Math.random;
      const pool = [...context.groups];
      for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
      const pairs = Math.floor(pool.length / 2);
      const shuffled: KaraokeBattle[] = [];
      for (let i = 0; i < Math.max(pairs, battles.length); i++) {
        const old = battles[i];
        if (i >= pairs) { shuffled.push(old); continue; }
        const [a, b] = [pool[i * 2], pool[i * 2 + 1]];
        shuffled.push({
          ...(old ?? { id: context.newId?.() ?? "", order: 0, time: SHUFFLE_TIMES[i] ?? SHUFFLE_TIMES[SHUFFLE_TIMES.length - 1], status: "menunggu" as const }),
          groupAId: a.id, groupBId: b.id, groupA: a.name, groupB: b.name,
        });
      }
      return { battles: renumber(shuffled), live: { screenMode: "tim", activeBattleId: shuffled[0]?.id ?? null, votingTeam: null } };
    }
    case "battle_save": {
      if (input.groupAId === input.groupBId) throw new KaraokeRefusal("Kelompok A dan Kelompok B tidak boleh sama.");
      if (!context.groups.some(g => g.id === input.groupAId) || !context.groups.some(g => g.id === input.groupBId)) throw new KaraokeRefusal("Kelompok tidak ditemukan.");
      const values = { groupAId: input.groupAId, groupBId: input.groupBId, groupA: nameOf(context.groups, input.groupAId), groupB: nameOf(context.groups, input.groupBId), time: input.time.replace(":", ".") };
      if (!input.id) return { battles: renumber([...battles, { id: context.newId?.() ?? "", order: 0, status: "menunggu", ...values }]), live };
      const old = battles.find(b => b.id === input.id);
      if (!old) throw new KaraokeRefusal("Battle tidak ditemukan.");
      if (old.status !== "menunggu") throw new KaraokeRefusal("Battle yang sudah jalan tidak bisa diubah.");
      return { battles: battles.map(b => (b.id === old.id ? { ...b, ...values } : b)), live };
    }
    case "battle_delete": {
      const old = battles.find(b => b.id === input.id);
      if (!old) throw new KaraokeRefusal("Battle tidak ditemukan.");
      if (old.status !== "menunggu") throw new KaraokeRefusal("Battle yang sudah jalan tidak bisa dihapus.");
      return { battles: renumber(battles.filter(b => b.id !== old.id)), live: live.activeBattleId === old.id ? { ...live, activeBattleId: null } : live };
    }
  }
}

/**
 * Why this person may not score this performance now (null: they may). The kelompok on stage never
 * scores itself; outside a kelompok only BOD score (as the jury). One row per person per performance:
 * sending again replaces it while the vote is open (the design's "Ubah nilai").
 */
export function karaokeVoteRefusal(input: { battle: KaraokeBattle | null; live: KaraokeLive; team: KaraokeTeamSide; voter: { groupId: string | null; isBod: boolean } }): string | null {
  const { battle, live, team, voter } = input;
  if (!battle || live.activeBattleId !== battle.id || live.votingTeam !== team || battle.status !== "berlangsung") return "Vote untuk penampilan ini belum dibuka atau sudah ditutup.";
  const performer = performerId(battle, team);
  if (!performer) return "Vote untuk penampilan ini belum dibuka atau sudah ditutup.";
  if (voter.groupId && voter.groupId === performer) return "Kelompokmu tidak menilai dirinya sendiri.";
  if (!voter.groupId && !voter.isBod) return "Penilaian hanya untuk peserta kelompok dan BOD.";
  return null;
}

export type KaraokeVoteRow = { battle_id: string; team_group_id: string; is_bod: boolean | null; vocal: number | null; stage: number | null; teamwork: number | null };
export type KaraokePointSettings = { includeStandings: boolean; bodWeight: number };
/** Points per 0 to 100 combined score: 92.3 gives 923 (the scale of the Klasemen's sample, "Karaoke 923"). */
export const KARAOKE_POINTS_PER_SCORE = 10;

/**
 * The Karaoke points of each kelompok for the Klasemen. One performance (a battle and the kelompok on
 * stage): each vote is the average of its three scores; the audience's average and the BOD's average
 * are mixed by the BOD weight (Admin game, 60% by default); with only one of the two, that one counts.
 * Points = combined x 10, rounded. A kelompok on stage more than once gets the average of its
 * performances. With "Ikut klasemen" off, no points at all.
 */
export function karaokePoints(votes: readonly KaraokeVoteRow[], settings: KaraokePointSettings): Map<string, number> {
  const result = new Map<string, number>();
  if (!settings.includeStandings) return result;
  const weight = Math.min(100, Math.max(0, settings.bodWeight)) / 100;
  const perf = new Map<string, { group: string; audience: number[]; bod: number[] }>();
  for (const vote of votes) {
    const key = `${vote.battle_id}|${vote.team_group_id}`;
    const entry = perf.get(key) ?? { group: vote.team_group_id, audience: [], bod: [] };
    const avg = ((vote.vocal ?? 0) + (vote.stage ?? 0) + (vote.teamwork ?? 0)) / 3;
    (vote.is_bod ? entry.bod : entry.audience).push(avg);
    perf.set(key, entry);
  }
  const mean = (list: number[]) => list.reduce((sum, value) => sum + value, 0) / list.length;
  const byGroup = new Map<string, number[]>();
  for (const { group, audience, bod } of perf.values()) {
    const combined = audience.length && bod.length ? mean(audience) * (1 - weight) + mean(bod) * weight : audience.length ? mean(audience) : mean(bod);
    byGroup.set(group, [...(byGroup.get(group) ?? []), combined * KARAOKE_POINTS_PER_SCORE]);
  }
  for (const [group, list] of byGroup) result.set(group, Math.round(mean(list)));
  return result;
}

/** Mode demo with no battle saved: the sample, battle 2 with HAIKU being scored (31 of 50, BOD 1 of 2). */
export function sampleKaraokeView(me?: { groupName: string; isBod: boolean }): KaraokeView {
  const groups = SAMPLE_GROUPS_V2.map(g => ({ id: g.id, name: g.name }));
  const idOf = (name: string) => groups.find(g => g.name.toLowerCase() === name.toLowerCase())?.id ?? null;
  const battles = SAMPLE_KARAOKE_BATTLES.map(b => ({ id: b.id, order: b.order, time: b.time, status: b.status, groupAId: idOf(b.groupA), groupBId: idOf(b.groupB), groupA: b.groupA, groupB: b.groupB }));
  return {
    demo: true, migrated: true, battles, groups, bodWeight: 60,
    live: { screenMode: "vote", activeBattleId: battles[1]?.id ?? null, votingTeam: "a" },
    counts: { audience: 31, audienceTotal: 50, bod: 1, bodTotal: 2 },
    ...(me ? { me: { groupId: idOf(me.groupName), groupName: me.groupName, isBod: me.isBod, mine: null } } : {}),
  };
}
