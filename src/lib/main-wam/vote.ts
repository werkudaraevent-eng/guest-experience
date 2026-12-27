import { z } from "zod";
import { bodWeightSchema, criteriaProblem, criterionSchema, CRITERIA_MAX, DEFAULT_BOD_WEIGHT, mixCriteria, mixSides, parseCriterion, sidesText, type Criteria } from "./penilaian";

/*
 * Vote umum (FigCraft 21b): shapes and pure rules, shared by the screens and the server
 * (src/lib/server/main-wam/vote.ts). A ballot gives every option a score of 1 to 5, or one per criterion;
 * one ballot per person per session (a later one replaces it while the session is open). The viewer's own
 * kelompok is never on their ballot. Results show only how many voted and the three winners, never a score.
 *
 * Each session has its own settings (owner, 26 Dec 2026): judged all at once or in turns (one option at a
 * time, the panitia moves on; for a stage show), its criteria, and the BOD jury's share. A session saved
 * before these settings existed has none of them and counts as it always did.
 *
 * A session can also be left to two juries, COE and BOD (owner, 27 Dec 2026): the COE take the participants' side,
 * nobody else votes, and both juries judge every kelompok because the COE have left theirs for it. What they judge
 * on stays with them: participants and the big screen never get its criteria.
 */

export const VOTE_STATUSES = ["menunggu", "dibuka", "selesai"] as const;
export type VoteStatus = (typeof VOTE_STATUSES)[number];

export type VoteOptionView = { id: string; label: string };
/** `group`: the number of the kelompok this option is, for its badge; null when it is something else. */
export type VoteChoice = VoteOptionView & { group: number | null };

export type VoteSettings = {
  /** One option at a time, opened by the panitia; no countdown. */
  turns: boolean;
  criteria: Criteria;
  /** The BOD jury's share of the result, 0 to 100; null = every vote counts the same. */
  bodWeight: number | null;
  /** The COE jury judges in the participants' place, with the share the BOD jury leaves; only with a `bodWeight`. */
  coe: boolean;
  /** Once closed, the result of each kelompok counts in the Klasemen (votePoints). */
  standings: boolean;
};
export const PLAIN_VOTE: VoteSettings = { turns: false, criteria: { list: [], even: true }, bodWeight: null, coe: false, standings: false };
/** Where a new vote for a stage show starts, the way Karaoke Battle is judged. */
export const STAGE_VOTE: VoteSettings = {
  turns: true, bodWeight: DEFAULT_BOD_WEIGHT, coe: false, standings: false,
  criteria: { even: true, list: [{ id: "k1", label: "Vokal dan harmoni", weight: 34 }, { id: "k2", label: "Aksi panggung", weight: 33 }, { id: "k3", label: "Kekompakan", weight: 33 }] },
};
export const isPlainVote = (s: VoteSettings) => !s.turns && !s.criteria.list.length && s.bodWeight === null && !s.standings;

export const voteSettingsSchema = z.object({
  turns: z.boolean(),
  criteria: z.object({ list: z.array(criterionSchema).max(CRITERIA_MAX), even: z.boolean() }),
  bodWeight: bodWeightSchema.nullable(),
  coe: z.boolean().default(false),
  standings: z.boolean().default(false),
}).superRefine((value, context) => {
  const problem = criteriaProblem(value.criteria) ?? (value.coe && value.bodWeight === null ? "Isi persen juri COE dan BOD." : null);
  if (problem) context.addIssue({ code: "custom", message: problem });
});

/** The saved settings (jsonb); what is missing or unreadable is as before the settings existed. */
export function parseVoteSettings(value: unknown): VoteSettings {
  const raw = (value ?? {}) as Record<string, unknown>;
  const criteria = (raw.criteria ?? {}) as Record<string, unknown>;
  const weight = bodWeightSchema.safeParse(raw.bodWeight);
  return {
    turns: raw.turns === true,
    criteria: {
      list: (Array.isArray(criteria.list) ? criteria.list : []).map(parseCriterion).filter(item => item !== null).slice(0, CRITERIA_MAX),
      even: criteria.even !== false,
    },
    bodWeight: weight.success ? weight.data : null,
    coe: raw.coe === true && weight.success,
    standings: raw.standings === true,
  };
}

/** Who judges, in one line. */
export const judgesText = ({ bodWeight, coe }: Pick<VoteSettings, "bodWeight" | "coe">): string =>
  !coe || bodWeight === null || bodWeight === 100 ? sidesText(bodWeight) : bodWeight === 0 ? "Hanya juri COE" : `Juri COE ${100 - bodWeight}%, juri BOD ${bodWeight}%`;

/** The side beside the BOD jury: the participants, or the COE jury in their place. */
export const otherSide = ({ coe }: Pick<VoteSettings, "coe">, board: { totalVoters: number; totalCoe: number }) =>
  coe ? { label: "Juri COE", total: board.totalCoe } : { label: "Peserta", total: board.totalVoters };

/** Why this person does not vote in this session at all (null: they do). A share of 0 or 100 leaves one side out. */
export function voterRefusal(settings: Pick<VoteSettings, "bodWeight" | "coe">, voter: { member: boolean; bod: boolean; coe: boolean }): string | null {
  if (settings.coe) {
    if (voter.bod ? settings.bodWeight !== 0 : voter.coe && settings.bodWeight !== 100) return null;
    return settings.bodWeight === 100 ? "Penilaian ini dilakukan juri BOD." : settings.bodWeight === 0 ? "Penilaian ini dilakukan juri COE." : "Penilaian ini dilakukan juri COE dan BOD.";
  }
  if (!voter.member && !voter.bod) return "Vote ini untuk anggota kelompok dan juri BOD.";
  if (settings.bodWeight === 100 && !voter.bod) return "Vote ini dinilai juri BOD.";
  if (settings.bodWeight === 0 && voter.bod) return "Vote ini dinilai peserta.";
  return null;
}

/** The session a participant sees: the open one, else the next one. */
export type VoteView = {
  id: string;
  title: string;
  description: string;
  status: VoteStatus;
  durationMin: number;
  closesAt: string | null;
  /** The options on my ballot (my own kelompok left out). */
  options: VoteChoice[];
  /** My own kelompok was left out of the ballot. */
  ownLeftOut: boolean;
  /** My scores, by option id; null before I voted. */
  mine: Record<string, number> | null;
  /** What each option is judged on; empty = one score. */
  criteria: { id: string; label: string }[];
  /** My marks per option and criterion. */
  marks: Record<string, Record<string, number>>;
  turns: boolean;
  /** Judged in turns: the option open now. */
  active: (VoteChoice & { own: boolean }) | null;
  bodWeight: number | null;
  /** I judge it as the COE jury. */
  coeJuror: boolean;
  /** I do not vote in this session: why. The criteria and shares are then left out. */
  refusal: string | null;
};
export type VoteForMe = { vote: VoteView | null; migrated: boolean; demo: boolean };

/** `voters` = everyone who judged it, `bod` = the jury among them; `ownVoters`, `ownBod` = its own members, who never judge it. */
export type VoteBoardOption = VoteChoice & { voters: number; bod: number; ownVoters: number; ownBod: number };
/** A session as the panitia sees it: counts, never scores; the winners once it is closed. */
export type VoteBoardSession = {
  id: string;
  title: string;
  description: string;
  status: VoteStatus;
  durationMin: number;
  closesAt: string | null;
  /** Participants who voted; the BOD jury is counted apart. */
  voters: number;
  /** Option labels, Juara 1, 2, 3 (empty until the session is closed). */
  winners: string[];
  /** The panitia showed the winners on the big screen and in Lihat live. */
  shown: boolean;
  settings: VoteSettings;
  /** In their order, each with how many judged it. */
  options: VoteBoardOption[];
  /** Judged in turns: the option open now. */
  activeId: string | null;
  /** How many of the BOD jury voted. */
  bod: number;
};
/**
 * `totalVoters` = members of a kelompok who are not BOD, `totalBod` and `totalCoe` = the juries. `teams`: the kelompok, to fill a new
 * vote with; `flexible`: the settings can be saved (migration 202612260021 has run).
 */
export type VoteBoard = { sessions: VoteBoardSession[]; totalVoters: number; totalBod: number; totalCoe: number; teams: string[]; flexible: boolean; migrated: boolean; demo: boolean };

const mark = z.int("Nilai harus angka 1 sampai 5.").min(1, "Nilai harus angka 1 sampai 5.").max(5, "Nilai harus angka 1 sampai 5.");
export const ballotSchema = z.object({
  sessionId: z.uuid("Sesi vote tidak dikenali."),
  scores: z.array(z.object({
    optionId: z.uuid("Pilihan tidak dikenali."),
    score: mark.optional(),
    /** By criterion id, when the session has criteria. */
    marks: z.record(z.string().max(24), mark).optional(),
  }).refine(item => item.score !== undefined || Object.keys(item.marks ?? {}).length > 0, "Beri nilai untuk setiap pilihan.")).min(1, "Beri nilai untuk setiap pilihan.").max(30, "Terlalu banyak pilihan."),
});
export type BallotInput = z.infer<typeof ballotSchema>;

export const VOTE_OPTIONS_MAX = 12;
export const VOTE_MINUTES_MAX = 60;
/** What "Tambah waktu" adds to the countdown of an open vote. */
export const VOTE_EXTRA_MINUTES = 5;

/** A vote's words, options and settings, as Admin and the panitia's phone save them. */
export const voteFields = {
  id: z.uuid("Sesi vote tidak dikenali.").optional(),
  title: z.string().trim().min(1, "Isi judul vote.").max(80),
  description: z.string().trim().max(200),
  durationMin: z.number().int().min(1, "Durasi 1 sampai 60 menit.").max(VOTE_MINUTES_MAX, "Durasi 1 sampai 60 menit."),
  /** With its id a renamed option keeps its votes. */
  options: z.array(z.object({ id: z.uuid("Pilihan tidak dikenali.").optional(), label: z.string().trim().min(1).max(60) })).min(2, "Isi minimal dua pilihan.").max(VOTE_OPTIONS_MAX)
    .refine(list => new Set(list.map(option => option.label.toLowerCase())).size === list.length, "Ada pilihan yang namanya sama."),
  settings: voteSettingsSchema,
};
export const voteSaveSchema = z.object(voteFields).strict();
export type VoteSaveInput = z.infer<typeof voteSaveSchema>;

export const voteControlSchema = z.object({
  id: z.uuid("Sesi vote tidak dikenali."),
  action: z.enum(["buka", "tutup", "tambah", "tampilkan", "sembunyikan", "giliran"], "Aksi tidak dikenali."),
  /** giliran: the option to judge now, or null to pause. */
  optionId: z.uuid("Pilihan tidak dikenali.").nullable().optional(),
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

/** The number of the kelompok an option stands for, or null. */
export const optionGroup = (label: string, groups: readonly { number: number; name: string }[]): number | null =>
  groups.find(group => isOwnOption(label, group))?.number ?? null;

/** Why this ballot cannot be saved now, or null. `options` are the ones on the viewer's ballot. */
export function ballotProblem(session: SessionLike, options: readonly VoteOptionView[], ownIds: readonly string[], input: BallotInput["scores"], now: Date, criteria: readonly { id: string }[] = []): string | null {
  const status = effectiveStatus(session, now);
  if (status === "menunggu") return "Vote ini belum dibuka.";
  if (status === "selesai") return "Vote ini sudah ditutup.";
  if (input.some(item => ownIds.includes(item.optionId))) return "Kelompokmu sendiri tidak bisa dinilai.";
  const known = new Set(options.map(option => option.id));
  if (input.some(item => !known.has(item.optionId))) return "Pilihan tidak dikenali. Muat ulang halaman.";
  const given = new Set(input.map(item => item.optionId));
  if (given.size !== input.length) return "Setiap pilihan hanya dinilai sekali.";
  if (given.size !== known.size) return "Beri nilai untuk setiap pilihan.";
  if (criteria.length ? input.some(item => criteria.some(({ id }) => item.marks?.[id] === undefined)) : input.some(item => item.score === undefined)) {
    return criteria.length ? "Beri nilai untuk setiap kriteria." : "Beri nilai untuk setiap pilihan.";
  }
  return null;
}

/** Judged in turns: the next option nobody judged yet, in their order; null when each had its turn. */
export const nextTurnOption = <T extends { id: string; voters: number }>(options: readonly T[], activeId: string | null): T | null =>
  options.find(option => option.id !== activeId && !option.voters) ?? null;

export type BallotMark = { optionId: string; score: number; bod?: boolean; marks?: Record<string, number> | null };

/** One ballot row as one number, by the criteria the session has now; a row without them keeps its score. */
const ballotValue = (ballot: BallotMark, criteria: Criteria) => (ballot.marks ? mixCriteria(ballot.marks, criteria) : null) ?? ballot.score;

/** One option's result, 1 to 5: the criteria mixed per ballot, then the two sides by their share; null when nobody scored it. */
function resultOf(own: readonly BallotMark[], settings: VoteSettings): number | null {
  const values = (bod: boolean) => own.filter(ballot => (ballot.bod === true) === bod).map(ballot => ballotValue(ballot, settings.criteria));
  return mixSides(values(false), values(true), settings.bodWeight);
}

/** The most a kelompok gets from one vote in the Klasemen, as much as from one Karaoke performance. */
export const VOTE_POINTS_MAX = 1000;
/** A closed vote's points for the Klasemen per option id: the result out of 5, on that scale. Options nobody scored are left out. */
export function votePoints(options: readonly { id: string }[], ballots: readonly BallotMark[], settings: VoteSettings): Map<string, number> {
  return new Map(options.flatMap(({ id }) => {
    const result = resultOf(ballots.filter(ballot => ballot.optionId === id), settings);
    return result === null ? [] : [[id, Math.round(result / 5 * VOTE_POINTS_MAX)] as const];
  }));
}

/** The three winners by their result; ties: more scores, then the option's order. Only options someone scored. */
export function topThree(options: readonly (VoteOptionView & { sort: number })[], ballots: readonly BallotMark[], settings: VoteSettings = PLAIN_VOTE): string[] {
  return options
    .map(option => {
      const own = ballots.filter(ballot => ballot.optionId === option.id);
      const result = resultOf(own, settings);
      // Rounded far below a visible difference, so equal results are a tie and not a rounding remainder.
      return { option, result: result === null ? null : Math.round(result * 1e9), count: own.length };
    })
    .filter((item): item is typeof item & { result: number } => item.result !== null)
    .sort((a, b) => b.result - a.result || b.count - a.count || a.option.sort - b.option.sort)
    .slice(0, 3)
    .map(item => item.option.label);
}
