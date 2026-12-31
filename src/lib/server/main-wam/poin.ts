import "server-only";
import { cache } from "react";
import { after } from "next/server";
import { loadAiPrompt } from "@/lib/server/main-wam/misi/ai-verifier";
import {
  carbonFilled, DEFAULT_POINT_RULES, gratitudeBurst, gratitudeEarns, gratitudePoints, instanEarns, instanRulesToRow, interactionRulesToRow, momenEarns, momenNextAt, pointRulesFromRow, pointRulesSchema, pointRulesToRow,
  HELD_NOTES, isWithdrawn, NO_INSTAN_POINTS, NO_INTERACTION_POINTS, NO_POINT_PARTS, photoOfRef, POINT_KINDS, WITHDRAWAL_NOTES, withdrawalOf, withdrawnRef, type PointHistoryRow, type PointKind, type PointParts, type PointRules, type Withdrawal,
} from "@/lib/main-wam/poin";
import { ServiceError } from "../config";
import { wibDate } from "@/lib/main-wam/rundown";
import { askAssistant } from "../ai/assistant";
import { createPrivilegedClient } from "../supabase/admin";
import { mwMissing, type DbError } from "./errors";
import { allMissions, pointTotals } from "./misi/read";
import { judgePost } from "./momen/kualitas";

/*
 * Points for activities (src/lib/main-wam/poin.ts has the rules). Every row goes to mw_point_entries with a `ref`
 * (the photo, or the person for karbon) and the unique index (kind, ref) keeps a repeat from paying twice. Before
 * migration 202612230002 nothing is written and every reader answers with the defaults: a post, a status or the
 * calculator never fails because of points.
 */

const db = () => createPrivilegedClient();
const RULE_COLUMNS = "momen_points,momen_cooldown_min,gratitude_min,gratitude_max,karbon_points";
const RULE_COLUMNS_INTERACTION = `${RULE_COLUMNS},reaction_points,comment_points,interaction_daily_max`;

const RULE_COLUMNS_INSTAN = `${RULE_COLUMNS_INTERACTION},instan_points,instan_daily_max`;

/** `interaction`: migration 202612270020 is in, so reactions and comments earn points too; `instan`: 202612280030, an Instan as well. */
export type PointRulesRead = { rules: PointRules; migrated: boolean; interaction: boolean; instan: boolean };
/** The rules as far as the migrations go: what has no column yet earns nothing. */
const known = (rules: PointRules, interaction: boolean, instan: boolean): PointRules => ({ ...rules, ...(interaction ? {} : NO_INTERACTION_POINTS), ...(instan ? {} : NO_INSTAN_POINTS) });

async function readRulesUncached(): Promise<PointRulesRead> {
  const none = (migrated: boolean): PointRulesRead => ({ rules: known(DEFAULT_POINT_RULES, false, false), migrated, interaction: false, instan: false });
  try {
    // Newest columns first; each older set only when the newer ones are not there yet.
    for (const [columns, interaction, instan] of [[RULE_COLUMNS_INSTAN, true, true], [RULE_COLUMNS_INTERACTION, true, false], [RULE_COLUMNS, false, false]] as const) {
      const { data, error } = await db().from("mw_point_rules").select(columns).eq("id", true).maybeSingle();
      if (!error) return { rules: known(pointRulesFromRow(data as Record<string, unknown> | null), interaction, instan), migrated: true, interaction, instan };
      if (!mwMissing(error as DbError)) return none(true);
    }
    return none(false);
  } catch { return none(false); }
}
/** The rules Admin set (the defaults before the migration). Once per request. */
export const readPointRules = cache(readRulesUncached);

/**
 * Admin WAM 2026: keep the rules (checked here too). The points for reactions and comments are worked out again for
 * everyone, so one set of numbers holds for all days. Numbers whose migration has not run are left out.
 */
export async function savePointRules(input: unknown): Promise<PointRulesRead> {
  const parsed = pointRulesSchema.safeParse(input);
  if (!parsed.success) throw new ServiceError(400, parsed.error.issues[0]?.message ?? "Angka poin belum benar.");
  const rules = parsed.data;
  for (const [interaction, instan] of [[true, true], [true, false], [false, false]] as const) {
    const row = { ...pointRulesToRow(rules), ...(interaction ? interactionRulesToRow(rules) : {}), ...(instan ? instanRulesToRow(rules) : {}) };
    const { error } = await db().from("mw_point_rules").upsert({ id: true, ...row, updated_at: new Date().toISOString() }, { onConflict: "id" });
    if (error && mwMissing(error as DbError)) continue;
    if (error) throw new ServiceError(500, "Aturan poin gagal disimpan.");
    if (interaction && !(await refreshInteractionPoints(null))) throw new ServiceError(500, "Aturan tersimpan, tetapi poin reaksi dan komentar belum dihitung ulang. Simpan sekali lagi.");
    return { rules: known(rules, interaction, instan), migrated: true, interaction, instan };
  }
  throw new ServiceError(503, "Aturan poin menunggu pembaruan sistem (migrasi 202612230002).");
}

/** One ledger row; a repeat (the same kind and ref) is quietly kept once. Never throws. */
async function addEntry(employeeId: string, kind: PointKind, ref: string, points: number, note: string): Promise<boolean> {
  if (points <= 0) return false;
  try {
    const { error } = await db().from("mw_point_entries").insert({ employee_id: employeeId, kind, ref, points, note: note.slice(0, 200) });
    return !error;
  } catch { return false; }
}

/** When this person last got points of this kind and kept them (null: never, or before the migration). A post held as spam or AI-made does not count: the next real one earns. */
async function lastEarnedAt(employeeId: string, kind: "momen" | "gratitude"): Promise<string | null> {
  try {
    const { data, error } = await db().from("mw_point_entries").select("ref,note,created_at").eq("employee_id", employeeId).eq("kind", kind).order("created_at", { ascending: false }).limit(200);
    if (error) return null;
    const rows = (data ?? []) as { ref: string | null; note: string | null; created_at: string }[];
    const held = new Set(rows.flatMap(row => (row.ref && isWithdrawn(row.ref) && HELD_NOTES.includes(row.note ?? "") ? [photoOfRef(row.ref)] : [])));
    return rows.find(row => !row.ref || !held.has(photoOfRef(row.ref)))?.created_at ?? null;
  } catch { return null; }
}

/** What the camera shows before a post: the points it would earn now, or when they and the gratitude bonus come back. */
export async function momenPointsNow(employeeId: string, now = new Date()): Promise<{ points: number; nextAt: string | null; bonusNextAt: string | null; gratitudeMax: number }> {
  const [{ rules }, last, lastBonus] = await Promise.all([readPointRules(), lastEarnedAt(employeeId, "momen"), lastEarnedAt(employeeId, "gratitude")]);
  const earns = momenEarns(last, now, rules);
  return { points: earns ? rules.momenPoints : 0, nextAt: earns ? null : momenNextAt(last, rules)?.toISOString() ?? null, bonusNextAt: gratitudeEarns(lastBonus, now, rules) ? null : momenNextAt(lastBonus, rules)?.toISOString() ?? null, gratitudeMax: rules.gratitudeMax };
}

/** The score in the AI's answer, also when its reason is cut off; null when there is none. */
function gratitudeScoreIn(text: string): number | null {
  const value = Number(text.match(/"skor"\s*:\s*"?(\d{1,3}(?:\.\d+)?)/)?.[1] ?? NaN);
  return Number.isFinite(value) ? Math.min(100, Math.round(value)) : null;
}

/** The AI's 0 to 100 for how much gratitude the status shows; null when it cannot tell (no provider, switched off). */
async function gratitudeScore(caption: string): Promise<{ score: number; threshold: number } | null> {
  const config = await loadAiPrompt("momen_gratitude");
  if (!config.enabled) return null;
  // The model's thinking counts toward maxOutputTokens, so a small cap can cut the answer off (it was 120, and no bonus was kept).
  const answer = await askAssistant({ task: "momen_gratitude", instructions: config.systemPrompt, prompt: `Status: ${caption}`, maxOutputTokens: 1_000 });
  if (!answer.ok) return null;
  const score = gratitudeScoreIn(answer.text);
  // The logs never hold the status itself, only what became of it.
  if (score === null) { console.warn(`[poin] rasa syukur: jawaban AI tanpa skor (${answer.model}, ${answer.text.length} huruf)`); return null; }
  if (score < config.reviewPct) console.info(`[poin] rasa syukur: skor ${score} di bawah batas ${config.reviewPct}`);
  return { score, threshold: config.reviewPct };
}

/** The person sends Timeline posts too fast for the bonus (gratitudeBurst). When the photos cannot be read, the bonus goes on. */
async function inGratitudeBurst(employeeId: string, photoId: string): Promise<boolean> {
  try {
    const { data, error } = await db().from("mw_photos").select("id,created_at").eq("owner_id", employeeId).eq("instan", false).order("created_at", { ascending: false }).limit(30);
    if (error) return false;
    const rows = (data ?? []) as { id: string; created_at: string }[];
    const own = rows.find(row => row.id === photoId);
    return own ? gratitudeBurst(own.created_at, rows.map(row => row.created_at)) : false;
  } catch { return false; }
}

/** A kept Momen post as the points read it: its status and, for a text card, the words drawn into it. */
export type MomenPointPost = { id: string; caption: string | null; cardText?: string | null; /** Picked from the phone's gallery, not taken in the app. */ gallery?: boolean };

/**
 * A Momen post was kept: its points when the pause has passed, then the gratitude bonus when its status shows gratitude
 * and the bonus is not in its pause. Meanwhile the AI looks at the post itself: spam or AI-made, and all of it is taken
 * back (it returns when panitia call the post fine). Runs after the answer is sent (never slows the post).
 */
export async function awardMomenPost(employeeId: string, photo: MomenPointPost, now = new Date()): Promise<void> {
  const { rules, migrated } = await readPointRules();
  if (!migrated) return;
  const last = await lastEarnedAt(employeeId, "momen");
  if (momenEarns(last, now, rules)) await addEntry(employeeId, "momen", photo.id, rules.momenPoints, "Posting Momen");
  const [held] = await Promise.all([judgePost(employeeId, photo), awardGratitude(employeeId, photo, rules, now)]);
  if (held) await withdrawPhotoPoints(photo.id, held);
}

async function awardGratitude(employeeId: string, photo: MomenPointPost, rules: PointRules, now: Date): Promise<void> {
  // A text card's words (drawn into the picture) are read with the status (owner, 24 Dec 2026).
  const caption = [photo.cardText, photo.caption].map(text => text?.trim() ?? "").filter(Boolean).join("\n");
  if (caption.length < 3 || rules.gratitudeMax <= 0) return;
  const mayGetBonus = async () => gratitudeEarns(await lastEarnedAt(employeeId, "gratitude"), now, rules);
  if (!(await mayGetBonus())) { console.info("[poin] rasa syukur: masih dalam jeda, tanpa bonus"); return; }
  if (await inGratitudeBurst(employeeId, photo.id)) { console.info("[poin] rasa syukur: posting beruntun, tanpa bonus"); return; }
  const judged = await gratitudeScore(caption).catch(() => null);
  // Asked again: posts sent together are read by the AI at the same time, and only one of them gets the bonus.
  if (!judged || !(await mayGetBonus())) return;
  await addEntry(employeeId, "gratitude", photo.id, gratitudePoints(judged.score, rules, judged.threshold), "Gratitude di status Momen");
}

export function scheduleMomenPoints(employeeId: string, photo: MomenPointPost): void {
  try { after(() => awardMomenPost(employeeId, photo)); } catch { /* not inside a request */ }
}

/** An Instan was kept: its small points, up to the day's cap (WIB). Its pause is the upload's (momen/instan.ts). */
export async function awardInstan(employeeId: string, photoId: string, now = new Date()): Promise<void> {
  const { rules, instan } = await readPointRules();
  if (!instan || instanEarns(rules) <= 0) return;
  try {
    const { data, error } = await db().from("mw_point_entries").select("points").eq("employee_id", employeeId).eq("kind", "instan").gte("created_at", new Date(`${wibDate(now.toISOString())}T00:00:00+07:00`).toISOString());
    if (error) return;
    const earned = ((data ?? []) as { points: number }[]).reduce((sum, row) => sum + Math.max(0, row.points), 0); // one hidden by panitia still counts for the day's cap
    await addEntry(employeeId, "instan", photoId, instanEarns(rules, earned), "Posting Instan");
  } catch { /* the Instan stays, without points */ }
}

export function scheduleInstanPoints(employeeId: string, photoId: string): void {
  try { after(() => awardInstan(employeeId, photoId)); } catch { /* not inside a request */ }
}

const PHOTO_KINDS = ["momen", "gratitude", "instan"];

/** The photo is gone (its owner deleted it): its own points go with it. */
export async function revokePhotoPoints(photoId: string): Promise<void> {
  try { await db().from("mw_point_entries").delete().in("kind", PHOTO_KINDS).in("ref", [photoId, withdrawnRef(photoId)]); } catch { /* the ledger stays as it was */ }
}

/**
 * The photo's points are taken back, with the reason for Rincian poin: panitia hid or deleted it, or it is spam or
 * AI-made. The entry that takes back carries the time of the one it undoes, so the pause between posts stays as it was
 * for a hidden post. Repeating it changes nothing. False: not done.
 */
export async function withdrawPhotoPoints(photoId: string, why: Withdrawal): Promise<boolean> {
  const ref = withdrawnRef(photoId);
  try {
    const { data, error } = await db().from("mw_point_entries").select("employee_id,kind,points,created_at").in("kind", PHOTO_KINDS).eq("ref", photoId);
    if (error) return mwMissing(error as DbError); // no ledger yet: there is nothing to take back
    const note = WITHDRAWAL_NOTES[why];
    let done = true;
    for (const row of (data ?? []) as { employee_id: string; kind: string; points: number; created_at: string }[]) {
      const { error: failed } = await db().from("mw_point_entries").insert({ ...row, points: -row.points, ref, note });
      if (failed && failed.code !== "23505") { console.error("main-wam: poin postingan gagal ditarik", failed.code); done = false; }
    }
    // Taken back before: deleting has the last word, and spam may turn out to be AI-made. Hiding leaves a held post's reason.
    if (why === "dihapus") await db().from("mw_point_entries").update({ note }).in("kind", PHOTO_KINDS).eq("ref", ref);
    else if (why !== "disembunyikan") await db().from("mw_point_entries").update({ note }).in("note", HELD_NOTES).eq("ref", ref);
    return done;
  } catch { return false; }
}

/**
 * The photo's points return: panitia show it again ("tampil"), or call it fine after all ("wajar"). Each undoes only its
 * own reason, so showing a hidden post that is spam does not pay for it.
 */
export async function returnPhotoPoints(photoId: string, because: "tampil" | "wajar"): Promise<boolean> {
  const notes = because === "wajar" ? HELD_NOTES : Object.values(WITHDRAWAL_NOTES).filter(note => !HELD_NOTES.includes(note));
  try { return !(await db().from("mw_point_entries").delete().in("note", notes).eq("ref", withdrawnRef(photoId))).error; }
  catch { return false; }
}

/**
 * Works out a person's points for reactions and comments again from what is there now (null: everyone's). The database
 * holds the rules: once per photo, a cap per day, nothing for an intern. False: not done (also before the migration).
 */
export async function refreshInteractionPoints(employeeId: string | null): Promise<boolean> {
  try {
    const { error } = await db().rpc("mw_refresh_interaction_points", { p_person: employeeId });
    if (error && !mwMissing(error as DbError)) console.error("main-wam: poin interaksi gagal dihitung", error.code);
    return !error;
  } catch { return false; }
}

/** The same, after the answer is sent: a reaction or a comment never waits for its points. */
export function scheduleInteractionPoints(employeeId: string): void {
  try { after(async () => { await refreshInteractionPoints(employeeId); }); } catch { /* not inside a request */ }
}

/** Jejak karbon was saved: its points once, when anything in it is filled. */
export async function awardCarbon(employeeId: string, answer: Parameters<typeof carbonFilled>[0]): Promise<void> {
  if (!carbonFilled(answer)) return;
  const { rules, migrated } = await readPointRules();
  if (!migrated) return;
  await addEntry(employeeId, "karbon", `karbon:${employeeId}`, rules.karbonPoints, "Mengisi Jejak karbon");
}

const LABELS: Record<PointKind, string> = { misi: "Misi", manual: "Poin dari panitia", momen: "Posting Momen", gratitude: "Bonus gratitude", karbon: "Jejak karbon", interaksi: "Reaksi dan komentar", instan: "Posting Instan" };

/**
 * Rincian poin: the person's own rows, newest first (at most 300), with the mission's title for Misi, and what the total
 * is made of. A Misi kelompok is not a row of the person who sent it: it reaches everyone in the kelompok as an even
 * share (`parts.share`), so the total is the same number as on Misi, Saya and the Peringkat (pointTotals).
 */
export async function pointHistory(employeeId: string): Promise<{ rows: PointHistoryRow[]; total: number; parts: PointParts; migrated: boolean }> {
  const [{ data, error }, missions, totals] = await Promise.all([
    db().from("mw_point_entries").select("id,kind,points,note,mission_id,ref,created_at").eq("employee_id", employeeId).order("created_at", { ascending: false }).limit(300),
    allMissions(),
    pointTotals(),
  ]);
  if (error) return { rows: [], total: 0, parts: { ...NO_POINT_PARTS }, migrated: !mwMissing(error as DbError) };
  const byId = new Map(missions.data.map(mission => [mission.id, mission]));
  const list = ((data ?? []) as { id: string; kind: string; points: number; note: string | null; mission_id: string | null; ref?: string | null; created_at: string }[])
    .filter(row => (POINT_KINDS as readonly string[]).includes(row.kind) && !(row.mission_id && byId.get(row.mission_id)?.scope === "kelompok"));
  const rows = list.map(row => {
    const kind = row.kind as PointKind;
    const label = kind === "misi" ? (row.mission_id && byId.get(row.mission_id)?.title) || "Misi" : kind === "manual" ? row.note?.trim() || LABELS.manual : LABELS[kind];
    return { id: row.id, kind, points: row.points, label, at: row.created_at, ...(isWithdrawn(row.ref) ? { withdrawn: withdrawalOf(row.note) } : {}) };
  });
  const sum = (...kinds: PointKind[]) => rows.reduce((all, row) => (kinds.includes(row.kind) ? all + row.points : all), 0);
  const mine = totals.data.get(employeeId);
  const parts: PointParts = { mandiri: sum("misi"), share: mine?.groupShare ?? 0, momen: sum("momen", "gratitude", "interaksi", "instan"), karbon: sum("karbon"), manual: sum("manual") };
  return { rows, total: mine?.points ?? 0, parts, migrated: true };
}
