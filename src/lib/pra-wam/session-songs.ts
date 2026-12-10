import { z } from "zod";

/*
 * Lirik lagu di sesi (10 Dec 2026, Christmas CSR & Celebration of 11 Dec): the panitia types or pastes the songs of a session in
 * Admin Pra WAM → Christmas Tree Lighting → Lirik lagu, picks the sessions they belong to, and participants read them in the
 * session's detail (and on the Christmas Tree Lighting page). Plain text, no timing: everyone sings along from their phone.
 * Kept in pw_settings ("lirik_sesi"), so no migration.
 */
export const SESSION_SONGS_KEY = "lirik_sesi";
export const SESSION_SONGS_MOST = 20;
export const SESSION_SONG_CHARS = 6000;

export type SessionSong = { id: string; title: string; by: string; lyrics: string };
export type SessionSongs = { sessionIds: string[]; songs: SessionSong[] };
export const EMPTY_SESSION_SONGS: SessionSongs = { sessionIds: [], songs: [] };

export const sessionSongSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]{1,40}$/),
  title: z.string().trim().min(1, "Isi judul lagu.").max(80, "Judul paling panjang 80 karakter."),
  by: z.string().trim().max(80, "Nama penyanyi paling panjang 80 karakter.").default(""),
  lyrics: z.string().max(SESSION_SONG_CHARS, `Lirik paling panjang ${SESSION_SONG_CHARS} karakter.`).transform(tidyLyrics).refine(text => text.length > 0, "Isi liriknya."),
});
export const sessionSongsSchema = z.object({
  sessionIds: z.array(z.uuid()).max(20, "Paling banyak 20 sesi."),
  songs: z.array(sessionSongSchema).max(SESSION_SONGS_MOST, `Paling banyak ${SESSION_SONGS_MOST} lagu.`),
});

/** Pasted lyrics: line ends made plain, spaces at the ends of lines gone, at most one blank line between stanzas, none around. */
export function tidyLyrics(text: string): string {
  return text.replace(/\r\n?/g, "\n").split("\n").map(line => line.replace(/[ \t]+/g, " ").trim()).join("\n").replace(/\n{3,}/g, "\n\n").trim();
}
/** The stanzas of a song: groups of lines with a blank line between them. */
export const stanzasOf = (lyrics: string): string[][] => tidyLyrics(lyrics).split("\n\n").map(stanza => stanza.split("\n")).filter(stanza => stanza.some(Boolean));

/** What is stored, read back safely: anything that is not a song is left out. */
export function asSessionSongs(value: unknown): SessionSongs {
  const parsed = sessionSongsSchema.safeParse(value);
  if (parsed.success) return parsed.data;
  const raw = (value ?? {}) as { sessionIds?: unknown; songs?: unknown };
  const sessionIds = Array.isArray(raw.sessionIds) ? raw.sessionIds.filter((id): id is string => typeof id === "string" && z.uuid().safeParse(id).success).slice(0, 20) : [];
  const songs = Array.isArray(raw.songs) ? raw.songs.flatMap(song => { const one = sessionSongSchema.safeParse(song); return one.success ? [one.data] : []; }).slice(0, SESSION_SONGS_MOST) : [];
  return { sessionIds, songs };
}

/** A new song's id, unique among the others. */
export function songId(taken: readonly string[]): string {
  for (let n = taken.length + 1; ; n += 1) { const id = `lagu-${n}`; if (!taken.includes(id)) return id; }
}
