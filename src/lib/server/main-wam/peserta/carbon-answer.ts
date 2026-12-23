import "server-only";
import { createHash } from "node:crypto";
import { asCarbonAnswer, type CarbonTravel } from "@/lib/pra-wam/carbon";
import { ServiceError } from "../../config";
import { databaseError } from "../../http";
import { createPrivilegedClient } from "../../supabase/admin";

/*
 * What a person tells in Jejak karbon WAM 2026's calculator (24 Nov 2026, as in Pra WAM): their own trip when they
 * do not go with the group, bottles, laptop hours, phone charges. One row of pw_settings per person (a table that
 * is already there, so no migration), keyed "mwc_" and the first 32 hex characters of the SHA-256 of their
 * employee id: the key never holds a name or an id, two people saving at once never overwrite each other, and
 * it never meets Pra WAM's rows ("carbon_…", another trip). Only the person's own row is ever read.
 */

const missing = (error: { code?: string; message?: string }) => ["42P01", "PGRST205"].includes(error.code ?? "") || /pw_settings/.test(error.message ?? "");

/** "mwc_" and 32 hex: 36 characters, inside pw_settings' key rule (^[a-z0-9_]{2,40}$). */
export const carbonAnswerRowKey = (employeeId: string) => `mwc_${createHash("sha256").update(`mw:${employeeId}`).digest("hex").slice(0, 32)}`;

/** The person's saved answer; "waiting" when pw_settings is not there (the page still counts). Never throws. */
export async function readCarbonAnswer(employeeId: string): Promise<{ answer: CarbonTravel | null; storage: "ok" | "waiting" }> {
  try {
    const { data, error } = await createPrivilegedClient().from("pw_settings").select("value").eq("key", carbonAnswerRowKey(employeeId)).maybeSingle();
    if (error) return { answer: null, storage: missing(error) ? "waiting" : "ok" };
    return { answer: asCarbonAnswer(data?.value), storage: "ok" };
  } catch { return { answer: null, storage: "ok" }; }
}

const storedAnswer = (answer: Omit<CarbonTravel, "answeredAt">, now: Date): CarbonTravel =>
  ({ own: answer.own && { ...answer.own, from: answer.own.from.trim() }, bottles: answer.bottles, laptopHours: answer.laptopHours, phoneCharges: answer.phoneCharges, answeredAt: now.toISOString() });

const failWrite = (error: { code?: string; message: string }): never => {
  if (missing(error)) throw new ServiceError(503, "Penyimpanan Jejak karbon menunggu pembaruan sistem.");
  return databaseError(error);
};

/** Keeps the person's answer (already checked by carbonAnswerInputSchema). */
export async function writeCarbonAnswer(employeeId: string, answer: Omit<CarbonTravel, "answeredAt">, now: Date): Promise<CarbonTravel> {
  const saved = storedAnswer(answer, now);
  const { error } = await createPrivilegedClient().from("pw_settings").upsert({ key: carbonAnswerRowKey(employeeId), value: saved, updated_at: now.toISOString() }, { onConflict: "key" });
  if (error) failWrite(error);
  return saved;
}

/**
 * Navigator WAM (23 Dec 2026): keeps an answer for a participant who has none yet. One insert that does nothing
 * when their row is already there (ON CONFLICT DO NOTHING), so an entry is never overwritten, not even by two saves
 * at the same moment. `filledBy` (the Navigator's id) rides along in the value; asCarbonAnswer leaves it out when
 * the row is read, so the participant sees the answer as their own and can still change it. Null: a row was there.
 */
export async function insertCarbonAnswerIfNone(employeeId: string, answer: Omit<CarbonTravel, "answeredAt">, filledBy: string, now: Date): Promise<CarbonTravel | null> {
  const saved = storedAnswer(answer, now);
  const { data, error } = await createPrivilegedClient().from("pw_settings")
    .upsert({ key: carbonAnswerRowKey(employeeId), value: { ...saved, filledBy }, updated_at: now.toISOString() }, { onConflict: "key", ignoreDuplicates: true })
    .select("key");
  if (error) failWrite(error);
  return (data ?? []).length ? saved : null;
}

/** The row keys of everyone who has an answer (keys only, never a value); "waiting" when pw_settings is not there. Throws on another failure. */
export async function carbonAnswerKeys(): Promise<{ keys: Set<string>; storage: "ok" | "waiting" }> {
  const keys = new Set<string>();
  const client = createPrivilegedClient();
  for (let from = 0; ; from += 1000) {
    const { data, error } = await client.from("pw_settings").select("key").like("key", "mwc_%").order("key").range(from, from + 999);
    if (error) {
      if (missing(error)) return { keys, storage: "waiting" };
      databaseError(error);
    }
    for (const row of (data ?? []) as { key: string }[]) if (/^mwc_[0-9a-f]{32}$/.test(row.key)) keys.add(row.key);
    if ((data?.length ?? 0) < 1000) break;
  }
  return { keys, storage: "ok" };
}
