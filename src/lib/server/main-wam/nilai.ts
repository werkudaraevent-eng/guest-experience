import "server-only";
import { createHash } from "node:crypto";
import {
  MANUAL_KEYS, MANUAL_REASON, olympicsResults, parseOlympics, resultKey, SETUP_KEY,
  type ManualBoard, type ManualInput, type ManualKey, type OlympicsBoard, type OlympicsResults, type ResultInput, type ScoreGroup, type SetupInput,
} from "@/lib/main-wam/nilai";
import { isWorkshop } from "@/lib/main-wam/spill";
import { ServiceError } from "../config";
import { databaseError } from "../http";
import { createPrivilegedClient } from "../supabase/admin";
import { mwFail, type DbError } from "./errors";
import type { MainWamContext } from "./gate";
import { awardState } from "./kunci-skor";
import { allSessionsReal, listGroupsReal } from "./read";

/*
 * Points given by hand (src/lib/main-wam/nilai.ts), kept without a migration. WAM Olympics: rows of pw_settings, one per
 * sport, so three phones at three courts never overwrite each other; the juara umum are counted when read, never saved.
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
}

export async function olympicsBoard(): Promise<OlympicsBoard> {
  const [groups, saved, { lock }, typed] = await Promise.all([scoreGroups(), readOlympics(), awardState(), manualRows()]);
  return { groups, ...saved, manual: typed.some(row => row.reason === MANUAL_REASON.olympics), locked: !!lock };
}

/** Hasil WAM Olympics for everyone: the medals and who won each sport, never the Klasemen points. */
export async function olympicsForAll(): Promise<OlympicsResults> {
  const [groups, { sports }] = await Promise.all([scoreGroups(), readOlympics()]);
  return olympicsResults(groups, sports);
}

/** The juara of one sport, in place of what was there. */
export async function saveOlympicsResult({ viewer }: MainWamContext, { sportId, winners }: ResultInput, now: Date): Promise<OlympicsBoard> {
  await requireUnlocked();
  const [groups, { sports }] = await Promise.all([scoreGroups(), readOlympics()]);
  if (!sports.some(sport => sport.id === sportId)) throw new ServiceError(404, "Cabang ini sudah dihapus. Muat ulang halaman.");
  if (winners.some(id => id && !groups.some(group => group.id === id))) throw new ServiceError(404, "Kelompok tidak ditemukan. Muat ulang halaman.");
  await saveSetting(resultKey(sportId), { winners, by: viewer.id, at: now.toISOString() }, now);
  return olympicsBoard();
}

/** The sports and the points of juara umum 1 to 3. A removed sport no longer counts. */
export async function saveOlympicsSetup(input: SetupInput, now: Date): Promise<OlympicsBoard> {
  await requireUnlocked();
  await saveSetting(SETUP_KEY, input, now);
  return olympicsBoard();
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
  const titles: Record<ManualKey, string> = { olympics: "Gelanggang Nusantara", workshop: sessions.data.find(session => isWorkshop(session.title))?.title ?? "Workshop" };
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
