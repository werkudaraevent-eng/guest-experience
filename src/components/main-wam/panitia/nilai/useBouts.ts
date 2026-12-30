"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { failText, mwRequest, MwRequestError } from "@/components/main-wam/peserta/request";
import { CLOCK_MAX, type Bout, type Slot, type SportPlay } from "@/lib/main-wam/lomba";
import { mainWamApi } from "@/lib/routes";

/*
 * The matches as this phone has them. A tap counts at once and is saved behind it, one save at a time per match, always the
 * whole match, so quick taps go together and a weak signal only delays them. The clock of a match started here is this
 * phone's own; the server hears how far it is with every save. A match another phone changed meanwhile is read again.
 */

/** `since`: when its clock was started, on this device; null while it stands still. */
export type LocalBout = Pick<Bout, "teams" | "marks" | "order" | "elapsed" | "done"> & { since: number | null };
type Draft = { bout: LocalBout; rev: number; dirty: boolean; busy: boolean };
const RETRY_MS = 3_000;

let opened = "";
/** One opening of the app on this device (see saveBout). */
const device = () => (opened ||= Array.from(crypto.getRandomValues(new Uint8Array(12)), byte => byte.toString(16).padStart(2, "0")).join(""));

export const localElapsed = (bout: Pick<LocalBout, "elapsed" | "since">, now: number) => Math.min(CLOCK_MAX, bout.elapsed + (bout.since === null ? 0 : Math.max(0, now - bout.since)));
/** `skew`: the server's clock minus this device's. */
const fromServer = ({ teams, marks, order, elapsed, at, done }: Bout, skew: number): LocalBout => ({ teams, marks, order, elapsed, done, since: at === null ? null : at - skew });

export function useBouts({ sportId, play, skew, reload }: { sportId: string; play: SportPlay; skew: number; /** Read the board again: another phone was here. */ reload: () => void }) {
  const drafts = useRef(new Map<Slot, Draft>());
  const timers = useRef(new Set<number>());
  const [shown, setShown] = useState<Partial<Record<Slot, LocalBout>>>({});
  const [waiting, setWaiting] = useState<Slot[]>([]);
  const [trouble, setTrouble] = useState<{ slot: Slot; text: string; lost: boolean } | null>(null);
  const show = useCallback(() => {
    setShown(Object.fromEntries([...drafts.current].map(([slot, draft]) => [slot, draft.bout])));
    setWaiting([...drafts.current].filter(([, draft]) => draft.dirty || draft.busy).map(([slot]) => slot));
  }, []);

  const flush = useCallback(async (slot: Slot) => {
    for (;;) {
      const draft = drafts.current.get(slot);
      if (!draft || draft.busy || !draft.dirty) return;
      draft.busy = true;
      draft.dirty = false;
      const { teams, marks, order, since, done } = draft.bout;
      try {
        const { data } = await mwRequest<Bout>(mainWamApi.sportBout, { method: "PUT", json: { sportId, slot, rev: draft.rev, device: device(), teams, marks, order, elapsed: Math.round(localElapsed(draft.bout, Date.now())), running: since !== null, done } });
        draft.rev = data.rev;
        draft.busy = false;
        setTrouble(null);
        show();
      } catch (error) {
        draft.busy = false;
        const refused = error instanceof MwRequestError && error.status >= 400 && error.status < 500 && error.status !== 429;
        setTrouble({ slot, text: failText(error), lost: refused });
        if (refused) { drafts.current.delete(slot); show(); reload(); return; }
        draft.dirty = true;
        show();
        const timer = window.setTimeout(() => { timers.current.delete(timer); void flush(slot); }, RETRY_MS);
        timers.current.add(timer);
        return;
      }
    }
  }, [reload, show, sportId]);

  /** What the server says now: a match saved here stays as this phone has it, unless another phone went on with it. */
  useEffect(() => {
    let changed = false;
    for (const [slot, draft] of drafts.current) if (!draft.dirty && !draft.busy && (play.bouts[slot]?.rev ?? 0) > draft.rev) { drafts.current.delete(slot); changed = true; }
    if (changed) show();
  }, [play, show]);
  useEffect(() => { const all = timers.current; return () => { for (const timer of all) window.clearTimeout(timer); }; }, []);
  // Leaving with points that are not saved yet: the browser asks first.
  useEffect(() => {
    if (!waiting.length) return;
    const ask = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", ask);
    return () => window.removeEventListener("beforeunload", ask);
  }, [waiting.length]);

  const change = useCallback((slot: Slot, bout: LocalBout, rev: number) => {
    const draft = drafts.current.get(slot);
    if (draft) { draft.bout = bout; draft.dirty = true; } else drafts.current.set(slot, { bout, rev, dirty: true, busy: false });
    show();
    void flush(slot);
  }, [flush, show]);

  const boutOf = (slot: Slot): LocalBout | null => { const saved = play.bouts[slot]; return shown[slot] ?? (saved ? fromServer(saved, skew) : null); };
  /** The matches as they are here, for the tables and who plays next. */
  const local: SportPlay = { pools: play.pools, bouts: { ...play.bouts, ...Object.fromEntries(Object.entries(shown).map(([slot, bout]) => [slot, { rev: 0, teams: bout.teams, marks: bout.marks, order: bout.order, elapsed: bout.elapsed, at: bout.since, done: bout.done }])) } };
  return { boutOf, local, waiting, trouble, change: (slot: Slot, bout: LocalBout) => change(slot, bout, play.bouts[slot]?.rev ?? 0) };
}
