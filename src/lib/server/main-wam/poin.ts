import "server-only";
import { cache } from "react";
import { after } from "next/server";
import { loadAiPrompt } from "@/lib/server/main-wam/misi/ai-verifier";
import {
  carbonFilled, DEFAULT_POINT_RULES, gratitudePoints, interactionRulesToRow, momenEarns, momenNextAt, pointRulesFromRow, pointRulesSchema, pointRulesToRow,
  NO_INTERACTION_POINTS, NO_POINT_PARTS, POINT_KINDS, type PointHistoryRow, type PointKind, type PointParts, type PointRules,
} from "@/lib/main-wam/poin";
import { ServiceError } from "../config";
import { askAssistant } from "../ai/assistant";
import { createPrivilegedClient } from "../supabase/admin";
import { mwMissing, type DbError } from "./errors";
import { allMissions, pointTotals } from "./misi/read";

/*
 * Points for activities (src/lib/main-wam/poin.ts has the rules). Every row goes to mw_point_entries with a `ref`
 * (the photo, or the person for karbon) and the unique index (kind, ref) keeps a repeat from paying twice. Before
 * migration 202612230002 nothing is written and every reader answers with the defaults: a post, a status or the
 * calculator never fails because of points.
 */

const db = () => createPrivilegedClient();
const RULE_COLUMNS = "momen_points,momen_cooldown_min,gratitude_min,gratitude_max,karbon_points";
const RULE_COLUMNS_INTERACTION = `${RULE_COLUMNS},reaction_points,comment_points,interaction_daily_max`;

/** `interaction`: migration 202612270020 is in, so reactions and comments earn points too. */
export type PointRulesRead = { rules: PointRules; migrated: boolean; interaction: boolean };

async function readRulesUncached(): Promise<PointRulesRead> {
  const without = (rules: PointRules, migrated: boolean): PointRulesRead => ({ rules: { ...rules, ...NO_INTERACTION_POINTS }, migrated, interaction: false });
  try {
    const read = (columns: string) => db().from("mw_point_rules").select(columns).eq("id", true).maybeSingle();
    const full = await read(RULE_COLUMNS_INTERACTION);
    if (!full.error) return { rules: pointRulesFromRow(full.data as Record<string, unknown> | null), migrated: true, interaction: true };
    if (!mwMissing(full.error as DbError)) return without(DEFAULT_POINT_RULES, true);
    const { data, error } = await read(RULE_COLUMNS);
    if (error) return without(DEFAULT_POINT_RULES, !mwMissing(error as DbError));
    return without(pointRulesFromRow(data as Record<string, unknown> | null), true);
  } catch { return without(DEFAULT_POINT_RULES, false); }
}
/** The rules Admin set (the defaults before the migration). Once per request. */
export const readPointRules = cache(readRulesUncached);

/**
 * Admin WAM 2026: keep the rules (checked here too). The points for reactions and comments are worked out again for
 * everyone, so one set of numbers holds for all days. Before migration 202612270020 only the older numbers are kept.
 */
export async function savePointRules(input: unknown): Promise<PointRulesRead> {
  const parsed = pointRulesSchema.safeParse(input);
  if (!parsed.success) throw new ServiceError(400, parsed.error.issues[0]?.message ?? "Angka poin belum benar.");
  const rules = parsed.data;
  const keep = (row: Record<string, unknown>) => db().from("mw_point_rules").upsert({ id: true, ...row, updated_at: new Date().toISOString() }, { onConflict: "id" });
  const { error: fullError } = await keep({ ...pointRulesToRow(rules), ...interactionRulesToRow(rules) });
  if (!fullError) {
    if (!(await refreshInteractionPoints(null))) throw new ServiceError(500, "Aturan tersimpan, tetapi poin reaksi dan komentar belum dihitung ulang. Simpan sekali lagi.");
    return { rules, migrated: true, interaction: true };
  }
  const { error } = mwMissing(fullError as DbError) ? await keep(pointRulesToRow(rules)) : { error: fullError };
  if (error) {
    if (mwMissing(error as DbError)) throw new ServiceError(503, "Aturan poin menunggu pembaruan sistem (migrasi 202612230002).");
    throw new ServiceError(500, "Aturan poin gagal disimpan.");
  }
  return { rules: { ...rules, ...NO_INTERACTION_POINTS }, migrated: true, interaction: false };
}

/** One ledger row; a repeat (the same kind and ref) is quietly kept once. Never throws. */
async function addEntry(employeeId: string, kind: PointKind, ref: string, points: number, note: string): Promise<boolean> {
  if (points <= 0) return false;
  try {
    const { error } = await db().from("mw_point_entries").insert({ employee_id: employeeId, kind, ref, points, note: note.slice(0, 200) });
    return !error;
  } catch { return false; }
}

/** When this person's last Momen post earned points (null: never, or before the migration). */
async function lastMomenEarnedAt(employeeId: string): Promise<string | null> {
  try {
    const { data, error } = await db().from("mw_point_entries").select("created_at").eq("employee_id", employeeId).eq("kind", "momen").order("created_at", { ascending: false }).limit(1).maybeSingle();
    if (error || !data) return null;
    return String((data as { created_at: string }).created_at);
  } catch { return null; }
}

/** What the camera shows before a post: the points it would earn now, or when they come back. */
export async function momenPointsNow(employeeId: string, now = new Date()): Promise<{ points: number; nextAt: string | null; gratitudeMax: number }> {
  const [{ rules }, last] = await Promise.all([readPointRules(), lastMomenEarnedAt(employeeId)]);
  const earns = momenEarns(last, now, rules);
  return { points: earns ? rules.momenPoints : 0, nextAt: earns ? null : momenNextAt(last, rules)?.toISOString() ?? null, gratitudeMax: rules.gratitudeMax };
}

/** The AI's 0 to 100 for how much gratitude the status shows; null when it cannot tell (no provider, switched off). */
async function gratitudeScore(caption: string): Promise<{ score: number; threshold: number } | null> {
  const config = await loadAiPrompt("momen_gratitude");
  if (!config.enabled) return null;
  const answer = await askAssistant({ instructions: config.systemPrompt, prompt: `Status: ${caption}`, maxOutputTokens: 120 });
  if (!answer.ok) return null;
  try {
    const parsed = JSON.parse(answer.text.match(/\{[\s\S]*\}/)?.[0] ?? "") as { skor?: unknown };
    const score = typeof parsed.skor === "number" ? Math.max(0, Math.min(100, Math.round(parsed.skor))) : null;
    return score === null ? null : { score, threshold: config.reviewPct };
  } catch { return null; }
}

/** A kept Momen post as the points read it: its status and, for a text card, the words drawn into it. */
export type MomenPointPost = { id: string; caption: string | null; cardText?: string | null };

/**
 * A Momen post was kept: its points when the pause has passed, then the gratitude bonus when its status shows
 * gratitude. Runs after the answer is sent (never slows the post).
 */
export async function awardMomenPost(employeeId: string, photo: MomenPointPost, now = new Date()): Promise<void> {
  const { rules, migrated } = await readPointRules();
  if (!migrated) return;
  const last = await lastMomenEarnedAt(employeeId);
  if (momenEarns(last, now, rules)) await addEntry(employeeId, "momen", photo.id, rules.momenPoints, "Posting Momen");
  // A text card's words (drawn into the picture) are read with the status (owner, 24 Dec 2026).
  const caption = [photo.cardText, photo.caption].map(text => text?.trim() ?? "").filter(Boolean).join("\n");
  if (caption.length < 3 || rules.gratitudeMax <= 0) return;
  const judged = await gratitudeScore(caption).catch(() => null);
  if (!judged) return;
  await addEntry(employeeId, "gratitude", photo.id, gratitudePoints(judged.score, rules, judged.threshold), "Gratitude di status Momen");
}

export function scheduleMomenPoints(employeeId: string, photo: MomenPointPost): void {
  try { after(() => awardMomenPost(employeeId, photo)); } catch { /* not inside a request */ }
}

/** The photo is gone (its owner deleted it): its Momen and gratitude points go with it. */
export async function revokePhotoPoints(photoId: string): Promise<void> {
  try { await db().from("mw_point_entries").delete().in("kind", ["momen", "gratitude"]).eq("ref", photoId); } catch { /* the ledger stays as it was */ }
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

const LABELS: Record<PointKind, string> = { misi: "Misi", manual: "Poin dari panitia", momen: "Posting Momen", gratitude: "Bonus gratitude", karbon: "Jejak karbon", interaksi: "Reaksi dan komentar" };

/**
 * Rincian poin: the person's own rows, newest first (at most 300), with the mission's title for Misi, and what the total
 * is made of. A Misi kelompok is not a row of the person who sent it: it reaches everyone in the kelompok as an even
 * share (`parts.share`), so the total is the same number as on Misi, Saya and the Peringkat (pointTotals).
 */
export async function pointHistory(employeeId: string): Promise<{ rows: PointHistoryRow[]; total: number; parts: PointParts; migrated: boolean }> {
  const [{ data, error }, missions, totals] = await Promise.all([
    db().from("mw_point_entries").select("id,kind,points,note,mission_id,created_at").eq("employee_id", employeeId).order("created_at", { ascending: false }).limit(300),
    allMissions(),
    pointTotals(),
  ]);
  if (error) return { rows: [], total: 0, parts: { ...NO_POINT_PARTS }, migrated: !mwMissing(error as DbError) };
  const byId = new Map(missions.data.map(mission => [mission.id, mission]));
  const list = ((data ?? []) as { id: string; kind: string; points: number; note: string | null; mission_id: string | null; created_at: string }[])
    .filter(row => (POINT_KINDS as readonly string[]).includes(row.kind) && !(row.mission_id && byId.get(row.mission_id)?.scope === "kelompok"));
  const rows = list.map(row => {
    const kind = row.kind as PointKind;
    const label = kind === "misi" ? (row.mission_id && byId.get(row.mission_id)?.title) || "Misi" : kind === "manual" ? row.note?.trim() || LABELS.manual : LABELS[kind];
    return { id: row.id, kind, points: row.points, label, at: row.created_at };
  });
  const sum = (...kinds: PointKind[]) => rows.reduce((all, row) => (kinds.includes(row.kind) ? all + row.points : all), 0);
  const mine = totals.data.get(employeeId);
  const parts: PointParts = { mandiri: sum("misi"), share: mine?.groupShare ?? 0, momen: sum("momen", "gratitude", "interaksi"), karbon: sum("karbon"), manual: sum("manual") };
  return { rows, total: mine?.points ?? 0, parts, migrated: true };
}
