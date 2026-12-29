import "server-only";
import { mainWamCan } from "@/lib/main-wam/access";
import { PASAR_QUESTIONS, parsePasar, pasarKey, type PasarSave, type PasarSheet } from "@/lib/main-wam/pasar";
import { ServiceError } from "../config";
import { databaseError } from "../http";
import { createPrivilegedClient } from "../supabase/admin";
import type { MainWamContext } from "./gate";
import { spillNow } from "./spill";
import { inCoe } from "./vote";

/*
 * The worksheet of The Pasar Loop + AI Lab (src/lib/main-wam/pasar.ts), kept without a migration: a row of pw_settings per
 * kelompok and question, so members answering different questions never overwrite each other.
 */

const TABLE = "pw_settings";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const db = () => createPrivilegedClient();

/** `hidden`: the spill is still closed, so only Panitia WAM opens it. Null for everyone else until then: not found. */
export async function pasarAccess({ viewer }: Pick<MainWamContext, "viewer">): Promise<{ hidden: boolean } | null> {
  const hidden = !!(await spillNow());
  return !hidden || mainWamCan(viewer, "kelola") ? { hidden } : null;
}

export async function requirePasar(context: MainWamContext): Promise<{ hidden: boolean }> {
  const access = await pasarAccess(context);
  if (!access) throw new ServiceError(404, "Halaman tidak ditemukan.");
  return access;
}

/** CoE sits with the jury, so it reads the guide without a worksheet, as does anyone without a kelompok. */
const worksheetGroup = ({ viewer }: MainWamContext) => (viewer.group && !inCoe(viewer.department) ? viewer.group : null);

export async function pasarSheet(context: MainWamContext): Promise<PasarSheet | null> {
  const group = worksheetGroup(context);
  if (!group) return null;
  const own = { number: group.number, name: group.name };
  // Mode demo's sample kelompok has nothing saved.
  if (!UUID.test(group.id)) return { group: own, answers: {} };
  const { data, error } = await db().from(TABLE).select("key,value,updated_at").in("key", PASAR_QUESTIONS.map(question => pasarKey(group.id, question)));
  if (error) databaseError(error);
  return { group: own, answers: parsePasar(group.id, (data ?? []) as { key: string; value: unknown; updated_at: string }[]) };
}

const changedMeanwhile = () => new ServiceError(409, "Anggota lain baru saja mengubah jawaban ini.");

/** One answer, only over the one this person saw: someone else's newer answer is never lost unseen. */
export async function savePasar(context: MainWamContext, { question, text, seen }: PasarSave, now: Date): Promise<PasarSheet> {
  const group = worksheetGroup(context);
  if (!group || !UUID.test(group.id)) throw new ServiceError(403, "Worksheet ini hanya untuk anggota kelompok.");
  const row = { key: pasarKey(group.id, question), value: { text, by: context.viewer.id }, updated_at: now.toISOString() };
  if (seen === null) {
    const { error } = await db().from(TABLE).insert(row);
    if (error?.code === "23505") throw changedMeanwhile();
    if (error) databaseError(error);
  } else {
    const { data, error } = await db().from(TABLE).update({ value: row.value, updated_at: row.updated_at }).eq("key", row.key).eq("updated_at", seen).select("key");
    if (error) databaseError(error);
    if (!data?.length) throw changedMeanwhile();
  }
  return (await pasarSheet(context))!;
}
