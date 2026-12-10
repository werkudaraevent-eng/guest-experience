import { z } from "zod";

/*
 * Lirik lagu (10 Dec 2026, for the Christmas event of 11 Dec): a song for the main screen, as a karaoke teleprompter. The
 * admin pastes the lyrics (one line per line, a blank line between stanzas), uploads the audio, then marks when each line
 * starts by pressing "Baris berikutnya" while the song plays. The player shows the line being sung, big, in step with the
 * audio. A blank line is kept as a stanza break: it is never the line being sung.
 */

/** One line of a song: its words, and the second of the audio it starts at (null: not marked yet, or a stanza break). */
export type SongLine = { text: string; at: number | null };

export const SONG_LINES_MOST = 300;
export const SONG_LINE_CHARS = 200;
/** The longest song taken, in seconds (an hour: no carol is longer). */
export const SONG_SECONDS_MOST = 3600;
/** The largest audio file taken: 30 MB (a long song as a good MP3 is under 10 MB). */
export const SONG_AUDIO_BYTES = 30 * 1024 * 1024;
/** How far ahead the next line must be for the player to show the instrumental sign (♪ and dots counting down). */
export const SONG_GAP_SECONDS = 4;

export const songAudioTypes = { "audio/mpeg": "mp3", "audio/mp4": "m4a", "audio/x-m4a": "m4a", "audio/aac": "aac", "audio/wav": "wav", "audio/ogg": "ogg" } as const;
export type SongAudioMime = keyof typeof songAudioTypes;
const AUDIO_MIMES = Object.keys(songAudioTypes) as [SongAudioMime, ...SongAudioMime[]];
/** What the file picker accepts. */
export const SONG_AUDIO_ACCEPT = ".mp3,.m4a,.aac,.wav,.ogg,.oga,audio/mpeg,audio/mp4,audio/x-m4a,audio/aac,audio/wav,audio/x-wav,audio/wave,audio/ogg";

/**
 * The kind of an audio file as this app keeps it, from what the browser says and the file's name (browsers name the same
 * kind differently: "audio/mp3", "audio/x-wav", "audio/wave", or nothing at all on some phones); null for anything else.
 */
export function songAudioMime(type: string, name: string): SongAudioMime | null {
  const given = type.toLowerCase().split(";")[0].trim();
  if ((AUDIO_MIMES as string[]).includes(given)) return given as SongAudioMime;
  if (given === "audio/mp3" || given === "audio/mpeg3" || given === "audio/x-mpeg") return "audio/mpeg";
  if (given === "audio/x-wav" || given === "audio/wave" || given === "audio/vnd.wave") return "audio/wav";
  if (given === "audio/x-aac" || given === "audio/aacp") return "audio/aac";
  if (given === "audio/m4a") return "audio/x-m4a";
  const ending = /\.([a-z0-9]+)$/i.exec(name)?.[1]?.toLowerCase();
  if (ending === "mp3") return "audio/mpeg";
  if (ending === "m4a") return "audio/x-m4a";
  if (ending === "aac") return "audio/aac";
  if (ending === "wav") return "audio/wav";
  if (ending === "ogg" || ending === "oga") return "audio/ogg";
  return null;
}

/** What a file is by its first bytes: an MP3 or AAC stream (an ID3 tag or a frame sync), MP4 audio ("ftyp"), WAVE, Ogg; null otherwise. */
export type AudioFamily = "mpeg" | "mp4" | "wav" | "ogg";
export function sniffAudio(start: Uint8Array): AudioFamily | null {
  const text = (from: number, to: number) => start.length >= to ? String.fromCharCode(...start.slice(from, to)) : "";
  if (text(0, 3) === "ID3") return "mpeg";
  if (start.length >= 2 && start[0] === 0xff && (start[1] & 0xe0) === 0xe0) return "mpeg";
  if (text(4, 8) === "ftyp") return "mp4";
  if (text(0, 4) === "RIFF" && text(8, 12) === "WAVE") return "wav";
  if (text(0, 4) === "OggS") return "ogg";
  return null;
}
/** Whether the bytes found are of the kind the upload said: AAC may come as a bare stream or inside MP4. */
export function audioMatches(mime: SongAudioMime, family: AudioFamily | null): boolean {
  if (!family) return false;
  if (mime === "audio/mpeg") return family === "mpeg";
  if (mime === "audio/aac") return family === "mpeg" || family === "mp4";
  if (mime === "audio/mp4" || mime === "audio/x-m4a") return family === "mp4";
  if (mime === "audio/wav") return family === "wav";
  return family === "ogg";
}
/** Where a song's audio is kept in storage; a new name per upload, so a TV never plays an old file from its cache. */
export const songAudioKey = (songId: string, fileId: string, mime: SongAudioMime) => `tv/lirik/${songId}/${fileId}.${songAudioTypes[mime]}`;
export const isSongAudioKey = (songId: string, key: string) => key.startsWith(`tv/lirik/${songId}/`) && !key.includes("..");

/* ---- Schemas ---------------------------------------------------------------------------------- */

const at = z.number().min(0).max(SONG_SECONDS_MOST).nullable();
export const songLineSchema = z.object({ text: z.string().max(SONG_LINE_CHARS, `Satu baris paling panjang ${SONG_LINE_CHARS} karakter.`), at });
export const songLinesSchema = z.array(songLineSchema).max(SONG_LINES_MOST, `Paling banyak ${SONG_LINES_MOST} baris.`);
const title = z.string().trim().min(1, "Isi judul lagu.").max(80, "Judul paling panjang 80 karakter.");
const artist = z.string().trim().max(80, "Nama penyanyi paling panjang 80 karakter.");
export const songCreateSchema = z.object({ title, artist: artist.default(""), lines: songLinesSchema.default([]) });
export const songPatchSchema = z.object({ title: title.optional(), artist: artist.optional(), lines: songLinesSchema.optional() });
export type SongPatch = z.infer<typeof songPatchSchema>;
export const songAudioStartSchema = z.object({
  songId: z.uuid(),
  mime: z.enum(AUDIO_MIMES, { message: "Pilih berkas audio MP3, M4A, WAV, atau OGG." }),
  size: z.number().int().min(1).max(SONG_AUDIO_BYTES, "Berkas audio lebih dari 30 MB."),
});
export type SongAudioStart = z.infer<typeof songAudioStartSchema>;
export const songAudioConfirmSchema = songAudioStartSchema.extend({
  key: z.string().min(1).max(200), token: z.string().min(1).max(200),
  /** The song's length, as the admin's browser read it; absent when it could not. */
  duration: z.number().positive().max(SONG_SECONDS_MOST).optional(),
});

/** A song as the admin's list and editor get it. */
export type SongAdmin = { id: string; title: string; artist: string; lines: SongLine[]; hasAudio: boolean; audioMime: SongAudioMime | null; audioBytes: number | null; duration: number | null; updatedAt: string };
/** A song to pick in Admin TV → Tayangan (Tambah tayangan → Lirik lagu). */
export type SongChoice = { id: string; title: string; artist: string; hasAudio: boolean; summary: string };
/** A song as the player (open to anyone with its address) gets it: nothing of storage. */
export type PublicSong = { id: string; title: string; artist: string; lines: SongLine[]; duration: number | null; hasAudio: boolean };

/** Lines read from the database: anything that is not a line is left out, times are kept only when they are numbers. */
export function songLinesOf(value: unknown): SongLine[] {
  if (!Array.isArray(value)) return [];
  return value.slice(0, SONG_LINES_MOST).flatMap(line => {
    if (!line || typeof line !== "object" || typeof (line as SongLine).text !== "string") return [];
    const text = (line as SongLine).text.slice(0, SONG_LINE_CHARS);
    const time = (line as SongLine).at;
    return [{ text, at: text.trim() && typeof time === "number" && Number.isFinite(time) && time >= 0 ? time : null }];
  });
}

/* ---- Lyrics as text and as lines -------------------------------------------------------------- */

export const isBreak = (line: SongLine) => line.text.trim() === "";

/** The lines as the admin's text box shows them: one per line, a blank line between stanzas. */
export const linesToText = (lines: readonly SongLine[]) => lines.map(line => line.text).join("\n");

/** How many lines ahead a re-pasted line is looked for among the old ones. */
const LOOK_AHEAD = 8;
/**
 * Pasted lyrics as lines: each line trimmed, several blank lines as one stanza break, none at the start or the end. When
 * `before` is given (the song's lines so far), a line that is still there keeps its time: the old lines are walked in order
 * and a new line takes the time of the same words found a few lines on; a line whose words were changed in place (the old
 * line at that spot is not found further on) keeps the old line's time too. A new line has no time.
 */
export function parseLyrics(text: string, before: readonly SongLine[] = []): SongLine[] {
  const raw = text.replace(/\r\n?/g, "\n").split("\n").map(line => line.replace(/\s+/g, " ").trim().slice(0, SONG_LINE_CHARS));
  const words: string[] = [];
  for (const line of raw) {
    if (!line && (!words.length || words[words.length - 1] === "")) continue;
    words.push(line);
  }
  while (words.length && words[words.length - 1] === "") words.pop();
  const kept = words.slice(0, SONG_LINES_MOST);
  const old = before.filter(line => !isBreak(line));
  let pointer = 0;
  return kept.map((line, index) => {
    if (!line) return { text: "", at: null };
    const found = old.slice(pointer, pointer + LOOK_AHEAD).findIndex(candidate => candidate.text === line);
    if (found >= 0) { const match = old[pointer + found]; pointer += found + 1; return { text: line, at: match.at }; }
    // Changed in place: the old line here is not among the new lines still to come.
    const here = old[pointer];
    if (here && !kept.slice(index + 1).includes(here.text)) { pointer += 1; return { text: line, at: here.at }; }
    return { text: line, at: null };
  });
}

/** Lines that are sung (not stanza breaks). */
export const sungCount = (lines: readonly SongLine[]) => lines.filter(line => !isBreak(line)).length;
export const timedCount = (lines: readonly SongLine[]) => lines.filter(line => !isBreak(line) && line.at !== null).length;
/** "Belum ada lirik", "12 dari 20 baris bertanda waktu", "Semua 20 baris bertanda waktu". */
export function timingSummary(lines: readonly SongLine[]): string {
  const sung = sungCount(lines), timed = timedCount(lines);
  if (!sung) return "Belum ada lirik";
  if (timed === sung) return `Semua ${sung} baris bertanda waktu`;
  return `${timed} dari ${sung} baris bertanda waktu`;
}

/* ---- Where the song is at a moment ------------------------------------------------------------ */

/** The index of the line being sung at `t` seconds: the last marked line (not a break) that starts at or before `t`; -1 before the first. */
export function lineAt(lines: readonly SongLine[], t: number): number {
  let best = -1;
  lines.forEach((line, index) => {
    if (isBreak(line) || line.at === null || line.at > t) return;
    if (best === -1 || line.at >= (lines[best].at as number)) best = index;
  });
  return best;
}

/** The next marked line after line `index` that starts after `t`, and how many seconds until it does; null when none comes. */
export function nextLineIn(lines: readonly SongLine[], index: number, t: number): { index: number; seconds: number } | null {
  for (let next = index + 1; next < lines.length; next++) {
    const line = lines[next];
    if (isBreak(line) || line.at === null || line.at <= t) continue;
    return { index: next, seconds: line.at - t };
  }
  return null;
}

/** About how long a line takes to sing: half a second a word, between 3 and 8 seconds. */
export const holdOf = (text: string) => Math.min(8, Math.max(3, text.trim().split(/\s+/).filter(Boolean).length * 0.5));

/** The sung lines after `index`, up to `count`, skipping stanza breaks. */
export function upcoming(lines: readonly SongLine[], index: number, count: number): number[] {
  const found: number[] = [];
  for (let next = index + 1; next < lines.length && found.length < count; next++) if (!isBreak(lines[next])) found.push(next);
  return found;
}
/** The sung line before `index`, or -1. */
export function previousSung(lines: readonly SongLine[], index: number): number {
  for (let back = index - 1; back >= 0; back--) if (!isBreak(lines[back])) return back;
  return -1;
}

/**
 * What the player shows at `t` seconds: the line being sung (`current`, -1 before the first), the one before it, the next
 * one or two, and whether it is an instrumental gap. A gap is the intro before a first line more than SONG_GAP_SECONDS away,
 * or the time after a line has been sung (holdOf) while the next is still more than SONG_GAP_SECONDS off: then `gap` says
 * how many seconds until the next line. After the last line has been sung, `outro` is true.
 */
export type LyricState = { current: number; previous: number; next: number[]; gap: { seconds: number; index: number } | null; outro: boolean };
export function lyricState(lines: readonly SongLine[], t: number): LyricState {
  const current = lineAt(lines, t);
  const coming = nextLineIn(lines, current, t);
  const sungFor = current >= 0 ? t - (lines[current].at as number) : 0;
  const hold = current >= 0 ? holdOf(lines[current].text) : 0;
  let gap: LyricState["gap"] = null;
  if (coming) {
    const nextAt = lines[coming.index].at as number;
    const quiet = current < 0 ? nextAt > SONG_GAP_SECONDS : sungFor >= hold && nextAt - (lines[current].at as number) - hold > SONG_GAP_SECONDS;
    if (quiet) gap = { seconds: coming.seconds, index: coming.index };
  }
  const outro = current >= 0 && !coming && sungFor >= hold && upcoming(lines, current, 1).length === 0;
  return { current, previous: current >= 0 ? previousSung(lines, current) : -1, next: upcoming(lines, current, 2), gap, outro };
}

/** "1:05" for 65 seconds; with `fine`, "1:05.25". */
export function clock(seconds: number, fine = false): string {
  const cents = Math.round(Math.max(0, Number.isFinite(seconds) ? seconds : 0) * 100);
  const whole = fine ? Math.floor(cents / 100) : Math.floor(Math.max(0, Number.isFinite(seconds) ? seconds : 0));
  const text = `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
  return fine ? `${text}.${String(cents % 100).padStart(2, "0")}` : text;
}

/** A time as marked: seconds to the hundredth, never below zero. */
export const markTime = (seconds: number) => Math.max(0, Math.round(seconds * 100) / 100);

/** The line `index` stamped at `t`; the other lines as they were. */
export const stampLine = (lines: readonly SongLine[], index: number, t: number | null): SongLine[] =>
  lines.map((line, at) => at === index ? { ...line, at: t === null ? null : markTime(t) } : line);
/** The first sung line that has no time yet, or -1 when every line has one. */
export const nextUntimed = (lines: readonly SongLine[]) => lines.findIndex(line => !isBreak(line) && line.at === null);
