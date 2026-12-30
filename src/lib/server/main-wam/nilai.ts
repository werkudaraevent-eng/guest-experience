import "server-only";
import { createHash } from "node:crypto";
import {
  boutKey, MANUAL_KEYS, MANUAL_REASON, NO_WINNERS, olympicsResults, parseOlympics, poolsKey, resultKey, SETUP_KEY,
  type BoutInput, type ManualBoard, type ManualInput, type ManualKey, type OlympicsBoard, type OlympicsResults, type PoolsInput, type ResultInput, type ScoreGroup, type SetupInput,
} from "@/lib/main-wam/nilai";
import { countedWinners, expectedTeams, finishProblem, isSetSlot, MARK_MAX, poolsOpen, rulesOf, SLOTS, type Bout, type Rules, type SportPlay } from "@/lib/main-wam/lomba";
import { EVENT_NAME } from "@/lib/main-wam/olympics-session";
import { isWorkshop } from "@/lib/main-wam/spill";
import { ServiceError } from "../config";
import { databaseError } from "../http";
import { sharedRead } from "../shared-read";
import { createPrivilegedClient } from "../supabase/admin";
import { mwFail, type DbError } from "./errors";
import type { MainWamContext } from "./gate";
import { awardState } from "./kunci-skor";
import { allSessionsReal, listGroupsReal } from "./read";

/*
 * Points given by hand (src/lib/main-wam/nilai.ts), kept without a migration. Gelanggang Nusantara (WAM Olympics in the code): rows of pw_settings, one per
 * sport and one per match, so phones at different courts never overwrite each other; the juara umum are counted when read, never saved.
 * Nilai manual: a row of mw_group_point_adjustments per kelompok, under an id made from what it is for, so saving twice
 * never counts twice.
 */

const TABLE = "mw_group_point_adjustments";
const db = () => createPrivilegedClient();

/** The sports, their juara and the points, as saved. */
export async function readOlympics(): Promise<Pick<OlympicsBoard, "points" | "sports">> {
  const { data, error } = await db().from("pw_settings").select("key,value").like("key", "mwo_%").limit(100);
  if (error) databaseError(error);
  return parseOlympics((data ?? []) as { key: string; value: unknown }[]);
}

const scoreGroups = async (): Promise<ScoreGroup[]> => (await listGroupsReal()).data.map(({ id, number, name }) => ({ id, number, name }));

/** Locked scores stay as they are on every screen, so a change here would only look saved. */
async function requireUnlocked(): Promise<void> {
  if ((await awardState()).lock) throw new ServiceError(409, "Skor sudah dikunci di Admin. Buka kuncinya dulu untuk mengubah nilai.");
}

/* ── WAM Olympics ─────────────────────────────────────────────────────────────────────────────── */

async function saveSetting(key: string, value: unknown, now: Date): Promise<void> {
  const { error } = await db().from("pw_settings").upsert({ key, value, updated_at: now.toISOString() }, { onConflict: "key" });
  if (error) databaseError(error);
  everyone.clear();
}

export async function olympicsBoard(): Promise<OlympicsBoard> {
  const [groups, saved, { lock }, typed] = await Promise.all([scoreGroups(), readOlympics(), awardState(), manualRows()]);
  return { groups, ...saved, manual: typed.some(row => row.reason === MANUAL_REASON.olympics), locked: !!lock, now: Date.now() };
}

/** A court full of phones follows the score, so they share one read (shared-read.ts), for a shorter while than other facts: this one is live. */
const everyone = sharedRead(async (): Promise<OlympicsResults> => {
  const [groups, { sports }] = await Promise.all([scoreGroups(), readOlympics()]);
  return olympicsResults(groups, sports);
}, 2_000);
/** For everyone: the medals, the matches and who won each sport, never the Klasemen points. */
export const olympicsForAll = async (): Promise<OlympicsResults> => ({ ...await everyone(), now: Date.now() });

function sportOf(sports: OlympicsBoard["sports"], sportId: string) {
  const sport = sports.find(item => item.id === sportId);
  if (!sport) throw new ServiceError(404, "Cabang ini sudah dihapus. Muat ulang halaman.");
  return { sport, play: sport.play ?? { pools: null, bouts: {} } as SportPlay };
}

/** The juara of one sport, in place of what was there. */
export async function saveOlympicsResult({ viewer }: MainWamContext, { sportId, winners }: ResultInput, now: Date): Promise<OlympicsBoard> {
  await requireUnlocked();
  const [groups, { sports }] = await Promise.all([scoreGroups(), readOlympics()]);
  const { sport, play } = sportOf(sports, sportId);
  if (winners.some(id => id && !groups.some(group => group.id === id))) throw new ServiceError(404, "Kelompok tidak ditemukan. Muat ulang halaman.");
  // The same as the matches say: nothing by hand, so a corrected score still changes the juara.
  const counted = countedWinners(rulesOf(sport), play);
  const same = winners.every((id, at) => id === counted[at]);
  await saveSetting(resultKey(sportId), { winners: same ? NO_WINNERS : winners, by: viewer.id, at: now.toISOString() }, now);
  return olympicsBoard();
}

/** The sports and the points of juara umum 1 to 3. A removed sport no longer counts. */
export async function saveOlympicsSetup(input: SetupInput, now: Date): Promise<OlympicsBoard> {
  await requireUnlocked();
  await saveSetting(SETUP_KEY, input, now);
  return olympicsBoard();
}

/* ── The matches ──────────────────────────────────────────────────────────────────────────────── */

const played = (sport: OlympicsBoard["sports"][number]): Rules => {
  const rules = rulesOf(sport);
  if (!rules) throw new ServiceError(404, "Cabang ini tidak punya pencatat skor. Isi juaranya saja.");
  return rules;
};

/** Who is in which pool, until the first match begins. */
export async function savePools({ viewer }: MainWamContext, { sportId, pools }: PoolsInput, now: Date): Promise<OlympicsBoard> {
  await requireUnlocked();
  const [groups, { sports }] = await Promise.all([scoreGroups(), readOlympics()]);
  const { sport, play } = sportOf(sports, sportId);
  if (played(sport).kind === "waktu") throw new ServiceError(409, "Cabang ini satu kali lomba untuk semua kelompok, jadi tidak perlu dibagi.");
  if (pools.flat().some(id => !groups.some(group => group.id === id))) throw new ServiceError(404, "Kelompok tidak ditemukan. Muat ulang halaman.");
  if (!poolsOpen(play)) throw new ServiceError(409, "Pertandingan sudah dimulai, jadi pembagiannya tidak bisa diubah.");
  await saveSetting(poolsKey(sportId), { pools, by: viewer.id, at: now.toISOString() }, now);
  return olympicsBoard();
}

/**
 * A match as the phone at the court has it: the score, the clock and whether it is over. Only on top of the save it knows
 * (`rev`), or of its own (`device`: the answer got lost on a weak signal), so a second phone never takes points away unseen.
 */
export async function saveBout({ viewer }: MainWamContext, input: BoutInput, now: Date): Promise<Bout> {
  const { sportId, slot, rev, device, teams, marks, order, elapsed, running, done } = input;
  const key = boutKey(sportId, slot);
  const [, groups, { sports }, current] = await Promise.all([requireUnlocked(), scoreGroups(), readOlympics(), db().from("pw_settings").select("value").eq("key", key).maybeSingle()]);
  if (current.error) databaseError(current.error);
  const { sport, play } = sportOf(sports, sportId);
  const rules = played(sport);
  if (!(SLOTS[rules.kind] as readonly string[]).includes(slot)) throw new ServiceError(404, "Pertandingan tidak ditemukan. Muat ulang halaman.");
  if (teams.length) {
    if (rules.kind === "skor" && !play.pools) throw new ServiceError(409, "Atur pembagian pool dulu.");
    if (teams.some(id => !groups.some(group => group.id === id))) throw new ServiceError(404, "Kelompok tidak ditemukan. Muat ulang halaman.");
    if (isSetSlot(slot) && teams.join() !== expectedTeams(play, slot, groups)?.join()) throw new ServiceError(409, "Susunan kelompok baru diubah. Muat ulang halaman.");
    if (rules.kind === "skor" && (teams.length !== 2 || (order ? order.length !== 2 : marks.some(mark => mark === null || mark > MARK_MAX)))) throw new ServiceError(422, "Skor tidak bisa dibaca. Muat ulang halaman.");
    const problem = done && !order ? finishProblem(rules, marks) : null;
    if (problem) throw new ServiceError(422, problem);
  }
  const before = (current.data as { value?: { rev?: number; device?: string } } | null)?.value;
  const last = before?.rev ?? 0;
  const clash = () => new ServiceError(409, "Pertandingan ini baru diubah di HP lain. Angkanya sudah disamakan.");
  if (last !== rev && before?.device !== device) throw clash();
  const bout: Bout = { rev: last + 1, teams, marks, ...(order && { order }), elapsed, at: running && teams.length ? now.getTime() : null, done: done && teams.length > 0 };
  const row = { key, value: { ...bout, device, by: viewer.id }, updated_at: now.toISOString() };
  // The database compares `rev` once more: of two saves at the same moment only one goes through.
  if (before) {
    const { data, error } = await db().from("pw_settings").update(row).eq("key", key).eq("value->>rev", String(last)).select("key");
    if (error) databaseError(error);
    if (!data?.length) throw clash();
  } else {
    const { error } = await db().from("pw_settings").insert(row);
    if (error?.code === "23505") throw clash();
    if (error) databaseError(error);
  }
  everyone.clear();
  return bout;
}

/* ── Nilai manual ─────────────────────────────────────────────────────────────────────────────── */

type ManualRow = { group_id: string; points: number; reason: string };
const manualId = (key: ManualKey, groupId: string) => {
  const hex = createHash("sha256").update(`nilai|${key}|${groupId}`).digest("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-8${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
};
async function manualRows(): Promise<ManualRow[]> {
  const { data, error } = await db().from(TABLE).select("group_id,points,reason").in("reason", Object.values(MANUAL_REASON)).limit(500);
  if (error) mwFail(error as DbError);
  return (data ?? []) as ManualRow[];
}

export async function manualBoard(): Promise<ManualBoard> {
  const [groups, sessions, { lock }, rows] = await Promise.all([scoreGroups(), allSessionsReal(), awardState(), manualRows()]);
  // The Workshop by its name in the rundown, which only the panitia read here.
  const titles: Record<ManualKey, string> = { olympics: EVENT_NAME, workshop: sessions.data.find(session => isWorkshop(session.title))?.title ?? "Workshop" };
  return {
    groups, locked: !!lock,
    items: MANUAL_KEYS.map(key => ({ key, title: titles[key], values: Object.fromEntries(rows.filter(row => row.reason === MANUAL_REASON[key]).map(row => [row.group_id, row.points])) })),
  };
}

/** The points of every kelompok at once, or none at all, which goes back to the count of the app. */
export async function saveManual({ viewer }: MainWamContext, { key, values }: ManualInput, now: Date): Promise<ManualBoard> {
  await requireUnlocked();
  const filled = Object.keys(values).length;
  if (!filled) {
    const { error } = await db().from(TABLE).delete().eq("reason", MANUAL_REASON[key]);
    if (error) mwFail(error as DbError);
    return manualBoard();
  }
  const groups = await scoreGroups();
  if (filled !== groups.length || groups.some(group => values[group.id] === undefined)) throw new ServiceError(422, "Isi nilai semua kelompok, atau 0 untuk yang tidak mendapat poin.");
  const { error } = await db().from(TABLE).upsert(groups.map(group => ({
    id: manualId(key, group.id), group_id: group.id, source: key === "workshop" ? "vote" : "lain", points: values[group.id], reason: MANUAL_REASON[key], created_by: viewer.id, created_at: now.toISOString(),
  })), { onConflict: "id" });
  if (error) mwFail(error as DbError);
  return manualBoard();
}
