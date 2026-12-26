import "server-only";
import { SAMPLE_VOTE_SESSIONS } from "@/lib/main-wam/sample-v2";
import { isNavigator } from "@/lib/main-wam/navigator";
import {
  ballotProblem, effectiveStatus, isOwnOption, pickSession, topThree, VOTE_STATUSES,
  type BallotInput, type VoteBoard, type VoteBoardSession, type VoteControlInput, type VoteForMe, type VoteOptionView, type VoteStatus,
} from "@/lib/main-wam/vote";
import { ServiceError } from "../config";
import { readAllPages } from "../postgrest";
import { createPrivilegedClient } from "../supabase/admin";
import { demoOn } from "./demo";
import { mwFail, mwMissing, type DbError } from "./errors";
import type { MainWamContext } from "./gate";
import { mainWamSettingsState, writeSettingsColumns } from "./settings";

/*
 * Vote umum on the server (FigCraft 21b, tables of migration 202612190003): what a participant sees
 * and their ballot, and the panitia's board (open, close, the count, the three winners). The server's
 * clock decides whether a session is still open (status 'dibuka' and before closes_at). Readers say
 * `migrated: false` before the tables exist; writers answer "menunggu pembaruan sistem" (503).
 * Mode demo with no session saved: the sample sessions, read only. Pure rules: src/lib/main-wam/vote.ts.
 */

export const VOTE_MIGRATION = "202612190003_main_wam_games.sql";

const db = () => createPrivilegedClient();
const str = (value: unknown) => (typeof value === "string" ? value : "");
const num = (value: unknown, fallback = 0) => (typeof value === "number" && Number.isFinite(value) ? value : fallback);
const statusOf = (value: unknown): VoteStatus => ((VOTE_STATUSES as readonly string[]).includes(str(value)) ? str(value) as VoteStatus : "menunggu");

export type SessionRow = { id: string; title: string; description: string; durationMin: number; status: VoteStatus; closesAt: string | null };
export type OptionRow = VoteOptionView & { sessionId: string; sort: number };

const SESSION_COLUMNS = "id,title,description,duration_min,status,opens_at,closes_at";
const sessionOf = (row: Record<string, unknown>): SessionRow => ({
  id: str(row.id),
  title: str(row.title),
  description: str(row.description),
  durationMin: num(row.duration_min, 10),
  status: statusOf(row.status),
  closesAt: str(row.closes_at) || null,
});
const optionOf = (row: Record<string, unknown>): OptionRow => ({ id: str(row.id), sessionId: str(row.session_id), label: str(row.label), sort: num(row.sort) });

export async function readSessions(): Promise<{ sessions: SessionRow[]; error: DbError | null }> {
  const { data, error } = await db().from("mw_vote_sessions").select(SESSION_COLUMNS)
    .order("opens_at", { ascending: true, nullsFirst: false }).order("title").limit(200);
  return { sessions: ((data ?? []) as Record<string, unknown>[]).map(sessionOf), error: error as DbError | null };
}

export async function readOptions(sessionIds: string[]): Promise<OptionRow[]> {
  if (!sessionIds.length) return [];
  const { data, error } = await db().from("mw_vote_options").select("id,session_id,label,sort").in("session_id", sessionIds).order("sort").order("id").limit(2000);
  if (error) mwFail(error as DbError, VOTE_MIGRATION);
  return ((data ?? []) as Record<string, unknown>[]).map(optionOf);
}

export type BallotRow = { sessionId: string; optionId: string; voterId: string; score: number; bod: boolean };
/** Every score of these sessions, page by page: one answer of the database stops at 1,000 rows. */
export async function readBallots(sessionIds: string[]): Promise<BallotRow[]> {
  if (!sessionIds.length) return [];
  const { data, error } = await readAllPages<Record<string, unknown>>((from, to) => db().from("mw_vote_ballots")
    .select("session_id,option_id,voter_id,score,is_bod").in("session_id", sessionIds)
    .order("session_id").order("option_id").order("voter_id").range(from, to));
  if (error) mwFail(error, VOTE_MIGRATION);
  return (data ?? []).map(row => ({ sessionId: str(row.session_id), optionId: str(row.option_id), voterId: str(row.voter_id), score: num(row.score), bod: row.is_bod === true }));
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

/** Who may vote: a member of a kelompok, or a BOD juror; never a Navigator WAM. */
function mayVote(context: MainWamContext): boolean {
  const { viewer } = context;
  if (isNavigator(viewer)) return false;
  return !!viewer.group || viewer.roles.includes("bod");
}

/* ── The participant ─────────────────────────────────────────────────────────────────────────── */

export function sampleForMe(): VoteForMe {
  const sample = SAMPLE_VOTE_SESSIONS.find(session => session.status === "dibuka") ?? SAMPLE_VOTE_SESSIONS[0];
  return {
    migrated: true,
    demo: true,
    vote: {
      id: sample.id, title: sample.title, description: sample.description, status: sample.status, durationMin: sample.durationMin, closesAt: null,
      options: sample.options.map(label => ({ id: label, label })), ownLeftOut: false, mine: null,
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

  const [options, ballots] = await Promise.all([
    readOptions([session.id]),
    db().from("mw_vote_ballots").select("option_id,score").eq("session_id", session.id).eq("voter_id", context.viewer.id).limit(200),
  ]);
  if (ballots.error) mwFail(ballots.error as DbError, VOTE_MIGRATION);
  const own = options.filter(option => isOwnOption(option.label, context.viewer.group));
  const mine: Record<string, number> = {};
  for (const row of (ballots.data ?? []) as Record<string, unknown>[]) mine[str(row.option_id)] = num(row.score);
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
      options: options.filter(option => !own.includes(option)).map(({ id, label }) => ({ id, label })),
      ownLeftOut: own.length > 0,
      mine: Object.keys(mine).length ? mine : null,
    },
  };
}

/** The session open now that this person may vote in and has not yet, for Beranda's card; one small read while nothing is open. */
export async function openVoteFor(context: MainWamContext, now: Date): Promise<{ id: string; title: string; closesAt: string | null } | null> {
  if (!mayVote(context)) return null;
  const read = await db().from("mw_vote_sessions").select(SESSION_COLUMNS).eq("status", "dibuka").limit(20);
  if (read.error) return null;
  const open = ((read.data ?? []) as Record<string, unknown>[]).map(sessionOf).find(session => effectiveStatus(session, now) === "dibuka");
  if (!open) return null;
  const mine = await db().from("mw_vote_ballots").select("option_id").eq("session_id", open.id).eq("voter_id", context.viewer.id).limit(1);
  if (mine.error || mine.data?.length) return null;
  return { id: open.id, title: open.title, closesAt: open.closesAt };
}

/** My ballot for one session: every option on my ballot scored 1 to 5, while the session is open; replaces an earlier one. */
export async function castBallot(context: MainWamContext, input: BallotInput, now: Date): Promise<VoteForMe> {
  if (!mayVote(context)) throw new ServiceError(403, "Vote ini untuk anggota kelompok dan juri BOD.");
  const read = await db().from("mw_vote_sessions").select(SESSION_COLUMNS).eq("id", input.sessionId).maybeSingle();
  if (read.error) mwFail(read.error as DbError, VOTE_MIGRATION);
  if (!read.data) throw new ServiceError(404, "Sesi vote tidak ditemukan. Muat ulang halaman.");
  const session = sessionOf(read.data as Record<string, unknown>);
  const options = await readOptions([session.id]);
  const own = options.filter(option => isOwnOption(option.label, context.viewer.group)).map(option => option.id);
  const ballot = options.filter(option => !own.includes(option.id));
  const problem = ballotProblem(session, ballot, own, input.scores, now);
  if (problem) throw new ServiceError(409, problem);

  const isBod = context.viewer.roles.includes("bod");
  const rows = input.scores.map(item => ({
    session_id: session.id, option_id: item.optionId, voter_id: context.viewer.id, is_bod: isBod, score: item.score, updated_at: now.toISOString(),
  }));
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
    sessions: SAMPLE_VOTE_SESSIONS.map(session => ({
      id: session.id, title: session.title, status: session.status, durationMin: session.durationMin, closesAt: null,
      voters: session.votersCount, winners: session.status === "selesai" ? session.options.slice(0, 3) : [], shown: false,
    })),
  };
}

/** Every session with its count of voters; a closed one with its three winners (labels only, never a score). */
export async function voteBoard(now: Date, shownNow?: string | null): Promise<VoteBoard> {
  const { sessions, error } = await readSessions();
  if (error) {
    if (mwMissing(error)) return (await demoOn()) ? sampleBoard() : { sessions: [], totalVoters: 0, migrated: false, demo: false };
    mwFail(error, VOTE_MIGRATION);
  }
  if (!sessions.length && (await demoOn())) return sampleBoard();
  const ids = sessions.map(session => session.id);
  const [options, ballotRows, members, shown] = await Promise.all([
    readOptions(ids),
    readBallots(ids),
    db().from("mw_group_members").select("employee_id", { count: "exact", head: true }),
    shownNow === undefined ? shownVoteResult() : shownNow,
  ]);

  const board: VoteBoardSession[] = sessions.map(session => {
    const own = ballotRows.filter(row => row.sessionId === session.id);
    const status = effectiveStatus(session, now);
    return {
      id: session.id,
      title: session.title,
      status,
      durationMin: session.durationMin,
      closesAt: session.closesAt,
      voters: new Set(own.map(row => row.voterId)).size,
      winners: status === "selesai" ? topThree(options.filter(option => option.sessionId === session.id), own) : [],
      shown: status === "selesai" && shown === session.id,
    };
  });
  return { sessions: board, totalVoters: members.error ? 0 : members.count ?? 0, migrated: true, demo: false };
}

/**
 * Buka (one session open at a time; it closes after its duration) or Tutup, by the server's clock; Tampilkan puts a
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

  if (input.action === "buka") {
    if (status === "dibuka") throw new ServiceError(409, "Vote ini sudah dibuka.");
    if (sessions.some(item => item.id !== session.id && effectiveStatus(item, now) === "dibuka")) {
      throw new ServiceError(409, "Tutup dulu vote yang sedang dibuka.");
    }
    const closesAt = new Date(now.getTime() + session.durationMin * 60_000).toISOString();
    const result = await db().from("mw_vote_sessions")
      .update({ status: "dibuka", opens_at: now.toISOString(), closes_at: closesAt })
      .eq("id", session.id).select("id");
    if (result.error) mwFail(result.error as DbError, VOTE_MIGRATION);
    if (!result.data?.length) throw new ServiceError(404, "Sesi vote tidak ditemukan. Muat ulang halaman.");
    await setShownVoteResult(null);
    return voteBoard(now, null);
  } else {
    if (session.status !== "dibuka") throw new ServiceError(409, status === "menunggu" ? "Vote ini belum dibuka." : "Vote ini sudah ditutup.");
    // Closed by its time already: keep that moment as the closing time.
    const closesAt = session.closesAt && Date.parse(session.closesAt) < now.getTime() ? session.closesAt : now.toISOString();
    const result = await db().from("mw_vote_sessions").update({ status: "selesai", closes_at: closesAt }).eq("id", session.id).eq("status", "dibuka").select("id");
    if (result.error) mwFail(result.error as DbError, VOTE_MIGRATION);
    if (!result.data?.length) throw new ServiceError(409, "Vote ini sudah ditutup.");
  }
  return voteBoard(now);
}
