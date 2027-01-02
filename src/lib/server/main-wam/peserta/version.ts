import "server-only";
import type { MainWamSettings } from "@/lib/main-wam/types";
import { isSupabaseConfigured } from "../../config";
import { databaseError } from "../../http";
import { createPrivilegedClient } from "../../supabase/admin";
import { sharedRead, shortWord } from "../../shared-read";
import { mwMissing } from "../errors";
import { missionSettings } from "../misi/read";
import { settingsOrThrow } from "../settings";
import { openGather } from "../titik-buka";
import { viewerGroupsWord } from "../viewer";

/*
 * What an open app asks every half minute (GET mainWamApi.scheduleVersion): one short word that changes
 * whenever a published session or a travel step is saved (time, place, status, a new or removed one), so
 * the phone reloads its screen only when there is something new. A few small reads, no person's data.
 * A draft does not count (the admin's draft is not the participant's news); publishing or taking one
 * back does (its status moves the row's version and the count of published ones). An open Vote umum is
 * part of the word too: Beranda then shows its card on every open phone while the few minutes last. Not one of a practice:
 * nothing changes for the participants. So is the open titik kumpul: a phone already open starts (and stops) reading its position.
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
 * What Admin and panitia set that is not a row of the schedule: the modules, the event's facts and contacts, the kelompok
 * published, the spill of Gelar Karya, the room numbers. The phones keep Saya and what is under it for a few minutes, so they
 * learn of a change here. From the same settings the page is drawn with (they are kept a few seconds): a word newer than the
 * page beside it would tell the phone it already has what it does not show. Left out: what no participant's screen draws
 * (the TV links change all evening, and each change would make every phone reload), and the dates of the event, which are empty
 * when their own read fails. A failed read throws: a busy database must not look like a change and make every phone reload.
 */
const settingsWord = ({ modules, event: { name, venue, hotel, address, checkInAt, checkOutAt }, contacts, groupsPublished, moduleConfig: { spill, nomorKamar, klasemenTampil, demo } }: MainWamSettings): string =>
  shortWord([modules, name, venue, hotel, address, checkInAt, checkOutAt, contacts, groupsPublished, spill, nomorKamar, klasemenTampil, demo]);

export async function scheduleVersion(now = new Date()): Promise<string> {
  if (!isSupabaseConfigured()) return "-";
  const [sessions, trips, vote, settings, groups, { leaderboardOpen }, gather] = await Promise.all([
    db().from("mw_sessions").select("updated_at", { count: "exact" }).neq("status", "draf").order("updated_at", { ascending: false }).limit(1),
    db().from("mw_trips").select("updated_at", { count: "exact" }).order("updated_at", { ascending: false }).limit(1),
    db().from("mw_vote_sessions").select("id,closes_at").eq("status", "dibuka").or(`closes_at.is.null,closes_at.gt.${now.toISOString()}`).limit(1),
    settingsOrThrow(),
    viewerGroupsWord(),
    missionSettings(),
    openGather(),
  ]);
  return `${word(sessions as Latest, "s")}|${word(trips as Latest, "t")}${settings.latihan?.vote ? "" : voteWord(vote)}|${settingsWord(settings)}${settings.groupsPublished ? groups : ""}${leaderboardOpen ? "|p" : ""}${gather ? `|k${gather.id}` : ""}`;
}

/** The same word for every phone that asks within a few seconds (shared-read.ts). */
export const sharedScheduleVersion = sharedRead(() => scheduleVersion());
/** How old the word beside a screen may be. */
const FRAME_WORD_MS = 30_000;
/**
 * The word a screen is drawn with, which the phone compares the next one with. It may be older than the screen (the phone then
 * reloads once more than it had to, only when something changed in that half minute) and never newer: what it stands for is
 * read by the screen itself after it. So the open phones' own asking keeps it at hand, and opening a screen costs no read for it.
 */
export const frameScheduleVersion = (): Promise<string> => sharedScheduleVersion.within(FRAME_WORD_MS);
