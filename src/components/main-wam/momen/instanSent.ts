/*
 * The Instan just sent, handed from the camera to the Instan screen it goes back to (owner, 29 Dec 2026). Kept in memory only:
 * the picture is an object URL of this page, and a reload has nothing left to say.
 */
export type InstanSent = {
  clientId: string;
  /** The small picture (an object URL, freed on `clear`). */
  thumb: string | null;
  /** The phone's clock: when it was sent, and when the next one may go. */
  at: number;
  next: number;
  /** No signal: it waits on the phone and goes by itself. */
  deferred: boolean;
};

/** Batalkan works this long: the server shows the photo to others after it. */
export const UNDO_MS = 5000;

let sent: InstanSent | null = null;
let visited = false;
const listeners = new Set<() => void>();
const change = (next: InstanSent | null) => {
  if (sent?.thumb && sent.thumb !== next?.thumb) URL.revokeObjectURL(sent.thumb);
  sent = next;
  listeners.forEach(listener => listener());
};

export const instanSent = {
  tell: (next: InstanSent) => change(next),
  clear: () => change(null),
  get: () => sent,
  /** The Instan screen was open in this visit: the camera is one step ahead of it, so Back leads there. */
  visit: () => { visited = true; },
  visited: () => visited,
  subscribe: (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; },
};
