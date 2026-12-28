"use client";

import { useEffect, useRef, useState } from "react";
import { keepPhotoUrls, keepVoterPlaces, secondsUntil, type TvView } from "@/lib/main-wam/layar";

/** How often a screen asks again: the TV (few of them) and a phone in the live page (many). */
export const TV_POLL_MS = 5_000;
export const PHONE_POLL_MS = 10_000;
/** Award Night follows the MC: a press in Admin is on the screen within a moment. */
export const AWARD_POLL_MS = 2_000;
/** Karaoke: a face per vote, and the shuffle right after the panitia's press. */
export const KARAOKE_POLL_MS = 2_000;
/** The same on the phones that watch along (many, so less often than the stage screen). */
export const KARAOKE_PHONE_POLL_MS = 5_000;
/** Failed reads in a row before the screen says it is reconnecting. */
const STALE_AFTER = 3;

/**
 * A layar's view kept fresh from `url`, never while the tab is hidden. A failed read keeps what is on screen
 * and asks again; after three in a row `stale` is true. `closed`: the server answered that the panitia switched it off. No url (a preview): the view stays as given.
 */
export function useLayar<T extends TvView>(initial: T, url: string | null, every: number): { view: T; stale: boolean; closed: boolean; clock: () => number } {
  const [view, setView] = useState(initial);
  const [misses, setMisses] = useState(0);
  const [closed, setClosed] = useState(false);
  const offset = useRef<number | null>(null);

  useEffect(() => {
    if (!url) return;
    let stopped = false;
    let timer = 0;
    const read = async () => {
      if (!document.hidden) {
        try {
          const response = await fetch(url, { credentials: "same-origin", cache: "no-store" });
          const body = await response.json() as { ok?: boolean; data?: T };
          if (!stopped) setClosed(response.status === 403);
          if (!response.ok || !body.ok || !body.data) throw new Error("layar");
          if (stopped) return;
          offset.current = Date.parse(body.data.now) - Date.now();
          setView(before => keepVoterPlaces(before, keepPhotoUrls(before, body.data!)));
          setMisses(0);
        } catch { if (!stopped) setMisses(count => count + 1); }
      }
      if (!stopped) timer = window.setTimeout(read, every);
    };
    const onVisible = () => { if (!document.hidden) { window.clearTimeout(timer); void read(); } };
    timer = window.setTimeout(read, every);
    document.addEventListener("visibilitychange", onVisible);
    return () => { stopped = true; window.clearTimeout(timer); document.removeEventListener("visibilitychange", onVisible); };
  }, [url, every]);

  const [clock] = useState(() => () => {
    if (offset.current === null) offset.current = Date.parse(initial.now) - Date.now();
    return Date.now() + offset.current;
  });
  return { view, stale: misses >= STALE_AFTER, closed, clock };
}

/** Seconds left to `end` on the server's clock, ticking; the first paint uses the view's own time (no hydration mismatch). */
export function useSecondsLeft(end: string | null, viewNow: string, clock: () => number): number | null {
  const [now, setNow] = useState(() => Date.parse(viewNow));
  useEffect(() => {
    if (!end) return;
    const id = window.setInterval(() => setNow(clock()), 1000);
    return () => window.clearInterval(id);
  }, [end, clock]);
  return secondsUntil(end, now);
}
