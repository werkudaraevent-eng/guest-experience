import "server-only";
import type { ProofContext } from "@/components/wellbeing/read-proof";
import { compareProof, type AiProofReading, type ProofTruth, type ProofVerdicts } from "@/lib/ai/bukti";
import type { AiEffort, AiProviderId } from "@/lib/ai/settings";
import { wibToday } from "@/lib/wellbeing/rules";
import { ServiceError } from "../config";
import { isR2Configured, readObject } from "../r2";
import { db, fail, photoUrls, readAll, readSettings, timeOf, type Row } from "../wellbeing/shared";
import { readProofWithAi, type ProofPhoto } from "./tugas/baca-bukti";

/*
 * Uji baca foto (9 Des 2026): the super admin's test of the "baca bukti" task on WLM activities an admin
 * already checked and approved, whose recorded values serve as the answer key. Nothing is written: the
 * activities stay as they are, and the results live only on the admin's screen. No name leaves here; an
 * item is its activity id, type, date and values. Photos go to the chosen AI provider (the admin agreed).
 */

export type ProofTestFilter = "semua" | "kcal" | "minutes" | "steps";
export type ProofTestItem = { id: string; typeName: string; truth: ProofTruth; photoKeys: string[] };
export type ProofTestRun = {
  id: string;
  /** Short-lived addresses of the photos, for the admin to look. */
  photos: string[];
  ok: boolean;
  reason: string;
  reading: AiProofReading | null;
  verdicts: ProofVerdicts;
  provider: AiProviderId | null;
  model: string;
  ms: number;
  secondLook: boolean;
};

const COLUMNS = "id,type_code,happened_on,happened_time,steps,kcal,minutes,photos,type:wb_activity_types(name,points_mode)";
const COLUMNS_NO_TIME = COLUMNS.replace("happened_time,", "");
const ownPhoto = (key: string) => key.startsWith("wellbeing/");

function itemOf(row: Row): ProofTestItem | null {
  const type = (row.type ?? {}) as { name?: string; points_mode?: string };
  const keys = ((row.photos as string[] | null) ?? []).filter(ownPhoto);
  if (!keys.length || type.points_mode === "fixed") return null;
  const value = (field: string) => typeof row[field] === "number" && (row[field] as number) > 0 ? row[field] as number : null;
  return {
    id: row.id as string, typeName: type.name ?? (row.type_code as string), photoKeys: keys.slice(0, 3),
    truth: { code: row.type_code as string, date: row.happened_on as string, time: timeOf(row), steps: value("steps"), kcal: value("kcal"), minutes: value("minutes") },
  };
}

const matches = (filter: ProofTestFilter) => (item: ProofTestItem) =>
  filter === "semua" || (filter === "kcal" ? item.truth.kcal !== null : filter === "minutes" ? item.truth.minutes !== null : item.truth.steps !== null);

/** Up to `count` checked, approved activities with own photos and a value to read, picked at random. */
export async function sampleProofTest(count: number, filter: ProofTestFilter, random = Math.random): Promise<ProofTestItem[]> {
  const page = (columns: string) => (from: number, to: number) => db().from("wb_activities").select(columns)
    .eq("checked", true).eq("status", "approved").neq("source", "strava").order("id").range(from, to);
  let read = await readAll(page(COLUMNS), 20);
  if (read.error && /happened_time/.test(read.error.message)) read = await readAll(page(COLUMNS_NO_TIME), 20);
  if (read.error) fail(read.error);
  const pool = (read.rows as Row[]).map(itemOf).filter((item): item is ProofTestItem => !!item).filter(matches(filter));
  for (let index = pool.length - 1; index > 0; index -= 1) {
    const other = Math.floor(random() * (index + 1));
    [pool[index], pool[other]] = [pool[other], pool[index]];
  }
  return pool.slice(0, count);
}

/** The reading context of the test: every type (old activities may use one switched off since), no backdate limit (old activities stay readable). */
export async function testContext(): Promise<ProofContext> {
  const [types, settings] = await Promise.all([db().from("wb_activity_types").select("code,name,kind,points_mode"), readSettings()]);
  if (types.error) fail(types.error);
  const rows = (types.data ?? []) as Row[];
  return {
    today: wibToday(), backdateDays: null, programStart: settings.settings.programStart,
    sports: rows.filter(row => row.kind === "sport" || row.points_mode === "kcal").map(row => ({ code: row.code as string, name: row.name as string })),
    daily: rows.filter(row => row.kind === "daily" && row.points_mode !== "kcal").map(row => ({ code: row.code as string, name: row.name as string, mode: row.points_mode as "fixed" | "steps" })),
  };
}

/** One activity read by the assistant and compared with what was recorded. */
export async function runProofTest(id: string, options: { only?: AiProviderId; effort?: AiEffort } = {}): Promise<ProofTestRun> {
  if (!isR2Configured()) throw new ServiceError(503, "Penyimpanan foto (R2) belum disiapkan di server ini.");
  const { data, error } = await db().from("wb_activities").select(COLUMNS + ",checked,status").eq("id", id).maybeSingle();
  if (error) fail(error);
  const row = data as Row | null;
  const item = row && row.checked && row.status === "approved" ? itemOf(row) : null;
  if (!item) throw new ServiceError(404, "Aktivitas ini tidak bisa dipakai untuk uji (belum diperiksa, tanpa foto, atau poin tetap).");
  const [context, photos, addresses] = await Promise.all([
    testContext(),
    Promise.all(item.photoKeys.map(key => readObject(key))),
    photoUrls(item.photoKeys),
  ]);
  const readable = photos.filter((photo): photo is ProofPhoto => !!photo);
  const empty = { id, photos: addresses, reading: null, verdicts: {}, provider: null, model: "", ms: 0, secondLook: false };
  if (!readable.length) return { ...empty, ok: false, reason: "Foto tidak ditemukan di penyimpanan." };
  const result = await readProofWithAi(readable, context, options).catch(() => null);
  if (!result) return { ...empty, ok: false, reason: "Foto tidak bisa disiapkan untuk dibaca (format tidak dikenali)." };
  if (!result.ok) return { ...empty, ok: false, reason: [result.reason, ...result.attempts.map(item => `${item.provider}: ${item.note}`)].join(" ") };
  return {
    id, photos: addresses, ok: true, reason: "", reading: result.reading, verdicts: compareProof(result.reading, item.truth),
    provider: result.provider, model: result.model, ms: result.ms, secondLook: result.secondLook,
  };
}
