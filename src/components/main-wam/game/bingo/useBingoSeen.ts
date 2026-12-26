"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";

/*
 * The lines this phone has already celebrated, per kelompok, so the Bingo moment opens once for each member and
 * not again on every visit. Kept on the phone; when it may not store (blocked storage), for this visit only.
 */
const memory = new Map<string, string>();
const listeners = new Set<() => void>();
const keyOf = (groupId: string) => `mw-bingo-garis:${groupId}`;
const subscribe = (onChange: () => void) => { listeners.add(onChange); return () => { listeners.delete(onChange); }; };

function read(groupId: string): string {
  const key = keyOf(groupId);
  try { return window.localStorage.getItem(key) ?? memory.get(key) ?? "[]"; } catch { return memory.get(key) ?? "[]"; }
}
function parse(text: string): string[] {
  try { const list: unknown = JSON.parse(text); return Array.isArray(list) ? list.filter((item): item is string => typeof item === "string") : []; } catch { return []; }
}

/** Notes on this phone that these lines were celebrated. */
export function rememberBingo(groupId: string, marks: string[]) {
  const key = keyOf(groupId), value = JSON.stringify(marks);
  memory.set(key, value);
  try { window.localStorage.setItem(key, value); } catch { /* blocked storage: this visit only */ }
  listeners.forEach(tell => tell());
}

/** `[seen, markSeen]`: null until the phone's list is read (on the server, or without a kelompok). */
export function useBingoSeen(groupId: string | null): [string[] | null, (marks: string[]) => void] {
  const text = useSyncExternalStore(subscribe, () => (groupId ? read(groupId) : null), () => null);
  const seen = useMemo(() => (text === null ? null : parse(text)), [text]);
  const mark = useCallback((marks: string[]) => { if (groupId) rememberBingo(groupId, marks); }, [groupId]);
  return [seen, mark];
}
