import "server-only";
import { asSessionSongs, EMPTY_SESSION_SONGS, SESSION_SONGS_KEY, type SessionSong, type SessionSongs } from "@/lib/pra-wam/session-songs";
import { ServiceError } from "../config";
import { databaseError } from "../http";
import { createPrivilegedClient } from "../supabase/admin";

const missing = (error: { code?: string }) => error.code === "42P01" || error.code === "PGRST205";

/** The songs and the sessions they belong to (empty before anything is saved, or before pw_settings exists). */
export async function sessionSongs(): Promise<SessionSongs> {
  const { data, error } = await createPrivilegedClient().from("pw_settings").select("value").eq("key", SESSION_SONGS_KEY).maybeSingle();
  if (error) { if (missing(error)) return EMPTY_SESSION_SONGS; databaseError(error); }
  return data ? asSessionSongs(data.value) : EMPTY_SESSION_SONGS;
}

export async function saveSessionSongs(input: SessionSongs): Promise<void> {
  const { error } = await createPrivilegedClient().from("pw_settings").upsert({ key: SESSION_SONGS_KEY, value: input, updated_at: new Date().toISOString() }, { onConflict: "key" });
  if (error) { if (missing(error)) throw new ServiceError(503, "Lirik lagu menunggu tabel pw_settings (migrasi 202611120001)."); databaseError(error); }
}

/** The songs of one session; none when the session is not chosen. A failure to read is no songs, never a broken page. */
export async function songsForSessions(ids: readonly string[]): Promise<SessionSong[]> {
  const stored = await sessionSongs().catch(() => EMPTY_SESSION_SONGS);
  return ids.some(id => stored.sessionIds.includes(id)) ? stored.songs : [];
}
