import "server-only";
import type { MainWamSettings } from "@/lib/main-wam/types";
import { isSupabaseConfigured } from "../../config";
import { databaseError } from "../../http";
import { createPrivilegedClient } from "../../supabase/admin";
import { sharedRead } from "../../shared-read";
import { mwMissing } from "../errors";
import { readMainWamSettings } from "../settings";

/*
 * What an open app asks every half minute (GET mainWamApi.scheduleVersion): one short word that changes
 * whenever a published session or a travel step is saved (time, place, status, a new or removed one), so
 * the phone reloads its screen only when there is something new. Two small reads, no person's data.
 * A draft does not count (the admin's draft is not the participant's news); publishing or taking one
 * back does (its status moves the row's version and the count of published ones). An open Vote umum is
 * part of the word too: Beranda then shows its card on every open phone while the few minutes last.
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

/** The Vote umum open now, or nothing. It never fails the word: the schedule matters more. */
const voteWord = (read: { data: { id: string; closes_at: string | null }[] | null; error: unknown }): string => {
  const open = read.error ? undefined : read.data?.[0];
  return open ? `|v${open.id}@${open.closes_at ?? ""}` : "";
};

/**
 * Switches that change what is shown, not rows (the spill of Gelar Karya while closed, the room numbers once shared): the open
 * apps must reload for them. From the same settings the page is drawn with (they are kept a few seconds): a word newer than the
 * page beside it would tell the phone it already has what it does not show.
 */
const switchWord = ({ moduleConfig }: MainWamSettings): string => `${moduleConfig.spill ? "|g" : ""}${moduleConfig.nomorKamar ? "|k" : ""}`;

export async function scheduleVersion(now = new Date()): Promise<string> {
  if (!isSupabaseConfigured()) return "-";
  const [sessions, trips, vote, settings] = await Promise.all([
    db().from("mw_sessions").select("updated_at", { count: "exact" }).neq("status", "draf").order("updated_at", { ascending: false }).limit(1),
    db().from("mw_trips").select("updated_at", { count: "exact" }).order("updated_at", { ascending: false }).limit(1),
    db().from("mw_vote_sessions").select("id,closes_at").eq("status", "dibuka").or(`closes_at.is.null,closes_at.gt.${now.toISOString()}`).limit(1),
    readMainWamSettings(),
  ]);
  return `${word(sessions as Latest, "s")}|${word(trips as Latest, "t")}${voteWord(vote)}${switchWord(settings)}`;
}

/** The same word for every phone that asks within a few seconds (shared-read.ts); the frame, which a phone compares it with, reads it now. */
export const sharedScheduleVersion = sharedRead(() => scheduleVersion());
