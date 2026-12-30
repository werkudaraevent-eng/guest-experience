import "server-only";
import { after } from "next/server";
import { BINGO_LINE_POINTS, bingoTeams, countBingoLines } from "@/lib/main-wam/bingo";
import { gtsSessionOpen } from "@/lib/main-wam/gts";
import { hiddenPractice, practising, type PracticeGame } from "@/lib/main-wam/latihan";
import { withRounds, podiumRanking } from "@/lib/main-wam/karaoke";
import { olympicsDone, olympicsResults } from "@/lib/main-wam/nilai";
import {
  hasRecapTv, karaokeValue, mcLine, phonesFrom, photoGameDoor, pointsFact, pressInForce, RECAP_GAMES, RECAP_TITLES, recapBlocked, recapHeadline, recapNote,
  type RecapBoard, type RecapCheck, type RecapDoor, type RecapFact, type RecapGame, type RecapPress, type RecapSum, type RecapTeam, type RecapTile, type RecapTv, type RecapView,
} from "@/lib/main-wam/rekap";
import { sampleRecapBoard } from "@/lib/main-wam/rekap-sample";
import type { MwGroup } from "@/lib/main-wam/types";
import { mainWamPath } from "@/lib/routes";
import { ServiceError } from "../config";
import { databaseError } from "../http";
import { readAllPages } from "../postgrest";
import { isR2Configured, presignDownload } from "../r2";
import { sharedRead } from "../shared-read";
import { createPrivilegedClient } from "../supabase/admin";
import { bingoHours, wahanaHours } from "./bingo-jam";
import { demoOn } from "./demo";
import { mwFail, mwMissing, type DbError } from "./errors";
import type { MainWamContext } from "./gate";
import { karaokeResultPoints, karaokeStage, karaokeToldAt } from "./karaoke";
import { groupStandings, practiceStandings } from "./klasemen";
import { readPractices } from "./latihan";
import { readOlympics } from "./nilai";
import { trySendMainWamNote } from "./notes";
import { listGroupsReal } from "./read";
import { mainWamSettingsState } from "./settings";

/*
 * The end of each game on the server (rules and words: src/lib/main-wam/rekap.ts). Nothing is saved but the panitia's
 * press and the moment a big screen first read it, two rows of pw_settings per game, no migration: the recap itself is
 * read from what the games keep, so a photo approved later is in it too. The press counts only for the closing it
 * followed (pressInForce), so opening a game again takes its recap away by itself.
 */

type Row = Record<string, unknown>;
type Pages = Parameters<typeof readAllPages<Row>>[0];
const db = () => createPrivilegedClient();
const str = (value: unknown) => (typeof value === "string" ? value : "");
const num = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? value : 0);

/** The rows of a query; none before its table's migration. */
function rowsOf(result: { data: unknown; error: unknown }): Row[] {
  if (result.error && !mwMissing(result.error as DbError)) mwFail(result.error as DbError);
  return result.error ? [] : ((result.data ?? []) as Row[]);
}
const all = async (page: Pages): Promise<Row[]> => rowsOf(await readAllPages<Row>(page));

/* ── The press ────────────────────────────────────────────────────────────────────────────────── */

/** pw_settings takes a key of a-z, 0-9 and _ only. */
const pressKey = (game: RecapGame) => `mwr_${game.replaceAll("-", "_")}`;
const tvKey = (game: RecapGame) => `${pressKey(game)}_tv`;

async function readPresses(): Promise<Map<RecapGame, RecapPress>> {
  const { data, error } = await db().from("pw_settings").select("key,value").in("key", RECAP_GAMES.flatMap(game => [pressKey(game), tvKey(game)]));
  if (error) databaseError(error);
  const saved = new Map(((data ?? []) as Row[]).map(row => [str(row.key), (row.value ?? {}) as Row]));
  // A press of mode uji counts only there: Gelanggang Nusantara has no closing time, so a rehearsal would tell the real recap by itself.
  // One of a practice counts while that lasts, and is wiped with it.
  const settings = saved.size > 0 ? await mainWamSettingsState() : null, uji = settings?.mode === "uji";
  return new Map(RECAP_GAMES.flatMap(game => {
    const press = saved.get(pressKey(game)), at = str(press?.at), tv = saved.get(tvKey(game));
    return Number.isFinite(Date.parse(at)) && (uji || press?.mode === "semua" || (press?.mode === "latihan" && !!settings && practising(settings, game))) ? [[game, { at, seenAt: str(tv?.press) === at ? str(tv?.at) || null : null }] as const] : [];
  }));
}
const saveSetting = async (key: string, value: Row, at: string) => {
  const { error } = await db().from("pw_settings").upsert({ key, value, updated_at: at }, { onConflict: "key" });
  if (error) databaseError(error);
};

/* ── When each game is over ───────────────────────────────────────────────────────────────────── */

async function gtsDoor(now: number): Promise<RecapDoor> {
  const sessions = rowsOf(await db().from("mw_gts_sessions").select("status,opens_at,closes_at").limit(50));
  if (sessions.some(row => gtsSessionOpen({ status: str(row.status), opensAt: str(row.opens_at) || null, closesAt: str(row.closes_at) || null }, new Date(now)))) return { phase: "jalan", closedAt: null };
  const closed = sessions.filter(row => str(row.status) !== "belum");
  return closed.length ? { phase: "selesai", closedAt: closed.map(row => str(row.closes_at)).sort().at(-1) || null } : { phase: "belum", closedAt: null };
}

async function karaokeDoor(): Promise<RecapDoor> {
  const told = await karaokeToldAt();
  if (told) return { phase: "selesai", closedAt: told };
  const sung = rowsOf(await db().from("mw_karaoke_battles").select("status").limit(200)).some(row => str(row.status) !== "menunggu");
  return { phase: sung ? "jalan" : "belum", closedAt: null };
}
async function olympicsDoor(): Promise<RecapDoor> {
  const { sports } = await readOlympics();
  return { phase: olympicsDone(sports) ? "selesai" : sports.some(sport => sport.winners.some(Boolean)) ? "jalan" : "belum", closedAt: null };
}

/** Whether a game is over, and since when. BNS and Jatim Park follow the rundown: in mode uji and in a practice their recap can be tried before the day. */
async function doorOf(game: RecapGame, now: number): Promise<RecapDoor> {
  if (game === "guess-the-spot") return gtsDoor(now);
  if (game === "karaoke") return karaokeDoor();
  if (game === "olympics") return olympicsDoor();
  const door = photoGameDoor(game === "wahana" ? await wahanaHours(now) : await bingoHours(now), now);
  if (door.phase !== "belum") return door;
  const settings = await mainWamSettingsState();
  return settings.mode === "uji" || practising(settings, game, now) ? { phase: "selesai", closedAt: null, rehearsal: true } : door;
}

/** The recaps told to the room and still in force, the same for everyone: only a game with a press is asked whether it is still closed. */
const toldNow = sharedRead(async (): Promise<Map<RecapGame, RecapPress>> => {
  const presses = [...(await readPresses())];
  const kept = await Promise.all(presses.map(async ([game, press]) => [game, pressInForce(press, await doorOf(game, Date.now()))] as const));
  return new Map(kept.flatMap(([game, press]) => (press ? [[game, press] as const] : [])));
}, 2_000);

/** The games whose recap this person's phone may show now, with when it was told; one of a practice only to the penguji. A read that fails shows none. */
export async function recapsOnPhones(context: MainWamContext, now = Date.now()): Promise<Map<RecapGame, string>> {
  try {
    const told = [...(await toldNow())].filter(([game, press]) => now >= phonesFrom(game, press));
    if (!told.length) return new Map();
    // Read now: settings a few seconds old may not know of the practice yet that this recap comes from.
    const settings = context.viewer.tester ? context.settings : await mainWamSettingsState();
    return new Map(told.flatMap(([game, press]) => (hiddenPractice({ ...context, settings }, game) ? [] : [[game, press.at] as const])));
  } catch { return new Map(); }
}

/** A closing longer ago than this is no longer waiting: a rehearsal of days before, or a game nobody told. */
const REMIND_MS = 36 * 3_600_000;
/** Games that are over and whose recap nobody has told yet, for the hub of whoever runs the event. */
export async function recapsWaiting(now = Date.now()): Promise<RecapGame[]> {
  const presses = await readPresses();
  const waiting = await Promise.all(RECAP_GAMES.map(async game => {
    const door = await doorOf(game, now);
    return door.phase === "selesai" && !door.rehearsal && !pressInForce(presses.get(game) ?? null, door) && (!door.closedAt || now - Date.parse(door.closedAt) < REMIND_MS);
  }));
  return RECAP_GAMES.filter((_, i) => waiting[i]);
}

/* ── What each kelompok did ───────────────────────────────────────────────────────────────────── */

type Result = { teams: RecapTeam[]; sum: RecapSum; checks: RecapCheck[]; ranking?: RecapView["ranking"]; favorit?: string | null };
const RESULT_WAIT = "Foto menunggu dicek";

const photoOf = async (key: string): Promise<string | null> => (key && isR2Configured() ? presignDownload(key, { seconds: 3600 }).catch(() => null) : null);
const tileOf = async (row: Row, title: string): Promise<RecapTile> => ({ id: str(row.id), title, state: row.status === "sah" ? "sah" : "dicek", photo: await photoOf(str(row.file_key)) });
const waitingCheck = (teams: readonly RecapTeam[]): RecapCheck => {
  const count = teams.reduce((sum, team) => sum + team.waiting, 0);
  return { label: RESULT_WAIT, value: count ? `${count} foto` : "Tidak ada", wait: count > 0 };
};
const pointsBy = async (key: "gts" | "bingo" | "wahana", game: PracticeGame): Promise<Map<string, number>> => new Map((await ((await readPractices())[game] ? practiceStandings() : groupStandings())).map(group => [group.id, group.scores[key]]));
/** Photos of rides outside the list, approved or waiting; none before their migration. */
const freePhotos = (venue: "bns" | "jtp1") => all((from, to) => db().from("mw_free_photos").select("id,ride_name,group_id,file_key,status,created_at").eq("venue", venue).in("status", ["sah", "ditinjau"]).order("created_at").order("id").range(from, to));
const waits = (rows: readonly Row[]) => rows.filter(row => row.status !== "sah").length;

async function bingoResult(groups: readonly MwGroup[]): Promise<Result> {
  const [cellsR, subs, free, points] = await Promise.all([
    db().from("mw_bingo_cells").select("id,title,row_idx,col_idx").order("row_idx").order("col_idx").limit(16),
    all((from, to) => db().from("mw_bingo_submissions").select("id,cell_id,group_id,file_key,status,reviewed_at,created_at").in("status", ["sah", "ditinjau"]).order("created_at", { ascending: false }).order("id").range(from, to)),
    freePhotos("bns"), pointsBy("bingo", "night-bingo"),
  ]);
  const cells = rowsOf(cellsR).map(row => ({ id: str(row.id), title: str(row.title), row: num(row.row_idx), col: num(row.col_idx) }));
  const progress = bingoTeams(cells, groups, subs.map(row => ({ cell_id: str(row.cell_id), group_id: str(row.group_id), status: str(row.status), reviewed_at: str(row.reviewed_at) || null, created_at: str(row.created_at) })));
  const teams = await Promise.all(groups.map(async (group): Promise<RecapTeam> => {
    const own = subs.filter(row => row.group_id === group.id && cells.some(cell => cell.id === row.cell_id)), extra = free.filter(row => row.group_id === group.id);
    // A square shows its approved photo, else the one that waits.
    const tiles = await Promise.all(cells.map(async (cell): Promise<RecapTile> => {
      const row = own.find(item => item.cell_id === cell.id && item.status === "sah") ?? own.find(item => item.cell_id === cell.id);
      return row ? tileOf(row, cell.title) : { id: cell.id, title: cell.title, state: "kosong", photo: null };
    }));
    const { done, total, finishedAt } = progress.find(team => team.number === group.number)!;
    const lines = countBingoLines(cells.map((cell, i) => ({ row: cell.row, col: cell.col, status: tiles[i].state === "sah" ? "sah" as const : "kosong" as const })));
    const rides = extra.filter(row => row.status === "sah").length;
    return {
      number: group.number, name: group.name, headline: `${done} dari ${total} misi sah`, short: `${done} dari ${total} misi`, finishedAt: finishedAt || null, waiting: waits(own) + waits(extra),
      facts: [{ label: "Garis jadi", value: lines ? `${lines} (+${(lines * BINGO_LINE_POINTS).toLocaleString("id-ID")} poin)` : "Belum ada" }, ...(rides ? [{ label: "Wahana lain", value: `${rides}` }] : []), pointsFact("Poin kelompok", points.get(group.id) ?? 0)],
      tiles: [...tiles, ...(await Promise.all(extra.map(row => tileOf(row, str(row.ride_name)))))],
    };
  }));
  const total = progress.reduce((sum, team) => sum + team.done, 0), finished = progress.filter(team => team.finishedAt !== null).length;
  return { teams, sum: { teams: groups.length, total, finished }, checks: [waitingCheck(teams), { label: "Kelompok selesai semua misi", value: `${finished} dari ${groups.length}`, wait: false }] };
}

async function wahanaResult(groups: readonly MwGroup[]): Promise<Result> {
  const [ridesR, subs, free, points] = await Promise.all([
    db().from("mw_wahana_rides").select("id,name").limit(200),
    all((from, to) => db().from("mw_wahana_submissions").select("id,ride_id,group_id,file_key,status,created_at").in("status", ["sah", "ditinjau"]).order("created_at").order("id").range(from, to)),
    freePhotos("jtp1"), pointsBy("wahana", "wahana"),
  ]);
  const name = new Map(rowsOf(ridesR).map(row => [str(row.id), str(row.name)]));
  let total = 0;
  const teams = await Promise.all(groups.map(async (group): Promise<RecapTeam> => {
    const own = subs.filter(row => row.group_id === group.id), extra = free.filter(row => row.group_id === group.id);
    const sah = [...own, ...extra].filter(row => row.status === "sah");
    const rides = new Set(sah.map(row => str(row.ride_id) || str(row.ride_name).toLowerCase())).size;
    total += rides;
    return {
      number: group.number, name: group.name, headline: `${rides} wahana sah`, short: `${rides} wahana`, finishedAt: null, waiting: waits(own) + waits(extra),
      facts: [{ label: "Foto disetujui", value: `${sah.length}` }, pointsFact("Poin kelompok", points.get(group.id) ?? 0)],
      tiles: await Promise.all([...own, ...extra].map(row => tileOf(row, name.get(str(row.ride_id)) ?? (str(row.ride_name) || "Wahana")))),
    };
  }));
  return { teams, sum: { teams: groups.length, total }, checks: [waitingCheck(teams)] };
}

async function gtsResult(groups: readonly MwGroup[]): Promise<Result> {
  const [sessionsR, attempts, points] = await Promise.all([
    db().from("mw_gts_sessions").select("id,title,status").order("sort").limit(50),
    all((from, to) => db().from("mw_gts_attempts").select("id,employee_id,group_id").not("guessed_spot", "is", null).order("id").range(from, to)), pointsBy("gts", "guess-the-spot"),
  ]);
  const teams = groups.map((group): RecapTeam => {
    const own = attempts.filter(row => row.group_id === group.id), players = new Set(own.map(row => str(row.employee_id))).size;
    return {
      number: group.number, name: group.name, headline: `${players} dari ${group.members.length} orang ikut main`, short: `${players} dari ${group.members.length} orang`, finishedAt: null, waiting: 0, tiles: [],
      facts: [{ label: "Tebakan masuk", value: own.length.toLocaleString("id-ID") }, pointsFact("Poin kelompok", points.get(group.id) ?? 0)],
    };
  });
  const unopened = rowsOf(sessionsR).filter(row => str(row.status) === "belum").map(row => str(row.title));
  return {
    teams, sum: { teams: groups.length, total: attempts.filter(row => groups.some(group => group.id === row.group_id)).length },
    checks: [{ label: "Tebakan masuk", value: attempts.length.toLocaleString("id-ID"), wait: false }, ...(unopened.length ? [{ label: "Belum pernah dibuka", value: unopened.join(", "), wait: false }] : [])],
  };
}

/** Karaoke's ranking stays empty until the podium told it to the end. */
async function karaokeResult(groups: readonly MwGroup[]): Promise<Result> {
  const [told, stage] = await Promise.all([karaokeToldAt(), karaokeStage(true)]);
  const turns = withRounds(stage.turns), rounds = Math.max(1, ...turns.map(turn => turn.round));
  const { error, points } = told ? await karaokeResultPoints() : { error: null, points: new Map<string, number>() };
  if (error) mwFail(error);
  const ranking = told ? podiumRanking(groups, points) : [];
  const winners = stage.favorit?.winners.map(team => team.name) ?? [];
  const teams = groups.map((group): RecapTeam => {
    const place = ranking.find(row => row.id === group.id), sung = turns.filter(turn => turn.groupId === group.id && turn.status === "selesai").length;
    const facts: RecapFact[] = [{ label: "Tampil", value: `${sung} kali` }, ...(place ? [{ label: "Nilai", value: karaokeValue(place.percent) }] : []), ...(winners.includes(group.name) ? [{ label: "Penghargaan", value: "Penampilan Favorit" }] : [])];
    const headline = place ? `Peringkat ${place.rank} dari ${groups.length}` : `${sung} kali tampil`;
    return { number: group.number, name: group.name, headline, short: place ? `Peringkat ${place.rank}` : headline, finishedAt: null, waiting: 0, facts, tiles: [] };
  });
  return {
    teams, sum: { teams: groups.length, total: groups.length, rounds },
    checks: [
      { label: "Podium", value: told ? "Sudah diumumkan" : "Belum sampai juara", wait: !told },
      { label: "Penampilan Favorit", value: winners.length ? winners.join(", ") : "Belum diumumkan", wait: false },
    ],
    ranking: ranking.map(row => { const group = groups.find(item => item.id === row.id)!; return { number: group.number, name: group.name, rank: row.rank, value: karaokeValue(row.percent) }; }),
    favorit: winners.join(", ") || null,
  };
}

async function olympicsResult(groups: readonly MwGroup[]): Promise<Result> {
  const { sports } = await readOlympics();
  const { table, sports: played } = olympicsResults(groups.map(({ id, number, name }) => ({ id, number, name })), sports);
  const done = played.filter(sport => sport.winners.every(Boolean)).length;
  const teams = groups.map((group): RecapTeam => {
    const row = table.find(item => item.id === group.id);
    const facts = played.flatMap((sport): RecapFact[] => { const at = sport.winners.findIndex(team => team?.id === group.id); return at < 0 ? [] : [{ label: sport.name, value: `Juara ${at + 1}` }]; });
    const headline = row?.place ? `Juara umum ${row.place}` : `${row?.total ?? 0} medali`;
    return { number: group.number, name: group.name, headline, short: `${row?.total ?? 0} medali`, finishedAt: null, waiting: 0, facts, tiles: [] };
  });
  return {
    teams, sum: { teams: groups.length, total: played.length }, checks: [{ label: "Cabang yang juaranya lengkap", value: `${done} dari ${played.length}`, wait: done < played.length }],
    ranking: table.map(row => ({ number: row.number, name: row.name, rank: row.place, value: `${row.total} medali` })),
  };
}

const RESULTS: Record<RecapGame, (groups: readonly MwGroup[]) => Promise<Result>> = {
  "guess-the-spot": gtsResult, "night-bingo": bingoResult, karaoke: karaokeResult, wahana: wahanaResult, olympics: olympicsResult,
};
const byNumber = (groups: readonly MwGroup[]) => [...groups].sort((a, b) => a.number - b.number);
/** Everyone's phone asks for the same recap within a minute of the notification: one read for all of them. */
const shared = Object.fromEntries(RECAP_GAMES.map(game => [game, sharedRead(async () => RESULTS[game](byNumber((await listGroupsReal()).data)), 10_000)])) as Record<RecapGame, ReturnType<typeof sharedRead<Result>>>;

/* ── Panitia ──────────────────────────────────────────────────────────────────────────────────── */

/** Every kelompok's result with its photos, during the game and after it, and whether it can be announced. */
export async function recapBoard(game: RecapGame, now = Date.now()): Promise<RecapBoard> {
  const groups = byNumber((await listGroupsReal()).data);
  if (!groups.length && (await demoOn())) return sampleRecapBoard(game, "selesai");
  const [door, presses, result] = await Promise.all([doorOf(game, now), readPresses(), RESULTS[game](groups)]);
  const press = pressInForce(presses.get(game) ?? null, door);
  return {
    game, phase: door.phase, closedAt: door.closedAt, rehearsal: !!door.rehearsal, sample: false, checks: result.checks, blocked: recapBlocked(game, door.phase, result.checks), mc: mcLine(game, result.sum), teams: result.teams,
    told: press && { at: press.at, onTv: !!press.seenAt, phonesAt: new Date(phonesFrom(game, press)).toISOString() },
  };
}

const clearShared = (game: RecapGame) => { toldNow.clear(); shared[game].clear(); };
const pause = (ms: number) => new Promise<void>(resolve => { setTimeout(resolve, ms); });

/** The phones' news, once they may show it: a big screen has had it for 5 seconds, or there is none. Not when it was taken back meanwhile. */
export async function tellPhones(game: RecapGame, at: string, wait: (ms: number) => Promise<void> = pause): Promise<void> {
  for (;;) {
    const press = (await readPresses()).get(game);
    if (press?.at !== at) return;
    const left = phonesFrom(game, press) - Date.now();
    if (left <= 0) break;
    await wait(Math.min(left, 2_000));
  }
  await trySendMainWamNote({ kind: "kuis", ...recapNote(game), to: { audience: { type: "semua" } }, link: mainWamPath.gameRecap(game), by: null, tag: `rekap-${game}`, pushTtl: 3600 });
}

/** Umumkan rekap. A second press while it is told changes nothing, so nobody hears it twice. */
export async function announceRecap(game: RecapGame, by: string, now = new Date()): Promise<RecapBoard> {
  const board = await recapBoard(game, now.getTime());
  if (board.told || board.sample) return board;
  if (board.blocked) throw new ServiceError(409, board.blocked);
  const at = now.toISOString();
  const settings = await mainWamSettingsState();
  await saveSetting(pressKey(game), { at, by, mode: practising(settings, game) ? "latihan" : settings.mode }, at);
  clearShared(game);
  const tell = () => tellPhones(game, at).catch(() => undefined);
  try { after(tell); } catch { await tell(); }
  return recapBoard(game, now.getTime());
}

/** Tarik kembali: the TV and the phones go back to the closed game. A notification already sent stays, and its page says to wait. */
export async function withdrawRecap(game: RecapGame, now = Date.now()): Promise<RecapBoard> {
  const { error } = await db().from("pw_settings").delete().in("key", [pressKey(game), tvKey(game)]);
  if (error) databaseError(error);
  clearShared(game);
  return recapBoard(game, now);
}

/* ── Big screen and phones ────────────────────────────────────────────────────────────────────── */

/** What the big screen shows once it is told, or null; the first screen that reads it lets the phones follow. */
export async function recapForTv(game: RecapGame, now = new Date()): Promise<RecapTv | null> {
  if (!hasRecapTv(game)) return null;
  const press = (await toldNow()).get(game);
  if (!press) return null;
  const { teams, sum } = await shared[game]();
  if (!press.seenAt) await saveSetting(tvKey(game), { press: press.at, at: now.toISOString() }, now.toISOString()).then(() => toldNow.clear(), () => undefined);
  return {
    at: press.at, title: RECAP_TITLES[game], headline: recapHeadline(game, sum),
    teams: teams.map(team => { const tile = team.tiles.find(item => item.state === "sah" && item.photo); return { number: team.number, name: team.name, photo: tile ? { id: tile.id, url: tile.photo! } : null }; }),
  };
}

/** The recap for this person, with their own kelompok; null while the phones have to wait. */
export async function recapView(context: MainWamContext, game: RecapGame, now = Date.now()): Promise<RecapView | null> {
  if (!(await recapsOnPhones(context, now)).has(game)) return null;
  const [{ teams, sum, ranking, favorit }, own] = await Promise.all([shared[game](), game === "guess-the-spot" ? ownGuesses(context.viewer.id) : []]);
  return { game, title: RECAP_TITLES[game], headline: recapHeadline(game, sum), team: teams.find(team => team.number === context.viewer.group?.number) ?? null, mine: own, ranking: ranking ?? [], favorit: favorit ?? null };
}

/** Games on Board is played alone: how this person did in each of its games. */
async function ownGuesses(employeeId: string): Promise<RecapFact[]> {
  const [sessionsR, attemptsR] = await Promise.all([
    db().from("mw_gts_sessions").select("id,title").order("sort").limit(50),
    db().from("mw_gts_attempts").select("session_id,points").eq("employee_id", employeeId).not("guessed_spot", "is", null).limit(100),
  ]);
  const attempts = rowsOf(attemptsR);
  return rowsOf(sessionsR).flatMap((session): RecapFact[] => {
    const own = attempts.filter(row => row.session_id === session.id);
    return own.length ? [{ label: str(session.title), value: `${own.length} tebakan, ${own.reduce((sum, row) => sum + num(row.points), 0).toLocaleString("id-ID")} poin` }] : [];
  });
}
