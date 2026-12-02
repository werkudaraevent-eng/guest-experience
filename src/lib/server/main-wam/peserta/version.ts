import "server-only";
import { isSupabaseConfigured } from "../../config";
import { databaseError } from "../../http";
import { createPrivilegedClient } from "../../supabase/admin";
import { mwMissing } from "../errors";

/*
 * What an open app asks every half minute (GET mainWamApi.scheduleVersion): one short word that changes
 * whenever a published session or a travel step is saved (time, place, status, a new or removed one), so
 * the phone reloads its screen only when there is something new. Two small reads, no person's data.
 * A draft does not count (the admin's draft is not the participant's news); publishing or taking one
 * back does (its status moves the row's version and the count of published ones).
 */

const db = () => createPrivilegedClient();

type Latest = { count: number | null; data: { updated_at: string | null }[] | null; error: { message?: string; code?: string } | null };
const word = (read: Latest, table: string): string => {
  if (read.error) {
    if (mwMissing(read.error)) return "-";
    return databaseError({ message: read.error.message ?? "", code: read.error.code });
  }
  return `${table}${read.count ?? 0}@${read.data?.[0]?.updated_at ?? ""}`;
};

export async function scheduleVersion(): Promise<string> {
  if (!isSupabaseConfigured()) return "-";
  const [sessions, trips] = await Promise.all([
    db().from("mw_sessions").select("updated_at", { count: "exact" }).neq("status", "draf").order("updated_at", { ascending: false }).limit(1),
    db().from("mw_trips").select("updated_at", { count: "exact" }).order("updated_at", { ascending: false }).limit(1),
  ]);
  return `${word(sessions as Latest, "s")}|${word(trips as Latest, "t")}`;
}
