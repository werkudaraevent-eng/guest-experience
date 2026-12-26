"use client";

import { useEffect, useRef, useState } from "react";
import { praWamRequest } from "@/components/pra-wam/api";
import type { KaraokeView } from "@/lib/main-wam/karaoke";

/**
 * The Karaoke view from the server, kept fresh: every 4 seconds while a kelompok is being scored, every 12 seconds
 * otherwise, never while the tab is hidden. Mode demo's sample and a database before its migration
 * are not polled (nothing changes there).
 */
export function useKaraokeView(url: string, initial: KaraokeView) {
  const [view, setView] = useState(initial);
  /** The last reading failed: what is on screen may be old. */
  const [stale, setStale] = useState(false);
  const voting = useRef(initial.live.voting);
  useEffect(() => { voting.current = view.live.voting; }, [view.live.voting]);

  useEffect(() => {
    if (initial.demo || !initial.migrated) return;
    let stopped = false;
    let timer = 0;
    const tick = async () => {
      if (stopped) return;
      if (typeof document === "undefined" || !document.hidden) {
        try { const { data } = await praWamRequest<KaraokeView>(url); if (!stopped) { setView(data); setStale(false); } } catch { if (!stopped) setStale(true); /* the next tick tries again */ }
      }
      if (!stopped) timer = window.setTimeout(tick, voting.current ? 4_000 : 12_000);
    };
    timer = window.setTimeout(tick, voting.current ? 4_000 : 12_000);
    return () => { stopped = true; window.clearTimeout(timer); };
  }, [url, initial.demo, initial.migrated]);

  return [view, setView, stale] as const;
}
