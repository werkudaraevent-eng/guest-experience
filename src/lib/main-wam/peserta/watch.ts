/*
 * An open app and a schedule that changes (audit jadwal berubah): the phone asks one short word
 * every half minute (GET mainWamApi.scheduleVersion) and reloads its screen when the word is not the
 * one it saw. Its own file, so the client bundle does not carry more than this. Pure.
 */

/** How often a visible app asks. 120 phones: 4 short requests a second at the most, and nothing when hidden. */
export const WATCH_INTERVAL_MS = 30_000;
/** After a change is noticed the screen reloads 0–5 seconds later at random, so the phones do not all reload in the same second. */
export const WATCH_JITTER_MS = 5_000;

/**
 * What to do with the word just read: `seen` is the word the screen was drawn with (or the last one
 * read; null = none yet, the first read is only remembered). A different word means a change: reload.
 */
export function watchStep(seen: string | null, read: string): { seen: string; reload: boolean } {
  return { seen: read, reload: seen !== null && seen !== read };
}

/** Screens that keep to themselves: the camera ones (a reload would not help and may cost a photo) and the live quiz (it polls itself). */
export const watchPaused = (path: string, camera: boolean) => camera || /\/kuis(\/|$)/.test(path);
