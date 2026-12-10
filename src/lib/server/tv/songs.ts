import "server-only";
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { praWamSecret } from "@/lib/pra-wam/session-token";
import {
  audioMatches, isSongAudioKey, sniffAudio, songAudioKey, songLinesOf, timingSummary,
  type PublicSong, type SongAdmin, type SongAudioMime, type SongAudioStart, type SongChoice, type SongLine, type SongPatch,
} from "@/lib/tv/songs";
import type { TvSongPlay } from "@/lib/pra-wam/tv";
import { tvSongAudioApi } from "@/lib/routes";
import { ServiceError } from "../config";
import { databaseError } from "../http";
import { isR2Configured, presignDownload, presignUpload, removeObjects, uploadedStart } from "../r2";
import { createPrivilegedClient } from "../supabase/admin";

/*
 * Lirik lagu (10 Dec 2026): the songs of Admin TV → Lirik lagu, in public.tv_songs (migration below). Audio goes to storage
 * in two steps like a TV video (an agreed upload address, then a check of the file's first bytes). The player at
 * /tv/lirik/{id} is open to anyone with the address (a song's id cannot be guessed) and gets nothing of storage but a
 * short-lived address for the audio.
 */
export const SONGS_MIGRATION = "202612100008_tv_songs.sql";
const missing = (error: { code?: string; message?: string }) => ["42P01", "PGRST205"].includes(error.code ?? "") || /tv_songs/.test(error.message ?? "");
const waiting = () => new ServiceError(503, `Lirik lagu menunggu migrasi ${SONGS_MIGRATION}. Jalankan di Supabase SQL Editor.`);
function fail(error: { code?: string; message: string }): never {
  if (missing(error)) throw waiting();
  databaseError(error);
}
const notReady = () => new ServiceError(503, "Penyimpanan audio belum disiapkan. Isi R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, dan R2_BUCKET.");
const notFound = () => new ServiceError(404, "Lagu ini tidak ditemukan. Muat ulang halaman.");

type SongRow = { id: string; title: string; artist: string; audio_key: string | null; audio_mime: string | null; audio_bytes: number | null; duration: number | null; lines: unknown; updated_at: string };
const COLUMNS = "id,title,artist,audio_key,audio_mime,audio_bytes,duration,lines,updated_at";
/** The most songs kept: enough for a whole evening of carols. */
export const SONGS_MOST = 100;

const adminOf = (row: SongRow): SongAdmin => ({
  id: row.id, title: row.title, artist: row.artist ?? "", lines: songLinesOf(row.lines), hasAudio: !!row.audio_key,
  audioMime: (row.audio_mime as SongAudioMime | null) ?? null, audioBytes: row.audio_bytes ?? null, duration: row.duration ?? null, updatedAt: row.updated_at,
});

export type SongsAdmin = { ready: boolean; storageReady: boolean; songs: SongAdmin[] };

/** Every song, the latest changed first; `ready` false before the migration (the page then says which one to run). */
export async function songsAdmin(): Promise<SongsAdmin> {
  const { data, error } = await createPrivilegedClient().from("tv_songs").select(COLUMNS).order("updated_at", { ascending: false }).limit(SONGS_MOST);
  if (error) { if (missing(error)) return { ready: false, storageReady: isR2Configured(), songs: [] }; databaseError(error); }
  return { ready: true, storageReady: isR2Configured(), songs: ((data ?? []) as SongRow[]).map(adminOf) };
}

async function readSong(id: string): Promise<SongRow | null> {
  const { data, error } = await createPrivilegedClient().from("tv_songs").select(COLUMNS).eq("id", id).maybeSingle();
  if (error) fail(error);
  return (data as SongRow | null) ?? null;
}

/** A new song: its id. */
export async function createSong(input: { title: string; artist: string; lines: SongLine[] }): Promise<string> {
  const client = createPrivilegedClient();
  const { count, error: counted } = await client.from("tv_songs").select("id", { count: "exact", head: true });
  if (counted) fail(counted);
  if ((count ?? 0) >= SONGS_MOST) throw new ServiceError(409, `Paling banyak ${SONGS_MOST} lagu. Hapus yang tidak dipakai dulu.`);
  const { data, error } = await client.from("tv_songs").insert({ title: input.title, artist: input.artist, lines: input.lines }).select("id").single();
  if (error) fail(error);
  return (data as { id: string }).id;
}

export async function updateSong(id: string, change: SongPatch): Promise<void> {
  const row = { ...(change.title !== undefined ? { title: change.title } : {}), ...(change.artist !== undefined ? { artist: change.artist } : {}), ...(change.lines !== undefined ? { lines: change.lines } : {}), updated_at: new Date().toISOString() };
  const client = createPrivilegedClient();
  const { data, error } = await client.from("tv_songs").update(row).eq("id", id).select("id");
  if (error) fail(error);
  if (!data?.length) throw notFound();
  // The playlist's rows of this song keep its name for Admin TV's list (the TVs read the song itself).
  if (change.title !== undefined) await client.from("pw_tv_items").update({ title: change.title }).eq("kind", "lirik").eq("body", id).then(() => undefined, () => undefined);
}

/** The song goes, and its audio out of storage with it. */
export async function deleteSong(id: string): Promise<void> {
  const { data, error } = await createPrivilegedClient().from("tv_songs").delete().eq("id", id).select("audio_key");
  if (error) fail(error);
  if (!data?.length) throw notFound();
  const keys = (data as { audio_key: string | null }[]).flatMap(row => row.audio_key ? [row.audio_key] : []);
  if (keys.length && isR2Configured()) await removeObjects(keys).catch(() => undefined);
}

/* ---- Audio, in two steps ---------------------------------------------------------------------- */

/** A large file takes a while to send on the office's network: the token to confirm it with lasts two hours. */
const TOKEN_SECONDS = 2 * 3600;
function signature(key: string, input: SongAudioStart, expires: number): string {
  const secret = praWamSecret();
  if (!secret) throw new ServiceError(503, "Login Pra WAM belum disiapkan.");
  return createHmac("sha256", secret).update(`tv-song\0${input.songId}\0${key}\0${input.size}\0${input.mime}\0${expires}`).digest("hex");
}
export function songTokenMatches(token: string, key: string, input: SongAudioStart, now = Date.now()): boolean {
  const [expiresText, given] = token.split(".");
  const expires = Number(expiresText);
  if (!Number.isInteger(expires) || expires * 1000 < now || !/^[0-9a-f]{64}$/.test(given ?? "")) return false;
  return timingSafeEqual(Buffer.from(given, "hex"), Buffer.from(signature(key, input, expires), "hex"));
}

/** Step one: where to put the song's audio, and a token to confirm it with. */
export async function startSongAudio(input: SongAudioStart): Promise<{ key: string; uploadUrl: string; token: string }> {
  if (!isR2Configured()) throw notReady();
  if (!await readSong(input.songId)) throw notFound();
  const key = songAudioKey(input.songId, randomUUID(), input.mime);
  const expires = Math.floor(Date.now() / 1000) + TOKEN_SECONDS;
  return { key, uploadUrl: await presignUpload(key, input.mime, input.size), token: `${expires}.${signature(key, input, expires)}` };
}

/** Step two: the file is there with the agreed size and its first bytes are audio of the kind said; it replaces the old audio. */
export async function confirmSongAudio(input: SongAudioStart & { key: string; token: string; duration?: number }): Promise<void> {
  if (!isR2Configured()) throw notReady();
  if (!isSongAudioKey(input.songId, input.key) || !songTokenMatches(input.token, input.key, input)) throw new ServiceError(403, "Unggahan tidak dikenali. Ulangi dari awal.");
  const discard = () => removeObjects([input.key]).catch(() => undefined);
  let old: string | null = null;
  try {
    if (!audioMatches(input.mime, sniffAudio(await uploadedStart(input.key, input.size)))) throw new ServiceError(422, "Berkas bukan audio MP3, M4A, WAV, atau OGG.");
    const song = await readSong(input.songId);
    if (!song) throw notFound();
    old = song.audio_key;
    const { error } = await createPrivilegedClient().from("tv_songs")
      .update({ audio_key: input.key, audio_mime: input.mime, audio_bytes: input.size, duration: input.duration ?? null, updated_at: new Date().toISOString() }).eq("id", input.songId);
    if (error) fail(error);
  } catch (error) { await discard(); throw error; }
  if (old && old !== input.key) await removeObjects([old]).catch(() => undefined);
}

/** Where a player gets a song's audio from: a short-lived address in storage (six hours: a long rehearsal), or null. */
export async function songAudioAddress(id: string): Promise<string | null> {
  if (!isR2Configured()) return null;
  const { data, error } = await createPrivilegedClient().from("tv_songs").select("audio_key").eq("id", id).maybeSingle();
  if (error || !data?.audio_key) return null;
  return presignDownload(data.audio_key as string, { seconds: 6 * 3600 });
}

/** A song for the player: its words and times, its length, whether it has audio. Null when there is no such song (or before the migration). */
export async function publicSong(id: string): Promise<PublicSong | null> {
  const { data, error } = await createPrivilegedClient().from("tv_songs").select(COLUMNS).eq("id", id).maybeSingle();
  if (error || !data) return null;
  const row = data as SongRow;
  return { id: row.id, title: row.title, artist: row.artist ?? "", lines: songLinesOf(row.lines), duration: row.duration ?? null, hasAudio: !!row.audio_key };
}

/* ---- For the TV playlist ---------------------------------------------------------------------- */

/** The songs to pick from in Tambah tayangan → Lirik lagu; none before the migration. */
export async function songChoices(): Promise<SongChoice[]> {
  const { data, error } = await createPrivilegedClient().from("tv_songs").select(COLUMNS).order("updated_at", { ascending: false }).limit(SONGS_MOST);
  if (error) return [];
  return ((data ?? []) as SongRow[]).map(row => ({ id: row.id, title: row.title, artist: row.artist ?? "", hasAudio: !!row.audio_key, summary: timingSummary(songLinesOf(row.lines)) }));
}

/** The songs of the playlist's "lirik" rows, as a TV plays them, by id: a song that is gone is not there (its row is passed over). */
export async function songsForBoard(ids: readonly string[]): Promise<Map<string, TvSongPlay>> {
  const wanted = [...new Set(ids)].filter(id => /^[0-9a-f-]{36}$/i.test(id));
  if (!wanted.length) return new Map();
  const { data, error } = await createPrivilegedClient().from("tv_songs").select(COLUMNS).in("id", wanted);
  if (error) return new Map();
  return new Map(((data ?? []) as SongRow[]).map(row => [row.id, { title: row.title, artist: row.artist ?? "", lines: songLinesOf(row.lines), audio: row.audio_key ? tvSongAudioApi(row.id) : "", duration: row.duration ?? null }]));
}

/** Whether a song is there, for a new "lirik" row: its title, or null. */
export async function songTitle(id: string): Promise<string | null> {
  const song = await readSong(id);
  return song?.title ?? null;
}
