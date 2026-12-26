import "server-only";
import { SAMPLE_GROUPS_V2, SAMPLE_VOTE_SESSIONS } from "@/lib/main-wam/sample-v2";
import { isNavigator } from "@/lib/main-wam/navigator";
import {
  ballotProblem, effectiveStatus, isOwnOption, optionGroup, parseVoteSettings, pickSession, PLAIN_VOTE, topThree, voterRefusal, VOTE_STATUSES,
  type BallotInput, type VoteBoard, type VoteBoardSession, type VoteControlInput, type VoteForMe, type VoteOptionView, type VoteSettings, type VoteStatus, type VoteView,
} from "@/lib/main-wam/vote";
import { ServiceError } from "../config";
import { readAllPages } from "../postgrest";
import { createPrivilegedClient } from "../supabase/admin";
import { demoOn } from "./demo";
import { mwFail, mwMissing, type DbError } from "./errors";
import type { MainWamContext } from "./gate";
import { readNewColumns } from "./kolom-baru";
import { mainWamSettingsState, writeSettingsColumns } from "./settings";

/*
 * Vote umum on the server (FigCraft 21b, tables of migration 202612190003): what a participant sees
 * and their ballot, and the panitia's board (open, close, the count, the three winners). The server's
 * clock decides whether a session is still open (status 'dibuka' and before closes_at). Readers say
 * `migrated: false` before the tables exist; writers answer "menunggu pembaruan sistem" (503).
 * Mode demo with no session saved: the sample sessions, read only. Pure rules: src/lib/main-wam/vote.ts.
 * A session's settings, the option open now and the marks per criterion are columns of migration
 * 202612260021; before it every session is plain (all at once, one score, every vote the same).
 */

export const VOTE_MIGRATION = "202612190003_main_wam_games.sql";

const db = () => createPrivilegedClient();
const SAMPLE_GROUPS = SAMPLE_GROUPS_V2.map(({ number, name }) => ({ number, name }));
const str = (value: unknown) => (typeof value === "string" ? value : "");
const num = (value: unknown, fallback = 0) => (typeof value === "number" && Number.isFinite(value) ? value : fallback);
const statusOf = (value: unknown): VoteStatus => ((VOTE_STATUSES as readonly string[]).includes(str(value)) ? str(value) as VoteStatus : "menunggu");

export type SessionRow = { id: string; title: string; description: string; durationMin: number; status: VoteStatus; closesAt: string | null; settings: VoteSettings; activeOptionId: string | null };
export type OptionRow = VoteOptionView & { sessionId: string; sort: number };

export const VOTE_SETTINGS_MIGRATION = "202612260021_main_wam_vote_fleksibel.sql";
const SESSION_COLUMNS = "id,title,description,duration_min,status,opens_at,closes_at";
const SETTINGS_COLUMNS = "settings,active_option_id";
type Rows = { data: Record<string, unknown>[] | null; error: DbError | null };
const sessionOf = (row: Record<string, unknown>): SessionRow => ({
  id: str(row.id),
  title: str(row.title),
  description: str(row.description),
  durationMin: num(row.duration_min, 10),
  status: statusOf(row.status),
  closesAt: str(row.closes_at) || null,
  settings: parseVoteSettings(row.settings),
  activeOptionId: str(row.active_option_id) || null,
});
const optionOf = (row: Record<string, unknown>): OptionRow => ({ id: str(row.id), sessionId: str(row.session_id), label: str(row.label), sort: num(row.sort) });

/** `flexible`: the settings can be saved (migration 202612260021 has run). */
export async function readSessions(): Promise<{ sessions: SessionRow[]; error: DbError | null; flexible: boolean }> {
  const { data, error, fresh } = await readNewColumns(columns => db().from("mw_vote_sessions").select(columns)
    .order("opens_at", { ascending: true, nullsFirst: false }).order("title").limit(200) as unknown as PromiseLike<Rows>, SESSION_COLUMNS, SETTINGS_COLUMNS);
  return { sessions: (data ?? []).map(sessionOf), error, flexible: fresh };
}

export async function readOptions(sessionIds: string[]): Promise<OptionRow[]> {
  if (!sessionIds.length) return [];
  const { data, error } = await db().from("mw_vote_options").select("id,session_id,label,sort").in("session_id", sessionIds).order("sort").order("id").limit(2000);
  if (error) mwFail(error as DbError, VOTE_MIGRATION);
  return ((data ?? []) as Record<string, unknown>[]).map(optionOf);
}

export type BallotRow = { sessionId: string; optionId: string; voterId: string; score: number; bod: boolean; marks: Record<string, number> | null };
const marksOf = (value: unknown): Record<string, number> | null => {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const marks = Object.entries(value).filter((entry): entry is [string, number] => typeof entry[1] === "number");
  return marks.length ? Object.fromEntries(marks) : null;
};
/** Every score of these sessions, page by page: one answer of the database stops at 1,000 rows. */
export async function readBallots(sessionIds: string[]): Promise<BallotRow[]> {
  if (!sessionIds.length) return [];
  const { data, error } = await readNewColumns(columns => readAllPages<Record<string, unknown>>((from, to) => db().from("mw_vote_ballots")
    .select(columns).in("session_id", sessionIds)
    .order("session_id").order("option_id").order("voter_id").range(from, to) as unknown as PromiseLike<Rows>), "session_id,option_id,voter_id,score,is_bod", "marks");
  if (error) mwFail(error, VOTE_MIGRATION);
  return (data ?? []).map(row => ({ sessionId: str(row.session_id), optionId: str(row.option_id), voterId: str(row.voter_id), score: num(row.score), bod: row.is_bod === true, marks: marksOf(row.marks) }));
}

/** The closed session whose winners are on the big screen, or null. */
export async function shownVoteResult(): Promise<string | null> {
  return (await mainWamSettingsState()).moduleConfig.layar?.voteHasil ?? null;
}
async function setShownVoteResult(id: string | null): Promise<void> {
  const { moduleConfig } = await mainWamSettingsState();
  if ((moduleConfig.layar?.voteHasil ?? null) === id) return;
  await writeSettingsColumns({ module_config: { ...moduleConfig, layar: { versi: moduleConfig.layar?.versi ?? 0, voteHasil: id } } });
}

/** The kelompok, for the badge of an option that is one; without them an option is only its name. */
async function groupNames(): Promise<{ number: number; name: string }[]> {
  const { data, error } = await db().from("mw_groups").select("number,name").order("number").limit(200);
  return error ? [] : ((data ?? []) as Record<string, unknown>[]).map(row => ({ number: num(row.number), name: str(row.name) }));
}

/** The BOD jury. */
export async function juryIds(): Promise<Set<string>> {
  const { data, error } = await db().from("pw_roles").select("employee_id").eq("role", "bod").limit(100);
  return new Set(error ? [] : ((data ?? []) as Record<string, unknown>[]).map(row => str(row.employee_id)));
}

/** Why this person does not vote in this session (null: they do): members of a kelompok and the BOD jury, never a Navigator WAM. */
function refusalFor({ viewer }: MainWamContext, settings: VoteSettings): string | null {
  const member = !isNavigator(viewer);
  return voterRefusal(settings, { member: member && !!viewer.group, bod: member && viewer.roles.includes("bod") });
}

/* ── The participant ─────────────────────────────────────────────────────────────────────────── */

export function sampleForMe(): VoteForMe {
  const sample = SAMPLE_VOTE_SESSIONS.find(session => session.status === "dibuka") ?? SAMPLE_VOTE_SESSIONS[0];
  return {
    migrated: true,
    demo: true,
    vote: {
      id: sample.id, title: sample.title, description: sample.description, status: sample.status, durationMin: sample.durationMin, closesAt: null,
      options: sample.options.map(label => ({ id: label, label, group: optionGroup(label, SAMPLE_GROUPS) })), ownLeftOut: false, mine: null,
      criteria: [], marks: {}, turns: false, active: null, bodWeight: null, refusal: null,
    },
  };
}

/** The open session (else the next one, else none) as this person sees it, with their own scores. */
export async function voteForMe(context: MainWamContext, now: Date): Promise<VoteForMe> {
  const { sessions, error } = await readSessions();
  if (error) {
    if (mwMissing(error)) return (await demoOn()) ? sampleForMe() : { vote: null, migrated: false, demo: false };
    mwFail(error, VOTE_MIGRATION);
  }
  if (!sessions.length && (await demoOn())) return sampleForMe();
  const session = pickSession(sessions, now);
  if (!session) return { vote: null, migrated: true, demo: false };

  const [options, groups, ballots] = await Promise.all([
    readOptions([session.id]),
    groupNames(),
    readNewColumns(columns => db().from("mw_vote_ballots").select(columns).eq("session_id", session.id).eq("voter_id", context.viewer.id).limit(200) as unknown as PromiseLike<Rows>, "option_id,score", "marks"),
  ]);
  if (ballots.error) mwFail(ballots.error, VOTE_MIGRATION);
  const own = options.filter(option => isOwnOption(option.label, context.viewer.group));
  const mine: Record<string, number> = {};
  const marks: VoteView["marks"] = {};
  for (const row of ballots.data ?? []) {
    mine[str(row.option_id)] = num(row.score);
    marks[str(row.option_id)] = marksOf(row.marks) ?? {};
  }
  const { turns, criteria, bodWeight } = session.settings;
  const choice = ({ id, label }: VoteOptionView) => ({ id, label, group: optionGroup(label, groups) });
  const active = turns ? options.find(option => option.id === session.activeOptionId) : undefined;
  return {
    migrated: true,
    demo: false,
    vote: {
      id: session.id,
      title: session.title,
      description: session.description,
      status: effectiveStatus(session, now),
      durationMin: session.durationMin,
      closesAt: session.closesAt,
      // Judged in turns: only the option open now is on the ballot.
      options: options.filter(option => !own.includes(option) && (!turns || option === active)).map(choice),
      ownLeftOut: own.length > 0,
      mine: Object.keys(mine).length ? mine : null,
      criteria: criteria.list.map(({ id, label }) => ({ id, label })),
      marks,
      turns,
      active: active ? { ...choice(active), own: own.includes(active) } : null,
      bodWeight,
      refusal: refusalFor(context, session.settings),
    },
  };
}

/** The session open now that this person may vote in and has not yet, for Beranda's card (judged in turns: all the while); one small read while nothing is open. */
export async function openVoteFor(context: MainWamContext, now: Date): Promise<{ id: string; title: string; closesAt: string | null } | null> {
  if (refusalFor(context, PLAIN_VOTE)) return null;
  const read = await readNewColumns(columns => db().from("mw_vote_sessions").select(columns).eq("status", "dibuka").limit(20) as unknown as PromiseLike<Rows>, SESSION_COLUMNS, SETTINGS_COLUMNS);
  if (read.error) return null;
  const open = (read.data ?? []).map(sessionOf).find(session => effectiveStatus(session, now) === "dibuka");
  if (!open || refusalFor(context, open.settings)) return null;
  if (open.settings.turns) return { id: open.id, title: open.title, closesAt: open.closesAt };
  const mine = await db().from("mw_vote_ballots").select("option_id").eq("session_id", open.id).eq("voter_id", context.viewer.id).limit(1);
  if (mine.error || mine.data?.length) return null;
  return { id: open.id, title: open.title, closesAt: open.closesAt };
}

/** My ballot for one session: every option on my ballot scored 1 to 5, while the session is open; replaces an earlier one. */
export async function castBallot(context: MainWamContext, input: BallotInput, now: Date): Promise<VoteForMe> {
  const outsider = refusalFor(context, PLAIN_VOTE);
  if (outsider) throw new ServiceError(403, outsider);
  const read = await readNewColumns(columns => db().from("mw_vote_sessions").select(columns).eq("id", input.sessionId).maybeSingle() as unknown as PromiseLike<{ data: Record<string, unknown> | null; error: DbError | null }>, SESSION_COLUMNS, SETTINGS_COLUMNS);
  if (read.error) mwFail(read.error, VOTE_MIGRATION);
  if (!read.data) throw new ServiceError(404, "Sesi vote tidak ditemukan. Muat ulang halaman.");
  const session = sessionOf(read.data);
  const { turns, criteria } = session.settings;
  const refusal = refusalFor(context, session.settings);
  if (refusal) throw new ServiceError(403, refusal);
  const options = await readOptions([session.id]);
  const own = options.filter(option => isOwnOption(option.label, context.viewer.group)).map(option => option.id);
  if (turns && effectiveStatus(session, now) === "dibuka" && input.scores.some(item => item.optionId !== session.activeOptionId)) {
    throw new ServiceError(409, "Penilaian untuk pilihan ini belum dibuka atau sudah lewat.");
  }
  const ballot = options.filter(option => !own.includes(option.id) && (!turns || option.id === session.activeOptionId));
  const problem = ballotProblem(session, ballot, own, input.scores, now, criteria.list);
  if (problem) throw new ServiceError(409, problem);

  const isBod = context.viewer.roles.includes("bod");
  const rows = input.scores.map(item => {
    const marks = criteria.list.map(({ id }) => [id, item.marks?.[id] ?? 0] as const);
    // With criteria, "score" keeps their rounded average: the result reads the marks themselves.
    const score = marks.length ? Math.round(marks.reduce((sum, [, value]) => sum + value, 0) / marks.length) : item.score ?? 0;
    return {
      session_id: session.id, option_id: item.optionId, voter_id: context.viewer.id, is_bod: isBod, score, updated_at: now.toISOString(),
      ...(marks.length ? { marks: Object.fromEntries(marks) } : {}),
    };
  });
  const saved = await db().from("mw_vote_ballots").upsert(rows, { onConflict: "session_id,option_id,voter_id" });
  if (saved.error) {
    // Migration 202612240007's guard: the session closed between the check above and the write.
    if (/VOTE_CLOSED/.test((saved.error as DbError).message ?? "")) throw new ServiceError(409, "Vote ini sudah ditutup.");
    mwFail(saved.error as DbError, VOTE_MIGRATION);
  }
  return voteForMe(context, now);
}

/* ── The panitia ─────────────────────────────────────────────────────────────────────────────── */

function sampleBoard(): VoteBoard {
  return {
    migrated: true,
    demo: true,
    totalVoters: SAMPLE_VOTE_SESSIONS[0]?.totalVoters ?? 0,
    totalBod: 3,
    sessions: SAMPLE_VOTE_SESSIONS.map(session => ({
      id: session.id, title: session.title, status: session.status, durationMin: session.durationMin, closesAt: null,
      voters: session.votersCount, winners: session.status === "selesai" ? session.options.slice(0, 3) : [], shown: false,
      settings: PLAIN_VOTE, options: session.options.map(label => ({ id: label, label, group: optionGroup(label, SAMPLE_GROUPS), voters: session.votersCount, bod: 0 })), activeId: null, bod: 0,
    })),
  };
}

/** Every session with its count of voters; a closed one with its three winners (labels only, never a score). */
export async function voteBoard(now: Date, shownNow?: string | null): Promise<VoteBoard> {
  const { sessions, error } = await readSessions();
  if (error) {
    if (mwMissing(error)) return (await demoOn()) ? sampleBoard() : { sessions: [], totalVoters: 0, totalBod: 0, migrated: false, demo: false };
    mwFail(error, VOTE_MIGRATION);
  }
  if (!sessions.length && (await demoOn())) return sampleBoard();
  const ids = sessions.map(session => session.id);
  const [options, groups, ballotRows, members, jury, shown] = await Promise.all([
    readOptions(ids),
    groupNames(),
    readBallots(ids),
    db().from("mw_group_members").select("employee_id", { count: "exact" }).limit(1000),
    juryIds(),
    shownNow === undefined ? shownVoteResult() : shownNow,
  ]);

  const board: VoteBoardSession[] = sessions.map(session => {
    const own = ballotRows.filter(row => row.sessionId === session.id);
    const status = effectiveStatus(session, now);
    const choices = options.filter(option => option.sessionId === session.id);
    const people = (rows: BallotRow[], bod: boolean) => new Set(rows.filter(row => row.bod === bod).map(row => row.voterId)).size;
    return {
      id: session.id,
      title: session.title,
      status,
      durationMin: session.durationMin,
      closesAt: session.closesAt,
      voters: people(own, false),
      winners: status === "selesai" ? topThree(choices, own, session.settings) : [],
      shown: status === "selesai" && shown === session.id,
      settings: session.settings,
      options: choices.map(({ id, label }) => {
        const rows = own.filter(row => row.optionId === id);
        return { id, label, group: optionGroup(label, groups), voters: rows.length, bod: rows.filter(row => row.bod).length };
      }),
      activeId: status === "dibuka" && session.settings.turns ? session.activeOptionId : null,
      bod: people(own, true),
    };
  });
  const jurors = ((members.data ?? []) as Record<string, unknown>[]).filter(row => jury.has(str(row.employee_id))).length;
  return { sessions: board, totalVoters: members.error ? 0 : Math.max(0, (members.count ?? 0) - jurors), totalBod: jury.size, migrated: true, demo: false };
}

/**
 * Buka (one session open at a time; it closes after its duration, or by hand when judged in turns) or Tutup, by the
 * server's clock; Giliran opens the next option of a session judged in turns, or pauses it; Tampilkan puts a
 * closed session's winners on the big screen, until Sembunyikan or the next Buka. The answer is the whole board again.
 */
export async function controlVote(input: VoteControlInput, now: Date): Promise<VoteBoard> {
  const { sessions, error } = await readSessions();
  if (error) mwFail(error, VOTE_MIGRATION);
  const session = sessions.find(item => item.id === input.id);
  if (!session) throw new ServiceError(404, "Sesi vote tidak ditemukan. Muat ulang halaman.");
  const status = effectiveStatus(session, now);

  if (input.action === "tampilkan" || input.action === "sembunyikan") {
    const show = input.action === "tampilkan";
    if (show && status !== "selesai") throw new ServiceError(409, "Tutup vote ini dulu sebelum menampilkan juaranya.");
    if (show && !(await readBallots([session.id])).length) throw new ServiceError(409, "Belum ada suara di vote ini.");
    const before = await shownVoteResult();
    const after = show ? session.id : before === session.id ? null : before;
    await setShownVoteResult(after);
    return voteBoard(now, after);
  }

  const { turns } = session.settings;
  if (input.action === "giliran") {
    if (!turns) throw new ServiceError(409, "Vote ini menilai semua pilihan sekaligus.");
    if (status !== "dibuka") throw new ServiceError(409, "Buka vote ini dulu.");
    const optionId = input.optionId ?? null;
    if (optionId && !(await readOptions([session.id])).some(option => option.id === optionId)) throw new ServiceError(404, "Pilihan tidak ditemukan. Muat ulang halaman.");
    const result = await db().from("mw_vote_sessions").update({ active_option_id: optionId }).eq("id", session.id).eq("status", "dibuka").select("id");
    if (result.error) mwFail(result.error as DbError, VOTE_SETTINGS_MIGRATION);
    if (!result.data?.length) throw new ServiceError(409, "Vote ini sudah ditutup.");
    return voteBoard(now);
  }

  if (input.action === "buka") {
    if (status === "dibuka") throw new ServiceError(409, "Vote ini sudah dibuka.");
    if (sessions.some(item => item.id !== session.id && effectiveStatus(item, now) === "dibuka")) {
      throw new ServiceError(409, "Tutup dulu vote yang sedang dibuka.");
    }
    const closesAt = turns ? null : new Date(now.getTime() + session.durationMin * 60_000).toISOString();
    const result = await db().from("mw_vote_sessions")
      .update({ status: "dibuka", opens_at: now.toISOString(), closes_at: closesAt, ...(turns ? { active_option_id: null } : {}) })
      .eq("id", session.id).select("id");
    if (result.error) mwFail(result.error as DbError, VOTE_MIGRATION);
    if (!result.data?.length) throw new ServiceError(404, "Sesi vote tidak ditemukan. Muat ulang halaman.");
    await setShownVoteResult(null);
    return voteBoard(now, null);
  } else {
    if (session.status !== "dibuka") throw new ServiceError(409, status === "menunggu" ? "Vote ini belum dibuka." : "Vote ini sudah ditutup.");
    // Closed by its time already: keep that moment as the closing time.
    const closesAt = session.closesAt && Date.parse(session.closesAt) < now.getTime() ? session.closesAt : now.toISOString();
    const result = await db().from("mw_vote_sessions").update({ status: "selesai", closes_at: closesAt, ...(turns ? { active_option_id: null } : {}) }).eq("id", session.id).eq("status", "dibuka").select("id");
    if (result.error) mwFail(result.error as DbError, VOTE_MIGRATION);
    if (!result.data?.length) throw new ServiceError(409, "Vote ini sudah ditutup.");
  }
  return voteBoard(now);
}
