import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { BINGO_SCHEDULE, bingoPhase, bingoTeams } from "@/lib/main-wam/bingo";
import { activeTurn } from "@/lib/main-wam/karaoke";
import { gtsGameName, gtsSessionOpen, gtsShownLevels } from "@/lib/main-wam/gts";
import {
  LAYAR_GAMES, LAYAR_PHOTOS, LAYAR_TITLES, isLayarGame, isTvScreen, layarSession,
  type BingoLayar, type GtsLayar, type KaraokeLayar, type LayarGame, type LayarLink, type LayarPhase, type LayarPhoto, type LayarTeam, type LayarView,
  type TvView, type VoteLayar, type WahanaLayar,
} from "@/lib/main-wam/layar";
import { AWARD_SCREEN } from "@/lib/main-wam/award-night";
import { isRecapGame } from "@/lib/main-wam/rekap";
import { shares } from "@/lib/main-wam/penilaian";
import { sampleLayar } from "@/lib/main-wam/layar-sample";
import { moduleAllows } from "@/lib/main-wam/access";
import { spillHidesVote } from "@/lib/main-wam/spill";
import type { MwGroup } from "@/lib/main-wam/types";
import { effectiveStatus, optionGroup, topThree } from "@/lib/main-wam/vote";
import { isLiveSlot } from "@/lib/main-wam/wahana";
import { initialsOf } from "@/lib/pra-wam/photo";
import { praWamSecret } from "@/lib/pra-wam/session-token";
import { layarPath, layarTeamPhotoApi, layarVoterPhotoApi } from "@/lib/routes";
import { isSupabaseConfigured, ServiceError } from "../config";
import { readAllPages } from "../postgrest";
import { photoViewUrl } from "../pra-wam/photos";
import { isR2Configured, presignDownload } from "../r2";
import { createPrivilegedClient } from "../supabase/admin";
import { awardLayar } from "./award-night";
import { bingoHours, wahanaHours } from "./bingo-jam";
import { demoOn } from "./demo";
import type { MainWamContext } from "./gate";
import { mwFail, mwMissing, type DbError } from "./errors";
import { favoritVoters, karaokeStage, noteStageFavorit, noteStageOrder, noteStagePodium } from "./karaoke";
import { lockOf } from "./kunci";
import { teamPhotoAddressOf, teamPhotoUrls } from "./kelompok-foto";
import { mainWamPeople } from "./people";
import { listGroupsReal } from "./read";
import { recapForTv } from "./rekap";
import { mainWamSettingsState, writeSettingsColumns } from "./settings";
import { spillNow } from "./spill";
import { coeIds, juryIds, readBallots, readOptions, readSessions, shownVoteResult, VOTE_MIGRATION } from "./vote";

/*
 * Layar TV and Lihat live of the five games: one read per game, for the public big screen (/layar/{key}/{game}) and
 * the participants' page. What may be in it is written in src/lib/main-wam/layar.ts (counts and progress; never a
 * point, a rank, a score, a person's name, a spot or an answer).
 *   - The key is an HMAC of the server's secret and `module_config.layar.versi`, so Admin can always show the links
 *     again without keeping a key; "Ganti tautan" raises the version and every old link stops.
 *   - A phone asks every 10 seconds, so one read is shared for a moment (CACHE_MS) by everyone on this server.
 *   - Lihat live is off for participants until the panitia switches a game's on (`module_config.layar.live`); the
 *     panitia opens it always, from the controls.
 *   - Photos: only ones already sah, by a storage address that lasts an hour.
 */

const db = () => createPrivilegedClient();
type Row = Record<string, unknown>;
type Pages = Parameters<typeof readAllPages<Row>>[0];
const str = (value: unknown) => (typeof value === "string" ? value : "");
const strOrNull = (value: unknown) => str(value) || null;
const MIGRATION = "202612190003_main_wam_games.sql";

/** Every row, page by page (one answer of the database stops at 1,000). */
async function all(page: Pages): Promise<Row[]> {
  const { data, error } = await readAllPages<Row>(page);
  if (error) mwFail(error, MIGRATION);
  return data ?? [];
}
/** The rows of a game's first table; null before its migration. */
function first(result: { data: unknown; error: DbError | null }): Row[] | null {
  if (result.error && mwMissing(result.error)) return null;
  if (result.error) mwFail(result.error, MIGRATION);
  return (result.data ?? []) as Row[];
}

const teamsOf = (groups: readonly MwGroup[], joined: (employeeId: string) => boolean): LayarTeam[] =>
  groups.map(group => ({ number: group.number, name: group.name, done: group.members.filter(m => joined(m.employeeId)).length, total: group.members.length }));
const totalOf = (teams: readonly LayarTeam[]) => teams.reduce((sum, team) => sum + team.total, 0);

/** The newest photos sah, one per kelompok and square (or ride). */
async function newestPhotos(rows: readonly Row[], keyOf: (row: Row) => string, titleOf: (row: Row) => string, groups: readonly MwGroup[]): Promise<LayarPhoto[]> {
  if (!isR2Configured()) return [];
  const seen = new Set<string>();
  const picked: Row[] = [];
  for (const row of rows) {
    const key = `${str(row.group_id)}|${keyOf(row)}`;
    if (!str(row.file_key) || seen.has(key)) continue;
    seen.add(key);
    picked.push(row);
    if (picked.length === LAYAR_PHOTOS) break;
  }
  const photos = await Promise.all(picked.map(async (row): Promise<LayarPhoto | null> => {
    const group = groups.find(g => g.id === row.group_id);
    try {
      return { id: str(row.id), url: await presignDownload(str(row.file_key), { seconds: 3600 }), title: titleOf(row), team: group ? { number: group.number, name: group.name } : null };
    } catch { return null; }
  }));
  return photos.filter(photo => photo !== null);
}

/* ── One game each ────────────────────────────────────────────────────────────────────────────── */

async function gtsLayar(now: Date): Promise<GtsLayar> {
  const sessions = first(await db().from("mw_gts_sessions").select("id,title,sort,status,opens_at,closes_at").order("sort").limit(50)) ?? [];
  if (!sessions.length && (await demoOn())) return sampleLayar("guess-the-spot", now) as GtsLayar;
  const { data: groups } = await listGroupsReal();
  const session = layarSession(sessions.map(row => {
    const closesAt = strOrNull(row.closes_at);
    const open = gtsSessionOpen({ status: str(row.status), opensAt: strOrNull(row.opens_at), closesAt }, now);
    const phase: LayarPhase = open ? "jalan" : str(row.status) === "belum" ? "belum" : "selesai";
    return { id: str(row.id), title: str(row.title), closesAt, phase };
  }));
  const base = { game: "guess-the-spot", now: now.toISOString(), sample: false } as const;
  if (!session) return { ...base, phase: "belum", title: "", closesAt: null, teams: [], levelsDone: 0, levelsTotal: 0 };
  const [slots, attempts] = await Promise.all([
    db().from("mw_gts_slots").select("level,spot_id").eq("session_id", session.id).limit(50),
    all((from, to) => db().from("mw_gts_attempts").select("id,employee_id").eq("session_id", session.id).not("guessed_spot", "is", null).order("id").range(from, to)),
  ]);
  if (slots.error) mwFail(slots.error as DbError, MIGRATION);
  const spotIds = (slots.data ?? []).map(slot => str(slot.spot_id)).filter(Boolean);
  const colleagues = new Set(spotIds.length ? (first(await db().from("mw_gts_spots").select("id").eq("category", "teman").in("id", spotIds)) ?? []).map(row => str(row.id)) : []);
  const levels = gtsShownLevels(slots.data ?? [], slot => ({ person: colleagues.has(str(slot.spot_id)), filled: Boolean(slot.spot_id) }));
  const members = new Set(groups.flatMap(group => group.members.map(m => m.employeeId)));
  const done = attempts.map(row => str(row.employee_id)).filter(id => members.has(id));
  const played = new Set(done);
  const teams = teamsOf(groups, id => played.has(id));
  // A closing time already past while still open means "until it is closed by hand": no countdown to show.
  const closesAt = session.closesAt && Date.parse(session.closesAt) > now.getTime() ? session.closesAt : null;
  return { ...base, phase: session.phase, title: gtsGameName(session.title, colleagues.size > 0), person: colleagues.size > 0, closesAt, teams, levelsDone: done.length, levelsTotal: totalOf(teams) * levels.length };
}

async function karaokeLayar(now: Date, phone = false): Promise<KaraokeLayar> {
  const view = await karaokeStage(phone);
  const { groups } = view;
  if (view.demo) return sampleLayar("karaoke", now) as KaraokeLayar;
  const turn = view.live.voting ? activeTurn(view.turns, view.live) : null;
  // Read by the last write: a changed score moves to the end, and a screen keeps the places it already showed.
  const votes = turn?.groupId ? first(await db().from("mw_karaoke_votes").select("voter_id").eq("battle_id", turn.id).eq("team_group_id", turn.groupId).order("updated_at").order("voter_id").limit(1000)) ?? [] : [];
  const picking = view.favorit?.phase === "buka" ? view.favorit : null;
  const voters = picking ? await favoritVoters() : votes.map(({ voter_id }) => String(voter_id));
  const people = voters.length ? await mainWamPeople() : null;
  return {
    game: "karaoke", now: now.toISOString(), sample: false, mode: view.live.screenMode,
    teams: groups.map(({ number, name }) => ({ number, name })),
    turns: view.turns.map(t => ({ id: t.id, order: t.order, round: t.round, status: t.status, team: t.hidden ? null : { number: groups.find(group => group.id === t.groupId)?.number ?? null, name: t.group } })),
    activeId: view.live.activeId, voting: view.live.voting, total: picking ? picking.total : view.counts.audienceTotal + view.counts.bodTotal,
    voters: voters.map(id => ({ id, initials: initialsOf(people?.get(id)?.name ?? ""), photo: people?.get(id)?.photo ?? null })), shuffledAt: view.shuffledAt, orderTold: view.orderTold,
    order: view.order, criteria: view.criteria.map(({ label, weight }) => ({ label, weight })), podium: view.podium, favorit: view.favorit,
  };
}

async function bingoLayar(now: Date): Promise<BingoLayar> {
  const cells = first(await db().from("mw_bingo_cells").select("id,title").limit(16)) ?? [];
  if (!cells.length && (await demoOn())) return sampleLayar("night-bingo", now) as BingoLayar;
  const [{ data: groups }, hours] = await Promise.all([listGroupsReal(), bingoHours(now.getTime())]);
  const rows = cells.length
    ? await all((from, to) => db().from("mw_bingo_submissions").select("id,cell_id,group_id,file_key,status,created_at").in("status", ["sah", "ditinjau"])
      .order("created_at", { ascending: false }).order("id").range(from, to))
    : [];
  const sah = rows.filter(row => row.status === "sah");
  const title = new Map(cells.map(cell => [str(cell.id), str(cell.title)]));
  return {
    game: "night-bingo", now: now.toISOString(), sample: false, phase: bingoPhase(hours, now.getTime()),
    startsAt: hours.startsAt, endsAt: hours.endsAt, gate: hours.gate, venue: BINGO_SCHEDULE.venue,
    done: new Set(sah.map(row => `${str(row.group_id)}|${str(row.cell_id)}`)).size, total: cells.length * groups.length,
    waiting: rows.length - sah.length,
    finished: bingoTeams(cells.map(cell => ({ id: str(cell.id) })), groups, sah.map(row => ({ cell_id: str(row.cell_id), group_id: str(row.group_id), status: "sah" }))).filter(team => team.finishedAt !== null).map(team => team.name),
    photos: await newestPhotos(sah, row => str(row.cell_id), row => title.get(str(row.cell_id)) ?? "BNS Bingo Thriller", groups),
  };
}

async function wahanaLayar(now: Date): Promise<WahanaLayar> {
  const rides = first(await db().from("mw_wahana_rides").select("id,name,active,is_reserve").order("sort").limit(200)) ?? [];
  if (!rides.length && (await demoOn())) return sampleLayar("wahana", now) as WahanaLayar;
  const [hours, { data: groups }, rows, slots] = await Promise.all([
    wahanaHours(now.getTime()), listGroupsReal(),
    all((from, to) => db().from("mw_wahana_submissions").select("id,ride_id,group_id,file_key,status,created_at").in("status", ["sah", "ditinjau"])
      .order("created_at", { ascending: false }).order("id").range(from, to)),
    all((from, to) => db().from("mw_wahana_slots").select("id,ride_id,employee_id,expires_at,released_at").is("released_at", null).gt("expires_at", now.toISOString())
      .order("id").range(from, to)),
  ]);
  const sah = rows.filter(row => row.status === "sah");
  const live = slots.filter(row => isLiveSlot({ expires_at: str(row.expires_at), released_at: strOrNull(row.released_at) }, now.getTime()));
  const name = new Map(rides.map(ride => [str(ride.id), str(ride.name)]));
  return {
    game: "wahana", now: now.toISOString(), sample: false,
    phase: hours && bingoPhase(hours, now.getTime()), startsAt: hours?.startsAt ?? null, endsAt: hours?.endsAt ?? null,
    done: new Set(sah.map(row => `${str(row.group_id)}|${str(row.ride_id)}`)).size, waiting: rows.length - sah.length,
    rides: rides.filter(ride => ride.active !== false && ride.is_reserve !== true).length,
    riding: rides.map(ride => ({ id: str(ride.id), name: str(ride.name), people: new Set(live.filter(slot => slot.ride_id === ride.id).map(slot => str(slot.employee_id))).size }))
      .filter(ride => ride.people > 0).sort((a, b) => b.people - a.people),
    photos: await newestPhotos(sah, row => str(row.ride_id), row => name.get(str(row.ride_id)) ?? "Wahana", groups),
  };
}

async function voteLayar(now: Date): Promise<VoteLayar> {
  const { sessions, error } = await readSessions();
  if (error && !mwMissing(error)) mwFail(error, VOTE_MIGRATION);
  if (!sessions.length && (await demoOn())) return sampleLayar("vote", now) as VoteLayar;
  const base = { game: "vote", now: now.toISOString(), sample: false } as const;
  const shown = await shownVoteResult();
  const status = (session: (typeof sessions)[number]) => effectiveStatus(session, now);
  const closed = sessions.filter(session => status(session) === "selesai").sort((a, b) => str(a.closesAt).localeCompare(str(b.closesAt)));
  // The open vote; else the result the panitia shows; else the one closed last; else the next.
  const spill = await spillNow();
  const session = sessions.find(item => status(item) === "dibuka") ?? closed.find(item => item.id === shown) ?? closed[closed.length - 1]
    ?? sessions.find(item => !spillHidesVote({ title: item.title, status: status(item) }, spill));
  if (!session) {
    return { ...base, stage: "kosong", title: "", description: "", session: { index: 0, total: 0 }, options: [], voters: 0, total: 0, teams: [], bod: { done: 0, total: 0 }, closesAt: null, winners: [], turns: false, activeId: null, criteria: [], judges: "semua" };
  }
  const [options, ballots, { data: groups }, jury] = await Promise.all([
    readOptions([session.id]),
    readBallots([session.id]),
    listGroupsReal(),
    juryIds(),
  ]);
  const { turns, criteria, bodWeight, coe } = session.settings;
  // Judged by COE and BOD: both juries as one count, without those whose share is 0.
  const judges = coe ? new Set([...(bodWeight === 0 ? [] : jury), ...(bodWeight === 100 ? [] : await coeIds())]) : jury;
  const state = status(session);
  const groupOf = (label: string) => optionGroup(label, groups);
  // Judged in turns: who has judged the option open now, and its own kelompok is not waited for.
  const active = turns && state === "dibuka" ? options.find(option => option.id === session.activeOptionId) : undefined;
  const voted = new Set(ballots.filter(ballot => !active || ballot.optionId === active.id).map(ballot => ballot.voterId));
  const own = active ? groupOf(active.label) : null;
  // The BOD jury is counted on its own line, as on the panitia's control, also for a juror who is in a kelompok.
  const participants = groups.filter(group => group.number !== own).map(group => ({ ...group, members: group.members.filter(member => !jury.has(member.employeeId)) }));
  const teams = coe || bodWeight === 100 ? [] : teamsOf(participants, id => voted.has(id));
  const stage = state === "dibuka" ? "buka" : state === "menunggu" ? "siap" : session.id === shown ? "hasil" : "tutup";
  const byLabel = new Map(options.map(option => [option.label, option.id]));
  return {
    ...base, stage, title: session.title, description: session.description,
    session: { index: sessions.indexOf(session) + 1, total: sessions.length },
    options: options.map(option => ({ id: option.id, name: option.label, group: groupOf(option.label) })),
    voters: teams.reduce((sum, team) => sum + team.done, 0), total: totalOf(teams), teams,
    bod: !coe && bodWeight === 0 ? { done: 0, total: 0 } : { done: [...judges].filter(id => voted.has(id)).length, total: judges.size },
    closesAt: session.closesAt,
    winners: stage === "hasil" ? topThree(options, ballots, session.settings).flatMap(label => byLabel.get(label) ?? []) : [],
    turns, activeId: active?.id ?? null, criteria: coe ? [] : shares(criteria).map(({ label, weight }) => ({ label, weight })), judges: coe ? "juri" : bodWeight === 100 ? "bod" : bodWeight === 0 ? "peserta" : "semua",
  };
}

const READERS: Record<LayarGame, (now: Date) => Promise<LayarView>> = {
  "guess-the-spot": gtsLayar, karaoke: karaokeLayar, "night-bingo": bingoLayar, wahana: wahanaLayar, vote: voteLayar,
};

const CACHE_MS = 3_000;
/** Karaoke's faces and shuffle follow the room: a fresh read more often, still one for every screen together. */
const KARAOKE_CACHE_MS = 1_500;
const shared = new Map<LayarGame | "karaoke-hp", { at: number; view: Promise<LayarView> }>();
/** Tests start from an empty share. */
export const clearLayarCache = () => shared.clear();

/** One game's live view, read at most once every few seconds; `now` is always this moment, so a countdown stays exact. */
export const layarView = (game: LayarGame, now = new Date()): Promise<LayarView> => sharedView(game, game, READERS[game], now);
/** The same for the participants' phones: Karaoke keeps the wheel and the podium to the stage screen first. */
export const liveView = (game: LayarGame, now = new Date()): Promise<LayarView> =>
  (game === "karaoke" ? sharedView("karaoke-hp", game, at => karaokeLayar(at, true), now) : layarView(game, now));

async function sharedView(key: LayarGame | "karaoke-hp", game: LayarGame, read: (now: Date) => Promise<LayarView>, now: Date): Promise<LayarView> {
  let entry = shared.get(key);
  if (!entry || now.getTime() - entry.at >= (game === "karaoke" ? KARAOKE_CACHE_MS : CACHE_MS) || now.getTime() < entry.at) {
    entry = { at: now.getTime(), view: read(now) };
    shared.set(key, entry);
    const mine = entry;
    entry.view.catch(() => { if (shared.get(key) === mine) shared.delete(key); });
  }
  return { ...(await entry.view), now: now.toISOString() };
}

/* ── The links ────────────────────────────────────────────────────────────────────────────────── */

function keyFor(version: number): string | null {
  const secret = praWamSecret();
  return secret ? `layar_${createHmac("sha256", secret).update(`mw-layar\0${version}`).digest("base64url")}` : null;
}
const sameText = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

/** The key opens the big screens now: right, not replaced, and WAM 2026 is on. */
async function layarOpen(key: string): Promise<boolean> {
  if (!/^layar_[A-Za-z0-9_-]{43}$/.test(key) || !isSupabaseConfigured()) return false;
  const settings = await mainWamSettingsState();
  const expected = keyFor(settings.moduleConfig.layar?.versi ?? 0);
  return settings.mode !== "pra" && !!expected && sameText(key, expected);
}

/** A big screen's view with the kelompok's photos, or null: a wrong or replaced key, an unknown game, or WAM 2026 switched off. */
export async function layarScreen(key: string, game: string): Promise<TvView | null> {
  if (!isTvScreen(game) || !(await layarOpen(key))) return null;
  const [view, teamPhotos, closing] = await Promise.all([
    isLayarGame(game) ? layarView(game) : awardLayar(), teamPhotoUrls((group, version) => layarTeamPhotoApi(key, group.number, version)),
    // Without its recap the screen still shows the game.
    isRecapGame(game) ? recapForTv(game).catch(() => null) : null,
  ]);
  // The phones follow the wheel and the podium only once a screen has them.
  if (view.game === "karaoke" && view.orderTold) await noteStageOrder(view.orderTold).catch(() => undefined);
  if (view.game === "karaoke" && view.podium) await noteStagePodium(view.podium).catch(() => undefined);
  else if (view.game === "karaoke" && view.favorit) await noteStageFavorit(view.favorit).catch(() => undefined);
  return { ...withVoterPhotos(view, key), teamPhotos, ...(closing && { closing }) };
}

/** The app's own photo addresses ask for a sign-in, which a big screen does not have: the same photos through its key. */
function withVoterPhotos(view: TvView, key: string): TvView {
  if (view.game !== "karaoke") return view;
  return { ...view, voters: view.voters.map(voter => ({ ...voter, photo: voter.photo && layarVoterPhotoApi(key, voter.id, new URLSearchParams(voter.photo.split("?")[1]).get("v") ?? undefined) })) };
}

/** How long a screen keeps the redirect: less than the storage address behind it lasts. */
export const VOTER_PHOTO_CACHE = "private, max-age=3600";
/** The storage address of someone's profile photo for a big screen, or null with a wrong key; without a photo a 404. */
export async function layarVoterPhoto(key: string, employeeId: string): Promise<string | null> {
  return (await layarOpen(key)) ? photoViewUrl(employeeId) : null;
}

/** The storage address of a kelompok's photo for a big screen, or null (same key as the screen itself). */
export async function layarTeamPhoto(key: string, number: number): Promise<string | null> {
  return (await layarOpen(key)) ? teamPhotoAddressOf(number) : null;
}

const linksFor = (version: number): LayarLink[] => {
  const key = keyFor(version);
  return key ? LAYAR_GAMES.map(game => ({ game, title: LAYAR_TITLES[game], path: layarPath(key, game) })) : [];
};

/** Admin, Game dan WLM: each game's TV link (none while the server has no secret). */
export async function layarLinks(): Promise<LayarLink[]> {
  return linksFor((await mainWamSettingsState()).moduleConfig.layar?.versi ?? 0);
}

/** Admin, Moderasi & Acara: the address of Award Night's screen (null while the server has no secret). Its key is the games' key. */
export async function awardScreenPath(): Promise<string | null> {
  const key = keyFor((await mainWamSettingsState()).moduleConfig.layar?.versi ?? 0);
  return key ? layarPath(key, AWARD_SCREEN) : null;
}

/** New links for every game; the old ones stop at once. */
export async function replaceLayarLinks(): Promise<LayarLink[]> {
  if (!praWamSecret()) throw new ServiceError(503, "Tautan layar belum bisa dibuat. Hubungi tim CoE.");
  const { moduleConfig } = await mainWamSettingsState();
  const versi = (moduleConfig.layar?.versi ?? 0) + 1;
  await writeSettingsColumns({ module_config: { ...moduleConfig, layar: { voteHasil: null, live: [], ...moduleConfig.layar, versi } } });
  return linksFor(versi);
}

/* ── Lihat live on the participants' phones ───────────────────────────────────────────────────── */

/** The games whose Lihat live the panitia switched on. */
export async function liveGames(): Promise<LayarGame[]> {
  return (await mainWamSettingsState()).moduleConfig.layar?.live ?? [];
}

/** Whether this person may open a game's Lihat live: once it is switched on and the game is not locked, and whoever runs the game always. */
export async function mayWatchLive(context: MainWamContext, game: LayarGame): Promise<boolean> {
  return moduleAllows(context.viewer, "lapangan", context.settings.modules) || ((await liveGames()).includes(game) && !(await lockOf(context.settings, game, context.viewer)).guide);
}

/** The panitia's switch of one game; the other games stay as they are. */
export async function setLiveGame(game: LayarGame, on: boolean): Promise<LayarGame[]> {
  const { moduleConfig } = await mainWamSettingsState();
  const before = moduleConfig.layar?.live ?? [];
  const live = LAYAR_GAMES.filter(key => (key === game ? on : before.includes(key)));
  await writeSettingsColumns({ module_config: { ...moduleConfig, layar: { versi: 0, voteHasil: null, ...moduleConfig.layar, live } } });
  return live;
}
