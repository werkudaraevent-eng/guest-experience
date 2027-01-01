/*
 * One answer for everyone for a few seconds (29 Des 2026). React's cache() shares a read within one request; every page,
 * API and prefetch still asked the database again for facts that are the same for all (the settings, the penguji, Panitia
 * WAM, the kelompok): 7 of the gate's 8 reads. A busy afternoon made 2.900 requests a minute that way, and they queued.
 *
 * Rules, so a shared answer is never a wrong one:
 *   - Only for what is the same for everyone. Never a person's own data, never anything read from a cookie.
 *   - Only for showing. Whoever saves reads the database itself first (a jsonb is read, changed and written back), and so do Admin's screens.
 *   - A failed read is not kept: the next one asks again. The reader must throw then, not answer an empty list.
 *   - Do not change the answer in place: others hold the same object.
 * Kept per server; a writer calls clear(), another server follows within `ms`.
 */

import { createHash } from "node:crypto";

/** `within(ms)` takes the same shared answer up to another age, for a screen that may lag a little more (or less) than the rest. */
export type SharedRead<T> = { (): Promise<T>; within(ms: number): Promise<T>; clear(): void };

/** How long the gate's shared facts are kept: a switch in Admin reaches every phone within this. */
export const SHARED_READ_MS = 5_000;

const all = new Set<() => void>();

export function sharedRead<T>(read: () => Promise<T>, ms: number = SHARED_READ_MS): SharedRead<T> {
  let entry: { at: number; answer: Promise<T> } | null = null;
  const within = (maxAge: number) => {
    const age = entry ? Date.now() - entry.at : Infinity;
    if (entry && age >= 0 && age < maxAge) return entry.answer;
    const mine = { at: Date.now(), answer: read() };
    entry = mine;
    mine.answer.catch(() => { if (entry === mine) entry = null; });
    return mine.answer;
  };
  const clear = () => { entry = null; };
  all.add(clear);
  return Object.assign(() => within(ms), { within, clear });
}

/** For tests: every test starts with nothing kept (vitest.shared-read.ts). */
export function clearSharedReads(): void { for (const clear of all) clear(); }

/** A few letters that change when `value` does (its keys in the same order each time). */
export const shortWord = (value: unknown): string => createHash("sha256").update(JSON.stringify(value) ?? "").digest("base64url").slice(0, 8);
